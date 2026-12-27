import pytest
from django.contrib.auth.models import Group
from django.contrib.sessions.models import Session
from django.core import mail

from apps.accounts.models import User
from apps.accounts.throttles import LoginIPThrottle

from .helpers import (
    NEW_PASSWORD,
    PASSWORD,
    age_challenges,
    error_code,
    last_code,
    passwords,
)

pytestmark = pytest.mark.django_db
LOGIN = "/api/v1/auth/login/"
ME = "/api/v1/me/"
RESET = "/api/v1/auth/password-reset/"
RESET_VERIFY = "/api/v1/auth/password-reset/verify/"
RESET_CONFIRM = "/api/v1/auth/password-reset/confirm/"
CHANGE = "/api/v1/me/password/"


@pytest.mark.parametrize(
    "identifier",
    ["ali@example.com", " ALI@Example.com ", "09123456789", "+989123456789", "۰۹۱۲۳۴۵۶۷۸۹"],
)
def test_login_with_any_spelling(api, user, identifier):
    response = api.sign_in(identifier)

    assert response.status_code == 200
    assert response.json()["email"] == user.email
    assert api.get(ME).status_code == 200


def test_login_failures_are_indistinguishable(api, user):
    inactive = User.objects.create_user(
        "off@example.com", "09120000005", "غیرفعال", PASSWORD, is_active=False
    )
    responses = [
        api.sign_in(password="wrong"),
        api.sign_in("nobody@example.com"),
        api.sign_in("not-an-identifier"),
        api.sign_in(inactive.email),
    ]

    assert {response.status_code for response in responses} == {401}
    errors = [response.json()["error"] for response in responses]
    assert {(e["code"], e["message"], str(e["fields"])) for e in errors} == {
        ("invalid_credentials", "ایمیل، شماره موبایل یا رمز عبور درست نیست.", "{}")
    }


@pytest.mark.parametrize(
    "path", [LOGIN, RESET, "/api/v1/auth/register/", "/api/v1/auth/otp/resend/"]
)
def test_anonymous_requests_need_a_csrf_token(api, path):
    response = api.post(path, HTTP_X_CSRFTOKEN="")

    assert response.status_code == 403
    assert error_code(response) == "csrf_failed"


def test_session_cookie(api, user):
    response = api.sign_in()

    cookie = response.cookies["sessionid"]
    assert cookie["httponly"]
    assert cookie["samesite"] == "Lax"
    assert cookie["max-age"] == 14 * 24 * 3600


@pytest.mark.parametrize("role", ["consultant", "admin"])
def test_privileged_sessions_are_short(api, user, role):
    user.groups.add(Group.objects.get(name=role))

    response = api.sign_in()

    assert response.json()["roles"] == ["user", role]
    assert response.cookies["sessionid"]["max-age"] == 12 * 3600


def test_login_replaces_the_session_id(api, user):
    api.post(RESET, {"email": user.email})
    before = api.cookies["sessionid"].value

    api.sign_in()

    assert api.cookies["sessionid"].value != before


def test_logout_ends_the_session(api, user):
    api.sign_in()
    key = api.cookies["sessionid"].value

    assert api.post("/api/v1/auth/logout/").status_code == 204

    assert not Session.objects.filter(session_key=key).exists()
    response = api.get(ME)
    assert response.status_code == 401
    assert error_code(response) == "not_authenticated"
    assert api.post("/api/v1/auth/logout/").status_code == 401


def test_login_attempts_per_account_are_limited(new_api, user, monkeypatch):
    # Raise the IP limit so that only the account limit applies.
    monkeypatch.setattr(LoginIPThrottle, "rate", "1000/min", raising=False)
    api = new_api()
    spellings = ["09123456789", "+989123456789", "۰۹۱۲۳۴۵۶۷۸۹"]
    for attempt in range(30):
        assert api.sign_in(spellings[attempt % 3], "wrong").status_code == 401

    response = api.sign_in("09123456789")

    assert response.status_code == 429
    assert int(response["Retry-After"]) > 0
    assert api.sign_in("other@example.com").status_code == 401


def test_login_attempts_per_address_ignore_spoofed_headers(api, user):
    for attempt in range(30):
        response = api.post(
            LOGIN,
            {"identifier": f"u{attempt}@example.com", "password": "x"},
            HTTP_X_FORWARDED_FOR=f"10.0.0.{attempt}",
        )
        assert response.status_code == 401

    assert api.sign_in().status_code == 429


def test_password_reset_ends_other_sessions(api, new_api, user):
    other = new_api()
    other.sign_in()

    assert api.post(RESET, {"email": "ALI@example.com"}).status_code == 202
    assert api.post(RESET_VERIFY, {"code": last_code()}).status_code == 200
    assert api.post(RESET_CONFIRM, passwords()).status_code == 204

    assert other.get(ME).status_code == 401
    assert api.get(ME).status_code == 401
    assert api.sign_in().status_code == 401
    assert api.sign_in(password=NEW_PASSWORD).status_code == 200
    assert error_code(api.post(RESET_CONFIRM, passwords())) == "password_reset_expired"


def test_password_reset_does_not_reveal_accounts(api, new_api, user):
    known = api.post(RESET, {"email": user.email})
    unknown = new_api().post(RESET, {"email": "nobody@example.com"})

    assert known.status_code == unknown.status_code == 202
    assert set(known.json()) == set(unknown.json())
    assert [message.to for message in mail.outbox] == [[user.email]]


def test_inactive_user_cannot_reset(api, user):
    api.post(RESET, {"email": user.email})
    api.post(RESET_VERIFY, {"code": last_code()})
    User.objects.update(is_active=False)

    response = api.post(RESET_CONFIRM, passwords())

    assert error_code(response) == "password_reset_expired"


def test_codes_are_bound_to_their_purpose(api, user):
    api.post(RESET, {"email": user.email})

    response = api.post("/api/v1/auth/register/verify/", {"code": last_code()})
    assert error_code(response) == "otp_expired"

    api.post(RESET_VERIFY, {"code": last_code()})
    response = api.post("/api/v1/auth/register/password/", passwords())
    assert error_code(response) == "registration_expired"


def test_password_reset_code_can_be_resent(api, user):
    api.post(RESET, {"email": user.email})
    age_challenges(seconds=60)

    assert api.post("/api/v1/auth/otp/resend/").status_code == 202
    assert api.post(RESET_VERIFY, {"code": last_code()}).status_code == 200


def test_change_password_keeps_only_this_session(api, new_api, user):
    api.sign_in()
    other = new_api()
    other.sign_in()

    response = api.post(CHANGE, passwords() | {"current_password": PASSWORD})

    assert response.status_code == 204
    assert api.get(ME).status_code == 200
    assert other.get(ME).status_code == 401


def test_change_password_needs_the_current_one(api, user):
    api.sign_in()

    response = api.post(CHANGE, passwords() | {"current_password": "wrong"})

    assert response.status_code == 400
    assert set(response.json()["error"]["fields"]) == {"current_password"}
    user.refresh_from_db()
    assert user.check_password(PASSWORD)


def test_profile_update_changes_only_the_name(api, user):
    api.sign_in()

    response = api.patch(
        ME, {"full_name": " علی احمدی ", "email": "x@example.com", "roles": ["admin"]}
    )

    assert response.status_code == 200
    assert response.json()["full_name"] == "علی احمدی"
    assert response.json()["email"] == "ali@example.com"
    assert response.json()["roles"] == ["user"]
    assert api.patch(ME, {"full_name": ""}).status_code == 400


def test_private_endpoints_require_login(api):
    assert api.get(ME).status_code == 401
    assert api.patch(ME, {"full_name": "x"}).status_code == 401
    assert api.post(CHANGE, {}).status_code == 401


def test_deactivated_user_loses_access(api, user):
    api.sign_in()
    User.objects.update(is_active=False)

    assert api.get(ME).status_code == 401
