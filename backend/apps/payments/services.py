"""Payments and their receipts, as described in docs/workflows.md."""

from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.chat.services import open_conversation
from apps.consultations import notices, transitions
from apps.consultations.models import Consultation
from apps.core import audit
from apps.core.exceptions import Conflict
from apps.files.models import File
from apps.files.services import lock_unused
from apps.scheduling import booking

from .models import Payment, PaymentSettings, Receipt
from .numbers import normalize_reference


def enabled_methods():
    # TODO: add the gateway once one is chosen (O7 in docs/architecture.md).
    if PaymentSettings.objects.get().bank_transfer_enabled:
        return [Payment.Method.BANK_TRANSFER]
    return []


@transaction.atomic
def update_settings(*, actor, bank_transfer, bank_transfer_enabled, gateway_enabled):
    if gateway_enabled:
        raise Conflict(
            "gateway_not_configured", "درگاه پرداخت هنوز راه‌اندازی نشده است."
        )
    if not bank_transfer_enabled:
        raise Conflict(
            "no_payment_method_enabled", "دست‌کم یک روش پرداخت باید فعال باشد."
        )
    if not bank_transfer:
        raise Conflict("bank_details_missing", "مشخصات کارت مقصد را وارد کنید.")
    settings = PaymentSettings.objects.select_for_update().get()
    settings.bank_transfer_enabled = bank_transfer_enabled
    settings.gateway_enabled = gateway_enabled
    settings.bank_transfer = bank_transfer
    settings.save()
    audit.record(
        actor,
        "payment_settings.updated",
        settings,
        card_ending=bank_transfer["card_number"][-4:],
        bank_transfer_enabled=bank_transfer_enabled,
    )
    return settings


def create_payment(consultation, *, method):
    booking.expire_holds()
    with transaction.atomic():
        consultation = transitions.lock(consultation)
        if booking.has_lost_hold(consultation):
            raise Conflict(
                "hold_expired", "مهلت پرداخت تمام شده است. زمان دیگری انتخاب کنید."
            )
        if consultation.status != Consultation.Status.AWAITING_PAYMENT:
            raise transitions.invalid_status()
        payment = consultation.payments.filter(
            status__in=Payment.OPEN, method=method
        ).first()
        if payment:
            return payment
        if method not in enabled_methods():
            raise Conflict("payment_method_disabled", "این روش پرداخت فعال نیست.")
        return Payment.objects.create(
            consultation=consultation,
            method=method,
            amount_rial=consultation.amount_rial,
            bank_transfer=PaymentSettings.objects.get().bank_transfer,
        )


def submit_receipt(payment, *, file_id):
    booking.expire_holds()
    with transaction.atomic():
        consultation = transitions.lock(payment.consultation)
        payment = consultation.payments.get(pk=payment.pk)
        if payment.status == Payment.Status.EXPIRED:
            raise Conflict(
                "hold_expired",
                "مهلت پرداخت تمام شده است. زمان دیگری انتخاب کنید و رسید را دوباره "
                "بفرستید.",
            )
        if (
            payment.status not in Payment.AWAITING_RECEIPT
            or payment.method != Payment.Method.BANK_TRANSFER
        ):
            raise transitions.invalid_status()
        (file,) = lock_unused(
            [file_id], owner=consultation.client, purpose=File.Purpose.RECEIPT
        )
        Receipt.objects.create(payment=payment, file=file)
        payment.status = Payment.Status.UNDER_REVIEW
        payment.save()
        booking.pause_hold(consultation)
        notices.receipt_submitted(consultation)
        return payment


@transaction.atomic
def approve_receipt(receipt, *, actor, bank_reference):
    """The admin has seen the money in the bank account."""
    receipt = _lock_pending(receipt)
    payment = receipt.payment
    reference = normalize_reference(bank_reference)
    payment.status = Payment.Status.CONFIRMED
    payment.reference = reference
    payment.confirmed_at = timezone.now()
    try:
        with transaction.atomic():
            payment.save()
    except IntegrityError as error:
        if "payment_bank_reference" not in str(error):
            raise
        raise Conflict(
            "duplicate_bank_reference",
            "این شماره پیگیری پیش‌تر برای پرداخت دیگری ثبت شده است.",
        ) from error
    _review(receipt, Receipt.Status.APPROVED, actor)
    audit.record(
        actor,
        "payment.confirmed",
        payment,
        amount_rial=payment.amount_rial,
        reference=reference,
    )
    _activate(payment.consultation, actor)
    return receipt


@transaction.atomic
def reject_receipt(receipt, *, actor, reason):
    receipt = _lock_pending(receipt)
    payment = receipt.payment
    payment.status = Payment.Status.REJECTED
    payment.save()
    _review(receipt, Receipt.Status.REJECTED, actor, reason)
    booking.renew_hold(payment.consultation)
    audit.record(actor, "payment.receipt_rejected", payment)
    notices.receipt_rejected(payment.consultation)
    return receipt


def _activate(consultation, actor):
    """What the confirmed payment starts."""
    if consultation.appointment:
        booking.confirm(consultation, actor)
    else:
        transitions.change_status(consultation, Consultation.Status.ACTIVE, actor)
        open_conversation(consultation)
        notices.online_started(consultation)


def _lock_pending(receipt):
    transitions.lock(receipt.payment.consultation)
    receipt = Receipt.objects.select_related("payment__consultation__client").get(
        pk=receipt.pk
    )
    if receipt.status != Receipt.Status.PENDING_REVIEW:
        raise Conflict("invalid_status", "این رسید پیش‌تر بررسی شده است.")
    return receipt


def _review(receipt, status, actor, reason=""):
    receipt.status = status
    receipt.rejection_reason = reason
    receipt.reviewed_by = actor
    receipt.reviewed_at = timezone.now()
    receipt.save()
