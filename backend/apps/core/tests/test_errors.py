import logging

import pytest
from django.test import override_settings

from apps.core.exceptions import _flatten
from apps.core.mail import send_mail_in_background


def test_nested_errors_are_flattened():
    detail = {"destination": {"number": ["بد"]}, "items": [{}, {"id": ["x", "y"]}]}

    assert _flatten(detail) == {"destination.number": ["بد"], "items.1.id": ["x", "y"]}


def test_unknown_api_path_uses_the_error_format(client):
    response = client.get("/api/v1/nothing/")

    assert response.status_code == 404
    assert response.json()["error"]["code"] == "not_found"
    assert response.json()["error"]["request_id"] == response["X-Request-ID"]


def test_unexpected_error_hides_details_and_is_logged(client, monkeypatch, caplog):
    def fail(*args):
        raise RuntimeError("secret detail")

    monkeypatch.setattr("apps.accounts.views.get_token", fail)
    monkeypatch.setattr(logging.getLogger("django"), "propagate", True)
    client.raise_request_exception = False

    response = client.get("/api/v1/auth/csrf/")

    assert response.status_code == 500
    assert response.json()["error"]["code"] == "server_error"
    assert "secret detail" not in response.content.decode()
    assert "secret detail" in caplog.text


@pytest.mark.parametrize("body", ["{", "[]", '"text"', '{"identifier": {"a": 1}}'])
@pytest.mark.django_db
def test_malformed_bodies_are_rejected(api, body):
    response = api.generic(
        "POST", "/api/v1/auth/login/", body, content_type="application/json"
    )

    assert response.status_code == 400
    assert response.json()["error"]["code"] == "validation_error"


@override_settings(EMAIL_BACKEND="missing.Backend")
def test_email_failure_is_logged_without_the_recipient(caplog):
    send_mail_in_background("s", "b", "private@example.com")

    assert "Could not send email" in caplog.text
    assert "private@example.com" not in caplog.text
