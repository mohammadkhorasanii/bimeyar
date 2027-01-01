from django.core.exceptions import ValidationError
from django.utils.crypto import salted_hmac
from rest_framework.throttling import SimpleRateThrottle, UserRateThrottle

from .identifiers import normalize_email, normalize_mobile


class _IPThrottle(SimpleRateThrottle):
    def get_cache_key(self, request, view):
        return f"throttle:{self.scope}:{self.get_ident(request)}"


class LoginIPThrottle(_IPThrottle):
    scope = "login_ip"


class OTPSendIPThrottle(_IPThrottle):
    scope = "otp_ip"


class LoginAccountThrottle(SimpleRateThrottle):
    """Limit guesses against one account from any number of addresses."""

    scope = "login_account"

    def get_cache_key(self, request, view):
        data = request.data if isinstance(request.data, dict) else {}
        identifier = normalize_email(str(data.get("identifier", "")))
        try:
            identifier = normalize_mobile(identifier)
        except ValidationError:
            pass
        digest = salted_hmac("accounts.throttle", identifier).hexdigest()
        return f"throttle:{self.scope}:{digest}"


class PasswordChangeThrottle(UserRateThrottle):
    scope = "password_change"
