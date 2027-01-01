import pytest
from django.contrib.auth import authenticate
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction

from apps.accounts.models import User

pytestmark = pytest.mark.django_db

PASSWORD = "correct-horse-battery"


@pytest.fixture
def user():
    return User.objects.create_user(
        email="Ali@Example.com",
        mobile="+989123456789",
        full_name="علی",
        password=PASSWORD,
    )


def test_create_user_stores_canonical_identifiers(user):
    user.refresh_from_db()

    assert (user.email, user.mobile) == ("ali@example.com", "09123456789")
    assert not user.is_staff
    assert not user.is_superuser


def test_password_is_hashed_with_argon2(user):
    assert user.password.startswith("argon2")
    assert PASSWORD not in user.password


def test_authenticate_ignores_email_case(user):
    credentials = {"username": "ALI@example.com"}

    assert authenticate(password=PASSWORD, **credentials) == user
    assert authenticate(password="wrong", **credentials) is None


@pytest.mark.parametrize(
    ("email", "mobile"),
    [("ALI@EXAMPLE.COM", "09120000000"), ("other@example.com", "۰۹۱۲۳۴۵۶۷۸۹")],
)
def test_identifiers_are_unique_in_any_spelling(user, email, mobile):
    duplicate = User(email=email, mobile=mobile, full_name="رضا", password="x")
    with pytest.raises(ValidationError):
        duplicate.full_clean()

    with pytest.raises(IntegrityError), transaction.atomic():
        User.objects.create_user(email=email, mobile=mobile, full_name="رضا")


@pytest.mark.parametrize(
    "values", [{"email": "Ali@Example.com"}, {"mobile": "+989123456789"}]
)
def test_database_rejects_non_canonical_identifiers(user, values):
    with pytest.raises(IntegrityError), transaction.atomic():
        User.objects.filter(pk=user.pk).update(**values)


def test_invalid_fields_are_all_reported():
    with pytest.raises(ValidationError) as error:
        User(email="bad", mobile="123", full_name="", password="x").full_clean()

    assert {"email", "mobile", "full_name"} <= set(error.value.message_dict)


def test_admin_can_add_a_user(client):
    admin = User.objects.create_superuser(
        email="admin@example.com",
        mobile="09120000001",
        full_name="مدیر",
        password=PASSWORD,
    )
    client.force_login(admin)

    response = client.post(
        "/django-admin/accounts/user/add/",
        {
            "full_name": "سارا",
            "email": "Sara@Example.com",
            "mobile": "+989120000002",
            "password1": PASSWORD,
            "password2": PASSWORD,
            "usable_password": "true",
        },
    )

    assert response.status_code == 302
    sara = User.objects.get(email="sara@example.com")
    assert sara.mobile == "09120000002"
    assert sara.check_password(PASSWORD)
