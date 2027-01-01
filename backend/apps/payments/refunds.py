"""Returning money. An admin decides each time and transfers it by hand."""

from django.db import transaction
from django.utils import timezone

from apps.consultations import notices, transitions
from apps.consultations.models import Consultation
from apps.core import audit
from apps.core.exceptions import Conflict

from .models import Payment, Refund

Status = Refund.Status

_FINISHED = [Consultation.Status.CANCELLED, Consultation.Status.COMPLETED]


def can_request(consultation):
    payment = consultation.payment
    return (
        consultation.status in _FINISHED
        and payment is not None
        and payment.status == Payment.Status.CONFIRMED
        and not payment.refunds.filter(status__in=Refund.OPEN).exists()
        and payment.refundable_rial > 0
    )


@transaction.atomic
def request_refund(client, *, payment_id, reason, destination):
    payment = Payment.objects.filter(pk=payment_id, consultation__client=client).first()
    if payment is None:
        raise _not_refundable()
    consultation = transitions.lock(payment.consultation)
    payment.refresh_from_db()
    if payment.refunds.filter(status__in=Refund.OPEN).exists():
        raise Conflict(
            "refund_in_progress", "برای این پرداخت یک بازپرداخت در جریان است."
        )
    if (
        consultation.status not in _FINISHED
        or payment.status != Payment.Status.CONFIRMED
        or payment.refundable_rial <= 0
    ):
        raise _not_refundable()
    refund = Refund(payment=payment, status=Status.PENDING_REVIEW, reason=reason)
    refund.destination = destination
    refund.save()
    notices.refund_requested(consultation, refund)
    return refund


def start_after_cancellation(consultation, *, reason):
    """Staff cancelled: return the money, if there was any. Needs the lock."""
    payment = consultation.payments.filter(status=Payment.Status.CONFIRMED).first()
    if payment:
        Refund.objects.create(
            payment=payment, status=Status.AWAITING_DESTINATION, reason=reason
        )
    return payment is not None


@transaction.atomic
def set_destination(refund, *, destination):
    refund = _lock(refund, Status.AWAITING_DESTINATION)
    refund.destination = destination
    refund.status = Status.PENDING_REVIEW
    refund.save()
    notices.refund_requested(refund.payment.consultation, refund)
    return refund


@transaction.atomic
def approve(refund, *, actor, amount_rial, note=""):
    refund = _lock(refund, Status.PENDING_REVIEW)
    if amount_rial > refund.payment.refundable_rial:
        raise Conflict(
            "amount_exceeds_refundable", "مبلغ از باقی‌مانده پرداخت بیشتر است."
        )
    refund.approved_amount_rial = amount_rial
    _decide(refund, Status.APPROVED, actor, note, amount_rial=amount_rial)
    return refund


@transaction.atomic
def reject(refund, *, actor, reason):
    refund = _lock(refund, Status.PENDING_REVIEW)
    _decide(refund, Status.REJECTED, actor, reason)
    return refund


@transaction.atomic
def mark_paid(refund, *, actor, tracking_code):
    refund = _lock(refund, Status.APPROVED)
    refund.status = Status.PAID
    refund.tracking_code = tracking_code
    refund.paid_at = timezone.now()
    refund.save()
    audit.record(actor, "refund.paid", refund, tracking_code=tracking_code)
    notices.refund_paid(refund.payment.consultation)
    return refund


def _decide(refund, status, actor, note, **details):
    refund.status = status
    refund.decision_note = note
    refund.decided_at = timezone.now()
    refund.save()
    audit.record(actor, f"refund.{status}", refund, **details)
    notices.refund_decided(
        refund.payment.consultation, is_approved=status == Status.APPROVED
    )


def _lock(refund, status):
    # The lock on the consultation covers its payments and refunds.
    transitions.lock(refund.payment.consultation)
    refund = Refund.objects.select_related("payment__consultation__client").get(
        pk=refund.pk
    )
    if refund.status != status:
        raise Conflict(
            "invalid_status", "وضعیت بازپرداخت تغییر کرده است. صفحه را تازه کنید."
        )
    return refund


def _not_refundable():
    return Conflict("payment_not_refundable", "این پرداخت قابل بازپرداخت نیست.")
