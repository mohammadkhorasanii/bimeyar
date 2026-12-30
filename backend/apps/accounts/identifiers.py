"""Canonical forms of the two login identifiers."""

import re

from django.core.exceptions import ValidationError

_ASCII_DIGITS = str.maketrans("۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩", "0123456789" * 2)
_MOBILE = re.compile(r"(?:0|\+98|0098)(9[0-9]{9})")


def ascii_digits(value: str) -> str:
    return value.translate(_ASCII_DIGITS)


def normalize_email(value: str) -> str:
    return value.strip().lower()


def normalize_mobile(value: str) -> str:
    """Return an Iranian mobile number as 09XXXXXXXXX.

    Accepts Persian and Arabic digits, separators, and the +98 or 0098 prefix.
    """
    compact = re.sub(r"[\s-]", "", ascii_digits(value))
    match = _MOBILE.fullmatch(compact)
    if match is None:
        raise ValidationError("شماره موبایل معتبر نیست.", code="invalid_mobile")
    return f"0{match[1]}"


def validate_mobile(value: str) -> None:
    normalize_mobile(value)
