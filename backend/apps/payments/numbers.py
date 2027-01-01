"""Canonical forms of card and IBAN numbers, whose check digits catch typos."""

import re

from rest_framework.exceptions import ValidationError

from apps.accounts.identifiers import ascii_digits


def _compact(value):
    return re.sub(r"[\s-]", "", ascii_digits(value)).upper()


def normalize_card(value):
    """Return the 16 digits of a card."""
    number = _compact(value)
    if not re.fullmatch(r"[0-9]{16}", number) or _luhn(number) % 10:
        raise ValidationError("شماره کارت معتبر نیست.")
    return number


def _luhn(number):
    doubled = [int(digit) * 2 for digit in number[::2]]
    return sum(map(int, number[1::2])) + sum(n - 9 if n > 9 else n for n in doubled)


def normalize_iban(value):
    """Return an Iranian IBAN as IR and 24 digits."""
    number = _compact(value)
    if not re.fullmatch(r"IR[0-9]{24}", number):
        raise ValidationError("شماره شبا باید IR و ۲۴ رقم باشد.")
    # The letters count as numbers: I is 18 and R is 27.
    if int(number[4:] + "1827" + number[2:4]) % 97 != 1:
        raise ValidationError("شماره شبا معتبر نیست.")
    return number


def normalize_reference(value):
    """One form for each reference, so that a repeated one is recognised."""
    return _compact(value)
