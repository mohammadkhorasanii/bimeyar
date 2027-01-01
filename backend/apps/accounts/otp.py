"""One-time codes: issuing, verifying and redeeming them."""

import math
import secrets
from datetime import timedelta

from django.db import connection, transaction
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac
from rest_framework.exceptions import Throttled

from apps.core.exceptions import Conflict

from .models import OTPChallenge

CODE_LIFETIME = timedelta(minutes=5)
RESEND_DELAY = timedelta(seconds=60)
MAX_PER_HOUR = 5
MAX_ATTEMPTS = 5
PASSWORD_WINDOW = timedelta(minutes=15)
RETENTION = timedelta(days=1)


def issue(purpose, email, *, with_code):
    """Create a challenge and return it with its code.

    Without a code the challenge can never be passed. The limits apply to both
    kinds so they do not reveal which emails have an account.
    """
    with transaction.atomic():
        _lock_email(email)
        now = timezone.now()
        _check_limits(purpose, email, now)
        OTPChallenge.objects.filter(created_at__lt=now - RETENTION).delete()

        challenge = OTPChallenge(
            purpose=purpose,
            email=email,
            created_at=now,
            expires_at=now + CODE_LIFETIME,
        )
        code = None
        if with_code:
            code = f"{secrets.randbelow(10**6):06}"
            challenge.code_hash = _hash(challenge, code)
        challenge.save(force_insert=True)
    return challenge, code


def verify(challenge_id, purpose, code):
    """Check a code and return its challenge, which is then ready to redeem."""
    now = timezone.now()
    # The error is raised after the transaction so a failed attempt is kept.
    with transaction.atomic():
        challenge = _lock(challenge_id, purpose)
        if challenge is None or challenge.verified_at or challenge.expires_at <= now:
            error = "expired"
        elif challenge.failed_attempts >= MAX_ATTEMPTS:
            error = "attempts"
        elif challenge.code_hash and constant_time_compare(
            challenge.code_hash, _hash(challenge, code)
        ):
            error = None
            challenge.verified_at = now
            challenge.save(update_fields=["verified_at"])
        else:
            challenge.failed_attempts += 1
            challenge.save(update_fields=["failed_attempts"])
            exhausted = challenge.failed_attempts >= MAX_ATTEMPTS
            error = "attempts" if exhausted else "invalid"

    if error == "expired":
        raise Conflict("otp_expired", "کد منقضی شده است. کد تازه دریافت کنید.")
    if error == "attempts":
        raise Conflict(
            "otp_attempts_exceeded",
            "تعداد تلاش‌ها بیش از حد مجاز است. کد تازه دریافت کنید.",
        )
    if error == "invalid":
        raise Conflict("otp_invalid", "کد واردشده درست نیست.")
    return challenge


def redeem(challenge_id, purpose):
    """Use up a verified challenge, or return None if it is no longer valid.

    Must run in the transaction of the action it authorizes, so that a failure
    of that action leaves the challenge usable.
    """
    now = timezone.now()
    challenge = _lock(challenge_id, purpose)
    if (
        challenge is None
        or challenge.used_at
        or challenge.verified_at is None
        or password_deadline(challenge) <= now
    ):
        return None
    challenge.used_at = now
    challenge.save(update_fields=["used_at"])
    return challenge


def password_deadline(challenge):
    return challenge.verified_at + PASSWORD_WINDOW


def _lock(challenge_id, purpose):
    return (
        OTPChallenge.objects.select_for_update()
        .filter(id=challenge_id, purpose=purpose)
        .first()
    )


def _hash(challenge, code):
    return salted_hmac(
        "accounts.otp", f"{challenge.id}:{code}", algorithm="sha256"
    ).hexdigest()


def _lock_email(email):
    """Make concurrent requests for one email wait for each other."""
    with connection.cursor() as cursor:
        cursor.execute(
            "SELECT pg_advisory_xact_lock(hashtextextended(%s, 0))", [f"otp:{email}"]
        )


def _check_limits(purpose, email, now):
    recent = list(
        OTPChallenge.objects.filter(
            email=email, created_at__gt=now - timedelta(hours=1)
        )
        .order_by("-created_at")
        .values_list("purpose", "created_at")[:MAX_PER_HOUR]
    )
    allowed_at = [
        created_at + RESEND_DELAY for sent, created_at in recent if sent == purpose
    ]
    if len(recent) == MAX_PER_HOUR:
        allowed_at.append(recent[-1][1] + timedelta(hours=1))

    wait = max((moment - now for moment in allowed_at), default=timedelta())
    if wait > timedelta():
        raise Throttled(wait=math.ceil(wait.total_seconds()))
