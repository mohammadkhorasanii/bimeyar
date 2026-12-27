import re
from datetime import timedelta

from django.core import mail

from apps.accounts.models import OTPChallenge

PASSWORD = "correct-horse-battery"
NEW_PASSWORD = "another-good-secret"
SARA = {
    "full_name": "سارا محمدی",
    "mobile": "+98 912 000 0002",
    "email": "Sara@Example.com",
}


def passwords(password=NEW_PASSWORD):
    return {"password": password, "password_confirm": password}


def last_code():
    return re.search(r"^[0-9]{6}$", mail.outbox[-1].body, re.MULTILINE)[0]


def wrong_code():
    return f"{(int(last_code()) + 1) % 10**6:06}"


def error_code(response):
    return response.json()["error"]["code"]


def age_challenges(**delta):
    """Move every challenge into the past, as if the time had gone by."""
    for challenge in OTPChallenge.objects.all():
        for field in ("created_at", "expires_at", "verified_at"):
            if value := getattr(challenge, field):
                setattr(challenge, field, value - timedelta(**delta))
        challenge.save()
