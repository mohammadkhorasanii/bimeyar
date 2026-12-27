from concurrent.futures import ThreadPoolExecutor

import pytest
from django.contrib.sessions.models import Session
from django.core import mail
from django.db import connection

from apps.accounts import otp
from apps.accounts.models import OTPChallenge, User
from apps.core.exceptions import Conflict

from .helpers import (
    SARA,
    age_challenges,
    error_code,
    last_code,
    passwords,
    wrong_code,
)

pytestmark = pytest.mark.django_db
START = "/api/v1/auth/register/"
VERIFY = "/api/v1/auth/register/verify/"
FINISH = "/api/v1/auth/register/password/"
RESEND = "/api/v1/auth/otp/resend/"


def start_and_verify(api, **changes):
    assert api.post(START, {**SARA, **changes}).status_code == 202
    response = api.post(VERIFY, {"code": last_code()})
    assert response.status_code == 200
    return response


def test_registration_creates_an_account_and_signs_in(api):
    start_and_verify(api)
    assert not User.objects.exists()

    response = api.post(FINISH, passwords())

    assert response.status_code == 201
    assert response.json() | {"date_joined": None} == {
        "full_name": "سارا محمدی",
        "email": "sara@example.com",
        "mobile": "09120000002",
        "mobile_verified": False,
        "roles": ["user"],
        "date_joined": None,
    }
    assert api.get("/api/v1/me/").json() == response.json()
    assert api.sign_in("sara@example.com", passwords()["password"]).status_code == 200


def test_session_id_changes_when_registration_signs_in(api):
    start_and_verify(api)
    before = api.cookies["sessionid"].value

    api.post(FINISH, passwords())

    assert api.cookies["sessionid"].value != before
    assert not Session.objects.filter(session_key=before).exists()


def test_invalid_input_reports_every_field(api):
    response = api.post(START, {"full_name": " ", "mobile": "123", "email": "bad"})

    assert response.status_code == 400
    assert error_code(response) == "validation_error"
    assert set(response.json()["error"]["fields"]) == {"full_name", "mobile", "email"}
    assert not mail.outbox


def test_existing_email_is_only_revealed_to_its_owner(api, new_api, user):
    fresh = api.post(START, SARA)
    taken = new_api().post(START, {**SARA, "email": "ALI@example.com"})

    assert (fresh.status_code, set(fresh.json())) == (
        taken.status_code,
        set(taken.json()),
    )
    assert mail.outbox[-1].to == ["ali@example.com"]
    assert "حساب کاربری دارید" in mail.outbox[-1].body


def test_no_code_passes_the_challenge_of_an_existing_email(api, user):
    api.post(START, {**SARA, "email": user.email})

    codes = [error_code(api.post(VERIFY, {"code": f"{n:06}"})) for n in range(6)]

    # The same sequence as wrong codes for a new email.
    assert codes == ["otp_invalid"] * 4 + ["otp_attempts_exceeded"] * 2


def test_registered_mobile_is_reported_after_email_verification(api, user):
    response = api.post(START, {**SARA, "mobile": user.mobile})
    assert response.status_code == 202

    response = api.post(VERIFY, {"code": last_code()})

    assert response.status_code == 409
    assert error_code(response) == "mobile_unavailable"


@pytest.mark.parametrize(
    ("taken", "expected"),
    [
        ({"email": "sara@example.com", "mobile": "09120000009"}, "email_unavailable"),
        ({"email": "other@example.com", "mobile": "09120000002"}, "mobile_unavailable"),
    ],
)
def test_identifier_taken_during_registration(api, taken, expected):
    start_and_verify(api)
    User.objects.create_user(full_name="دیگری", **taken)

    response = api.post(FINISH, passwords())

    assert response.status_code == 409
    assert error_code(response) == expected


def test_correct_code_fails_after_five_wrong_attempts(api):
    api.post(START, SARA)
    for _ in range(5):
        api.post(VERIFY, {"code": wrong_code()})

    response = api.post(VERIFY, {"code": last_code()})

    assert error_code(response) == "otp_attempts_exceeded"


def test_code_expires(api):
    api.post(START, SARA)
    age_challenges(minutes=5)

    assert error_code(api.post(VERIFY, {"code": last_code()})) == "otp_expired"


def test_code_works_once(api):
    start_and_verify(api)

    assert error_code(api.post(VERIFY, {"code": last_code()})) == "otp_expired"


def test_code_only_works_in_the_browser_that_asked(api, new_api):
    api.post(START, SARA)

    response = new_api().post(VERIFY, {"code": last_code()})

    assert error_code(response) == "otp_expired"


def test_code_is_not_stored_in_plain_text(api):
    api.post(START, SARA)

    challenge = OTPChallenge.objects.get()

    assert len(challenge.code_hash) == 64
    assert last_code() not in str(vars(challenge))


def test_password_requires_a_verified_code(api):
    assert error_code(api.post(FINISH, passwords())) == "registration_expired"
    api.post(START, SARA)
    assert error_code(api.post(FINISH, passwords())) == "registration_expired"
    assert not User.objects.exists()


def test_password_deadline(api):
    start_and_verify(api)
    age_challenges(minutes=15)

    assert error_code(api.post(FINISH, passwords())) == "registration_expired"


@pytest.mark.parametrize("password", ["12345678901", "password123", "sara@example.com"])
def test_weak_password_can_be_corrected(api, password):
    start_and_verify(api)

    response = api.post(FINISH, passwords(password))

    assert response.status_code == 400
    assert response.json()["error"]["fields"]["password"]
    assert api.post(FINISH, passwords()).status_code == 201


def test_password_confirmation_must_match(api):
    start_and_verify(api)

    response = api.post(FINISH, passwords() | {"password_confirm": "something-else"})

    assert set(response.json()["error"]["fields"]) == {"password_confirm"}


def test_resend_replaces_the_code(api):
    api.post(START, SARA)
    old = last_code()

    early = api.post(RESEND)
    assert early.status_code == 429
    assert 0 < int(early["Retry-After"]) <= 60

    age_challenges(seconds=60)
    assert api.post(RESEND).status_code == 202
    if old != last_code():
        assert error_code(api.post(VERIFY, {"code": old})) == "otp_invalid"
    assert api.post(VERIFY, {"code": last_code()}).status_code == 200
    assert api.post(FINISH, passwords()).status_code == 201


def test_resend_requires_a_pending_code(api):
    assert error_code(api.post(RESEND)) == "otp_not_requested"
    start_and_verify(api)
    assert error_code(api.post(RESEND)) == "otp_not_requested"


def test_five_codes_per_hour_for_one_email(new_api):
    for _ in range(5):
        assert new_api().post(START, SARA).status_code == 202
        age_challenges(seconds=61)

    blocked = new_api().post(START, SARA)
    assert blocked.status_code == 429
    assert error_code(blocked) == "rate_limited"
    assert int(blocked["Retry-After"]) > 3000
    assert len(mail.outbox) == 5

    age_challenges(hours=1)
    assert new_api().post(START, SARA).status_code == 202


def test_old_challenges_are_deleted(api):
    api.post(START, SARA)
    age_challenges(days=2)

    api.post(START, {**SARA, "email": "new@example.com"})

    assert OTPChallenge.objects.get().email == "new@example.com"


@pytest.mark.django_db(transaction=True)
def test_parallel_guesses_cannot_exceed_the_limit():
    purpose = OTPChallenge.Purpose.REGISTRATION
    challenge, code = otp.issue(purpose, "a@example.com", with_code=True)
    wrong = f"{(int(code) + 1) % 10**6:06}"

    def guess(_):
        try:
            otp.verify(challenge.id, purpose, wrong)
        except Conflict as error:
            return error.get_codes()
        finally:
            connection.close()

    with ThreadPoolExecutor(8) as pool:
        results = list(pool.map(guess, range(16)))

    challenge.refresh_from_db()
    assert challenge.failed_attempts == 5
    assert results.count("otp_invalid") == 4


@pytest.mark.django_db(transaction=True)
def test_parallel_requests_send_one_code():
    def issue(_):
        try:
            otp.issue("registration", "a@example.com", with_code=True)
        except Exception as error:
            return type(error).__name__
        finally:
            connection.close()

    with ThreadPoolExecutor(8) as pool:
        results = list(pool.map(issue, range(8)))

    assert results.count(None) == 1
    assert results.count("Throttled") == 7
