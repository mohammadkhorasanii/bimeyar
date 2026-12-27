import re
from pathlib import Path

import pytest
import yaml
from django.conf import settings
from django.core.cache import cache
from jsonschema import Draft202012Validator
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.core import mail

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
        schema = content["application/json"]["schema"]
        body = response.json()
        Draft202012Validator(
            {**schema, "components": self.document["components"]}
        ).validate(body)
        if "$ref" in schema:
            properties = self.resolve(schema).get("properties")
            if properties:
                assert set(body) <= set(properties), "undocumented field"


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

    def patch(self, path, data=None, **kwargs):
        return super().patch(path, data or {}, format="json", **kwargs)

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


@pytest.fixture(autouse=True)
def reset_rate_limits():
    cache.clear()


@pytest.fixture(autouse=True)
def send_mail_immediately(monkeypatch):
    class Immediate:
        def submit(self, function, *args):
            function(*args)

    monkeypatch.setattr(mail, "_executor", Immediate())
