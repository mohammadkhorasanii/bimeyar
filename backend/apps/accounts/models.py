import uuid

from django.contrib.auth.base_user import AbstractBaseUser
from django.contrib.auth.models import PermissionsMixin
from django.db import models
from django.db.models.functions import Lower
from django.utils import timezone

from .identifiers import normalize_email, normalize_mobile, validate_mobile
from .managers import UserManager


class Role(models.TextChoices):
    """Roles of the API. Every account is a user; the others are groups."""

    USER = "user"
    CONSULTANT = "consultant"
    ADMIN = "admin"


class User(AbstractBaseUser, PermissionsMixin):
    """An account identified by email or mobile number.

    Both identifiers are stored in canonical form, which the database
    enforces, so uniqueness cannot be bypassed with a different spelling.
    """

    full_name = models.CharField("نام و نام خانوادگی", max_length=150)
    email = models.EmailField("ایمیل", unique=True)
    # Longer than the canonical 11 characters so forms accept the +98 prefix.
    mobile = models.CharField(
        "شماره موبایل", max_length=20, unique=True, validators=[validate_mobile]
    )
    is_active = models.BooleanField("فعال", default=True)
    is_staff = models.BooleanField("دسترسی به مدیریت فنی", default=False)
    # Part of the session hash: raising it signs the account out everywhere.
    session_version = models.PositiveIntegerField(default=0, editable=False)
    date_joined = models.DateTimeField(
        "تاریخ عضویت", default=timezone.now, editable=False
    )

    objects = UserManager()

    USERNAME_FIELD = "email"
    EMAIL_FIELD = "email"
    REQUIRED_FIELDS = ["mobile", "full_name"]

    class Meta:
        verbose_name = "کاربر"
        verbose_name_plural = "کاربران"
        constraints = [
            models.CheckConstraint(
                condition=models.Q(email=Lower("email")),
                name="user_email_lowercase",
            ),
            models.CheckConstraint(
                condition=models.Q(mobile__regex=r"^09[0-9]{9}$"),
                name="user_mobile_canonical",
            ),
        ]

    def __str__(self):
        return self.full_name

    def clean(self):
        # Runs before the uniqueness checks. Fields that failed their own
        # validation can hold any value here.
        super().clean()
        self.email = normalize_email(self.email)
        self.mobile = normalize_mobile(self.mobile)

    @property
    def roles(self):
        groups = {group.name for group in self.groups.all()}
        return [role for role in Role if role == Role.USER or role in groups]

    def get_session_auth_hash(self):
        return self._versioned(super().get_session_auth_hash())

    def get_session_auth_fallback_hash(self):
        for value in super().get_session_auth_fallback_hash():
            yield self._versioned(value)

    def _versioned(self, session_hash):
        return f"{session_hash}.{self.session_version}"

    def get_full_name(self):
        return self.full_name

    def get_short_name(self):
        return self.full_name


class OTPChallenge(models.Model):
    """A one-time code sent to an email address."""

    class Purpose(models.TextChoices):
        REGISTRATION = "registration"
        PASSWORD_RESET = "password_reset"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    purpose = models.CharField(max_length=20, choices=Purpose)
    email = models.EmailField()
    # Empty when no code was sent, which makes the challenge impossible to pass
    # while it looks the same from the outside.
    code_hash = models.CharField(max_length=64, blank=True)
    failed_attempts = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(db_index=True)
    expires_at = models.DateTimeField()
    verified_at = models.DateTimeField(null=True)
    used_at = models.DateTimeField(null=True)

    class Meta:
        indexes = [models.Index(fields=["email", "created_at"])]

    def __str__(self):
        return str(self.id)
