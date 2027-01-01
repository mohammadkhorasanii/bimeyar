"""Who reaches the endpoints, checked for each one so that none is forgotten."""

import re

import pytest
from drf_spectacular.generators import SchemaGenerator
from rest_framework.test import APIClient

# Anyone may call these. Adding one here is a decision about security.
PUBLIC = {
    "health_check",
    "get_csrf_cookie",
    "login",
    "start_registration",
    "verify_registration",
    "complete_registration",
    "resend_otp",
    "start_password_reset",
    "verify_password_reset",
    "complete_password_reset",
    "get_site",
    "list_methods",
    "list_services",
    "list_faqs",
    "list_articles",
    "get_article",
}
OPERATIONS = {
    operation["operationId"]: (method, path, operation)
    for path, operations in SchemaGenerator()
    .get_schema(request=None, public=True)["paths"]
    .items()
    for method, operation in operations.items()
}
ADMIN = [name for name, (_, path, _) in OPERATIONS.items() if "/admin/" in path]


def example(operation, name):
    """A value that the route accepts for a parameter of the path."""
    (schema,) = [
        parameter["schema"]
        for parameter in operation["parameters"]
        if parameter["in"] == "path" and parameter["name"] == name
    ]
    if "enum" in schema:
        return schema["enum"][0]
    if schema.get("format") == "uuid":
        return "11111111-1111-4111-8111-111111111111"
    return "1"


def call(client, name):
    method, path, operation = OPERATIONS[name]
    path = re.sub(r"{(\w+)}", lambda match: example(operation, match[1]), path)
    return client.generic(method.upper(), path, "{}", content_type="application/json")


def test_public_endpoints_exist():
    assert PUBLIC <= set(OPERATIONS)


@pytest.mark.django_db
@pytest.mark.parametrize("name", sorted(set(OPERATIONS) - PUBLIC))
def test_signing_in_is_required(name):
    assert call(APIClient(), name).status_code == 401


@pytest.mark.parametrize("name", ADMIN)
def test_clients_reach_no_administration(client_api, name):
    client = APIClient()
    client.force_login(client_api.user)
    assert call(client, name).status_code == 403
