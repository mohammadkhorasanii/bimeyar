from django.contrib.auth.base_user import AbstractBaseUser
from django.contrib.auth.models import PermissionsMixin
from django.db import models
from django.db.models.functions import Lower
from django.utils import timezone

from .identifiers import normalize_email, normalize_mobile, validate_mobile
from .managers import UserManager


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

    def get_full_name(self):
        return self.full_name

    def get_short_name(self):
        return self.full_name
