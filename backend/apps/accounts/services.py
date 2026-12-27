"""Registration and password reset.

Both flows span several requests. The session holds the id of the current
challenge, so a code only works in the browser that asked for it.
"""

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from rest_framework.exceptions import ValidationError

from apps.core.exceptions import Conflict
from apps.core.mail import send_mail_in_background

from . import otp
from .models import OTPChallenge, User

Purpose = OTPChallenge.Purpose

_SESSION_KEY = "pending_auth"
# Limits how long an abandoned registration keeps personal data.
_PENDING_SESSION_AGE = 60 * 60


def start_registration(request, *, full_name, mobile, email):
    return _start(
        request, Purpose.REGISTRATION, email, full_name=full_name, mobile=mobile
    )


def start_password_reset(request, *, email):
    return _start(request, Purpose.PASSWORD_RESET, email)


def resend_code(request):
    pending = request.session.get(_SESSION_KEY, {})
    challenge = OTPChallenge.objects.filter(
        id=pending.get("challenge_id"), verified_at=None
    ).first()
    if challenge is None:
        raise Conflict("otp_not_requested", "ابتدا کد تأیید درخواست کنید.")
    return _start(request, challenge.purpose, challenge.email, **pending["details"])


def verify_registration(request, *, code):
    pending = request.session.get(_SESSION_KEY, {})
    challenge = otp.verify(pending.get("challenge_id"), Purpose.REGISTRATION, code)
    # Reported only now, so that finding out whether a number is registered
    # takes a verified email.
    if User.objects.filter(mobile=pending["details"]["mobile"]).exists():
        raise _mobile_unavailable()
    return challenge


def verify_password_reset(request, *, code):
    pending = request.session.get(_SESSION_KEY, {})
    return otp.verify(pending.get("challenge_id"), Purpose.PASSWORD_RESET, code)


def complete_registration(request, *, password):
    pending = request.session.get(_SESSION_KEY, {})
    with transaction.atomic():
        challenge = otp.redeem(pending.get("challenge_id"), Purpose.REGISTRATION)
        if challenge is None:
            raise Conflict(
                "registration_expired", "مهلت ثبت‌نام تمام شده است. دوباره شروع کنید."
            )
        identity = {**pending["details"], "email": challenge.email}
        check_password_strength(password, User(**identity))
        try:
            with transaction.atomic():
                user = User.objects.create_user(password=password, **identity)
        except IntegrityError:
            if User.objects.filter(email=challenge.email).exists():
                raise Conflict(
                    "email_unavailable", "این ایمیل پیش‌تر ثبت شده است."
                ) from None
            raise _mobile_unavailable() from None
    del request.session[_SESSION_KEY]
    return user


def complete_password_reset(request, *, password):
    pending = request.session.get(_SESSION_KEY, {})
    with transaction.atomic():
        challenge = otp.redeem(pending.get("challenge_id"), Purpose.PASSWORD_RESET)
        user = challenge and _active_user(challenge.email)
        if not user:
            raise Conflict(
                "password_reset_expired",
                "مهلت بازیابی رمز تمام شده است. دوباره شروع کنید.",
            )
        set_password(user, password)
    del request.session[_SESSION_KEY]


def set_password(user, password):
    """Change the password, which also ends the user's existing sessions."""
    check_password_strength(password, user)
    user.set_password(password)
    user.save(update_fields=["password"])


def check_password_strength(password, user):
    try:
        validate_password(password, user)
    except DjangoValidationError as error:
        raise ValidationError({"password": error.messages}) from None


def _start(request, purpose, email, **details):
    account_exists = User.objects.filter(email=email).exists()
    if purpose == Purpose.REGISTRATION:
        with_code = not account_exists
    else:
        with_code = _active_user(email) is not None

    challenge, code = otp.issue(purpose, email, with_code=with_code)
    request.session[_SESSION_KEY] = {
        "challenge_id": str(challenge.id),
        "details": details,
    }
    if not request.user.is_authenticated:
        request.session.set_expiry(_PENDING_SESSION_AGE)

    if code:
        _send_code(email, code)
    elif purpose == Purpose.REGISTRATION:
        _send_account_exists(email)
    return challenge


def _active_user(email):
    return User.objects.filter(email=email, is_active=True).first()


def _mobile_unavailable():
    return Conflict(
        "mobile_unavailable",
        "این شماره موبایل پیش‌تر ثبت شده است. با شماره دیگری دوباره شروع کنید.",
    )


def _send_code(email, code):
    send_mail_in_background(
        "کد تأیید",
        f"کد تأیید شما:\n\n{code}\n\n"
        "این کد تا ۵ دقیقه معتبر است. آن را در اختیار کسی قرار ندهید.\n"
        "اگر این کد را درخواست نکرده‌اید، این پیام را نادیده بگیرید.",
        email,
    )


def _send_account_exists(email):
    send_mail_in_background(
        "تلاش برای ثبت‌نام با ایمیل شما",
        "با این ایمیل درخواست ثبت‌نام ارسال شد، ولی شما از قبل حساب کاربری دارید.\n"
        "از صفحه ورود وارد شوید یا رمز عبور خود را بازیابی کنید.\n"
        "اگر این درخواست از شما نبوده است، نیازی به انجام کاری نیست.",
        email,
    )
