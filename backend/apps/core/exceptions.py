"""Error responses in the format defined by docs/api/openapi.yaml."""

from django.core.exceptions import PermissionDenied
from django.http import Http404
from rest_framework import exceptions, status
from rest_framework.views import exception_handler as drf_exception_handler

from .request_id import get_request_id

# Errors raised by Django and DRF. Errors raised by this project carry their
# own message.
_MESSAGES = {
    "validation_error": "اطلاعات واردشده معتبر نیست.",
    "not_authenticated": "برای ادامه وارد حساب خود شوید.",
    "permission_denied": "اجازه انجام این کار را ندارید.",
    "not_found": "مورد درخواستی پیدا نشد.",
    "method_not_allowed": "این عملیات پشتیبانی نمی‌شود.",
    "unsupported_media_type": "قالب درخواست پشتیبانی نمی‌شود.",
    "rate_limited": "تعداد درخواست‌ها بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.",
    "server_error": "خطایی در سرور رخ داد. کمی بعد دوباره تلاش کنید.",
}
_CODES = {"throttled": "rate_limited", "parse_error": "validation_error"}


class Conflict(exceptions.APIException):
    """The request is valid but the current state does not allow it."""

    status_code = status.HTTP_409_CONFLICT

    def __init__(self, code, message):
        super().__init__(detail=message, code=code)


def error_body(code, message=None, fields=None):
    return {
        "error": {
            "code": code,
            "message": message or _MESSAGES[code],
            "fields": fields or {},
            "request_id": get_request_id(),
        }
    }


def exception_handler(exc, context):
    if isinstance(exc, Http404):
        exc = exceptions.NotFound()
    elif isinstance(exc, PermissionDenied):
        exc = exceptions.PermissionDenied()

    response = drf_exception_handler(exc, context)
    if response is None:
        return None

    if isinstance(exc, exceptions.ValidationError):
        response.data = error_body("validation_error", fields=_flatten(exc.detail))
    else:
        code = _CODES.get(exc.get_codes(), exc.get_codes())
        response.data = error_body(code, _MESSAGES.get(code, str(exc.detail)))
    return response


def _flatten(detail, prefix=""):
    """Map every invalid field to its messages, as in ``destination.number``."""
    if isinstance(detail, dict):
        items = detail.items()
    elif any(isinstance(item, (dict, list)) for item in detail):
        items = enumerate(detail)
    else:
        return {prefix or "non_field_errors": [str(message) for message in detail]}

    fields = {}
    for key, value in items:
        if value:
            fields |= _flatten(value, f"{prefix}.{key}" if prefix else str(key))
    return fields
