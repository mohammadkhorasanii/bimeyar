"""The payment of a consultation, as the other parts of the project see it.

Call everything here with the consultation locked.
"""

from apps.core.exceptions import Conflict

from .models import Payment


def close_open_payment(consultation, status):
    """End a payment that nobody will make. One under review has to be decided."""
    payment = consultation.payments.filter(status__in=Payment.OPEN).first()
    if payment is None:
        return
    if payment.status == Payment.Status.UNDER_REVIEW:
        raise Conflict(
            "payment_under_review",
            "رسید پرداخت در حال بررسی است. تا پایان بررسی این کار ممکن نیست.",
        )
    payment.status = status
    payment.save()


def is_paid(consultation):
    return consultation.payments.filter(status=Payment.Status.CONFIRMED).exists()


def refuse_price_change(consultation):
    if any(payment.is_current for payment in consultation.payments.all()):
        raise Conflict("price_locked", "پرداخت شروع شده است و هزینه تغییر نمی‌کند.")
