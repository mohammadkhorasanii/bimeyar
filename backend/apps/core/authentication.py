from drf_spectacular.extensions import OpenApiAuthenticationExtension
from rest_framework.authentication import SessionAuthentication
from rest_framework.exceptions import PermissionDenied


class CSRFSessionAuthentication(SessionAuthentication):
    """Session authentication that requires a CSRF token from everyone.

    DRF only checks the token of signed-in users, which would leave login and
    registration open to cross-site requests.
    """

    def authenticate(self, request):
        self.enforce_csrf(request)
        return super().authenticate(request)

    def enforce_csrf(self, request):
        try:
            super().enforce_csrf(request)
        except PermissionDenied:
            raise PermissionDenied(
                "نشست مرورگر معتبر نیست. صفحه را تازه کنید و دوباره تلاش کنید.",
                code="csrf_failed",
            ) from None

    def authenticate_header(self, request):
        # Without this header DRF answers 403 instead of 401.
        return "Session"


class SessionCookieScheme(OpenApiAuthenticationExtension):
    target_class = CSRFSessionAuthentication
    name = "session_cookie"

    def get_security_definition(self, auto_schema):
        return {"type": "apiKey", "in": "cookie", "name": "sessionid"}
