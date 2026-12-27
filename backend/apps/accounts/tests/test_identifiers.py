import pytest
from django.core.exceptions import ValidationError

from apps.accounts.identifiers import normalize_email, normalize_mobile


@pytest.mark.parametrize(
    "value",
    [
        "09123456789",
        "+989123456789",
        "00989123456789",
        "۰۹۱۲۳۴۵۶۷۸۹",
        "٠٩١٢٣٤٥٦٧٨٩",
        " 0912 345-6789 ",
    ],
)
def test_mobile_spellings_share_one_form(value):
    assert normalize_mobile(value) == "09123456789"


@pytest.mark.parametrize(
    "value",
    ["", "abc", "0912345678", "091234567890", "02112345678", "9123456789"],
)
def test_invalid_mobile_is_rejected(value):
    with pytest.raises(ValidationError):
        normalize_mobile(value)


def test_email_is_trimmed_and_lowercased():
    assert normalize_email(" Ali@Example.COM ") == "ali@example.com"
