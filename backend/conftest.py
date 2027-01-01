import re
from importlib import import_module
from pathlib import Path

import pytest
import yaml
from django.apps import apps
from django.conf import settings
from django.contrib.auth.models import Group
from django.core.cache import cache
from django.core.files.storage import FileSystemStorage
from django.core.files.uploadedfile import SimpleUploadedFile
from jsonschema import Draft202012Validator
from rest_framework.test import APIClient

from apps.accounts.models import Role, User
from apps.core import mail
from apps.files.models import File

PASSWORD = "correct-horse-battery"


class Contract:
    """The hand-written API contract in docs/api/openapi.yaml."""

    def __init__(self):
        path = settings.BASE_DIR.parent / "docs" / "api" / "openapi.yaml"
        self.document = yaml.safe_load(Path(path).read_text(encoding="utf-8"))
        self.paths = [
            (re.compile(re.sub(r"{\w+}", "[^/]+", template)), operations)
            for template, operations in self.document["paths"].items()
        ]

    def resolve(self, node):
        while "$ref" in node:
            target = self.document
            for key in node["$ref"].removeprefix("#/").split("/"):
                target = target[key]
            node = target
        return node

    def check(self, method, path, response):
        operation = next(
            operations[method]
            for pattern, operations in self.paths
            if pattern.fullmatch(path)
        )
        responses = operation["responses"]
        status = str(response.status_code)
        assert status in responses, f"{method} {path}: undocumented status {status}"

        content = self.resolve(responses[status]).get("content")
        if content is None:
            assert not response.content
            return
        if "application/json" not in content:
            assert response.headers["Content-Type"] in content
            return
        schema = content["application/json"]["schema"]
        body = response.json()
        Draft202012Validator(
            {**schema, "components": self.document["components"]}
        ).validate(body)
        self.check_documented(schema, body)

    def check_documented(self, schema, body):
        """Fail on fields that the contract does not mention, at any depth."""
        schema = self.resolve(schema)
        if "oneOf" in schema:
            schema = self.resolve(schema["oneOf"][0])
        if isinstance(body, list):
            for item in body:
                self.check_documented(schema["items"], item)
        elif isinstance(body, dict) and not schema.get("additionalProperties"):
            properties, _ = object_fields(self.document, schema)
            assert set(body) <= set(properties), "undocumented field"
            for name, value in body.items():
                self.check_documented(properties[name], value)


def object_fields(document, schema):
    """The properties and the required names of an object, across `allOf`."""
    while "$ref" in schema:
        schema = document["components"]["schemas"][schema["$ref"].rsplit("/", 1)[1]]
    properties = dict(schema.get("properties", {}))
    required = set(schema.get("required", []))
    for part in schema.get("allOf", []):
        part_properties, part_required = object_fields(document, part)
        properties |= part_properties
        required |= part_required
    return properties, required


class ContractClient(APIClient):
    """A browser-like client that checks every response against the contract."""

    contract = Contract()

    def __init__(self):
        super().__init__(enforce_csrf_checks=True)
        self.get("/api/v1/auth/csrf/")

    def generic(self, method, path, *args, **kwargs):
        if "csrftoken" in self.cookies:
            kwargs.setdefault("HTTP_X_CSRFTOKEN", self.cookies["csrftoken"].value)
        response = super().generic(method, path, *args, **kwargs)
        self.contract.check(method.lower(), path.split("?")[0], response)
        return response

    def post(self, path, data=None, **kwargs):
        return super().post(path, data or {}, format="json", **kwargs)

    def upload(self, content, name="scan.png", purpose="document"):
        file = SimpleUploadedFile(name, content)
        return super().post(
            "/api/v1/files/", {"file": file, "purpose": purpose}, format="multipart"
        )

    def patch(self, path, data=None, **kwargs):
        return super().patch(path, data or {}, format="json", **kwargs)

    def put(self, path, data=None, **kwargs):
        return super().put(path, data or {}, format="json", **kwargs)

    def sign_in(self, identifier="ali@example.com", password=PASSWORD):
        return self.post(
            "/api/v1/auth/login/", {"identifier": identifier, "password": password}
        )


@pytest.fixture
def new_api():
    return ContractClient


@pytest.fixture
def api(new_api):
    return new_api()


@pytest.fixture
def user(db):
    return User.objects.create_user(
        email="ali@example.com",
        mobile="09123456789",
        full_name="علی رضایی",
        password=PASSWORD,
    )


@pytest.fixture
def signed_in(db, new_api):
    """Create an account with the given roles and return its signed-in client."""

    def create(name, *roles):
        number = User.objects.count() + 1
        user = User.objects.create_user(
            email=f"{name}@example.com",
            mobile=f"0935{number:07}",
            full_name=name,
            password=PASSWORD,
        )
        user.groups.set(Group.objects.filter(name__in=roles))
        client = new_api()
        client.sign_in(user.email)
        client.user = user
        return client

    return create


@pytest.fixture
def client_api(signed_in):
    return signed_in("client")


@pytest.fixture
def consultant_api(signed_in):
    return signed_in("consultant", Role.CONSULTANT)


@pytest.fixture
def admin_api(signed_in):
    return signed_in("admin", Role.ADMIN)


@pytest.fixture
def seeded(transactional_db):
    """An earlier transactional test may have emptied the seeded tables."""
    for model, migration, function in [
        ("consultations.ConsultationMethod", "0002_methods", "create_methods"),
        ("scheduling.ScheduleSettings", "0002_schedules", "create_schedules"),
        ("payments.PaymentSettings", "0002_settings", "create_settings"),
    ]:
        if not apps.get_model(model).objects.exists():
            app = model.split(".")[0]
            module = import_module(f"apps.{app}.migrations.{migration}")
            getattr(module, function)(apps, None)
    for role in (Role.CONSULTANT, Role.ADMIN):
        Group.objects.get_or_create(name=role)


@pytest.fixture(autouse=True)
def reset_rate_limits():
    cache.clear()


@pytest.fixture(autouse=True)
def send_mail_immediately(monkeypatch):
    class Immediate:
        def submit(self, function, *args):
            function(*args)

    monkeypatch.setattr(mail, "_executor", Immediate())


@pytest.fixture(autouse=True)
def private_files(tmp_path, monkeypatch):
    """Keep uploaded files out of the project."""
    storage = FileSystemStorage(location=tmp_path / "files")
    monkeypatch.setattr(File._meta.get_field("content"), "storage", storage)
    return tmp_path / "files"
