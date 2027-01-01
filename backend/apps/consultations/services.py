"""The life of a consultation request, as described in docs/workflows.md."""

import uuid

from django.db import transaction
from django.db.models import Q

from apps.accounts.services import matches_user
from apps.chat import services as chat
from apps.core import audit
from apps.core.exceptions import Conflict
from apps.files.services import attach_to_consultation
from apps.payments import ledger, refunds
from apps.payments.models import Payment
from apps.scheduling import booking

from . import notices, transitions
from .models import Consultation, ConsultationMethod

Status = Consultation.Status

_CANCELLABLE = [
    Status.PENDING_REVIEW,
    Status.UNDER_REVIEW,
    Status.AWAITING_PRICE,
    Status.AWAITING_APPOINTMENT,
    Status.AWAITING_PAYMENT,
    Status.ACTIVE,
]
_PRICEABLE = [
    Status.AWAITING_PRICE,
    Status.AWAITING_APPOINTMENT,
    Status.AWAITING_PAYMENT,
]


def find_consultations(*, client=None, status=None, method=None, search=""):
    booking.expire_holds()
    consultations = Consultation.objects.select_related("client").prefetch_related(
        "appointments"
    )
    if client:
        consultations = consultations.filter(client=client)
    else:
        consultations = consultations.prefetch_related("client__groups")
    if status:
        consultations = consultations.filter(status=status)
    if method:
        consultations = consultations.filter(method=method)
    if search:
        matches = Q(subject__icontains=search) | matches_user(search, "client__")
        try:
            matches |= Q(id=uuid.UUID(search))
        except ValueError:
            pass
        consultations = consultations.filter(matches)
    return consultations


def allowed_actions(consultation):
    """What the client can do now. Later phases add their own actions."""
    actions = []
    if consultation.status == Status.AWAITING_APPOINTMENT:
        actions.append("select_slot")
    payment, appointment = consultation.payment, consultation.appointment
    under_review = payment and payment.status == Payment.Status.UNDER_REVIEW
    if consultation.status == Status.AWAITING_PAYMENT and not under_review:
        actions.append("upload_receipt" if payment else "pay")
        if appointment:
            actions.append("release_slot")
    if (
        consultation.status in _CANCELLABLE
        and not under_review
        and not booking.is_cancellation_late(appointment)
    ):
        actions.append("cancel")
    if refunds.can_request(consultation):
        actions.append("request_refund")
    return actions


@transaction.atomic
def create_consultation(client, *, method, file_ids=(), **details):
    if not ConsultationMethod.objects.filter(id=method, is_enabled=True).exists():
        raise Conflict("method_disabled", "این روش مشاوره موقتاً در دسترس نیست.")
    consultation = Consultation.objects.create(
        client=client, method_id=method, **details
    )
    attach_to_consultation(consultation, file_ids)
    transitions.add_history(consultation, client)
    notices.created(consultation)
    return consultation


def start_review(consultation, *, actor):
    return _decide(consultation, [Status.PENDING_REVIEW], Status.UNDER_REVIEW, actor)


@transaction.atomic
def accept(consultation, *, actor):
    consultation = _decide(
        consultation, [Status.UNDER_REVIEW], Status.AWAITING_PRICE, actor, "accepted"
    )
    notices.accepted(consultation)
    return consultation


@transaction.atomic
def reject(consultation, *, actor, reason):
    consultation = _decide(
        consultation,
        [Status.UNDER_REVIEW],
        Status.REJECTED,
        actor,
        "rejected",
        reason,
    )
    notices.rejected(consultation)
    return consultation


@transaction.atomic
def set_price(consultation, *, actor, amount_rial):
    consultation = transitions.lock(consultation, _PRICEABLE)
    ledger.refuse_price_change(consultation)
    old_amount = consultation.amount_rial
    consultation.amount_rial = amount_rial
    if consultation.status == Status.AWAITING_PRICE:
        online = consultation.method_id == ConsultationMethod.ID.ONLINE
        next_status = Status.AWAITING_PAYMENT if online else Status.AWAITING_APPOINTMENT
        transitions.change_status(consultation, next_status, actor)
    else:
        consultation.save()
    audit.record(
        actor, "consultation.priced", consultation, old=old_amount, new=amount_rial
    )
    if amount_rial != old_amount:
        notices.priced(consultation, is_change=old_amount is not None)
    return consultation


@transaction.atomic
def cancel_by_client(consultation, *, reason=""):
    consultation = transitions.lock(consultation, _CANCELLABLE)
    if booking.is_cancellation_late(consultation.appointment):
        raise Conflict(
            "cancellation_deadline_passed",
            "مهلت لغو این نوبت گذشته است. با ما تماس بگیرید.",
        )
    ledger.close_open_payment(consultation, Payment.Status.CANCELLED)
    booking.cancel(consultation, consultation.client)
    transitions.change_status(
        consultation, Status.CANCELLED, consultation.client, reason
    )
    chat.announce_end(consultation)
    notices.cancelled_by_client(consultation)
    return consultation


@transaction.atomic
def cancel_by_staff(consultation, *, actor, reason):
    consultation = _decide(
        consultation, _CANCELLABLE, Status.CANCELLED, actor, "cancelled", reason
    )
    ledger.close_open_payment(consultation, Payment.Status.CANCELLED)
    booking.cancel(consultation, actor)
    has_refund = refunds.start_after_cancellation(consultation, reason=reason)
    chat.announce_end(consultation)
    notices.cancelled_by_staff(consultation, has_refund=has_refund)
    return consultation


@transaction.atomic
def complete(consultation, *, actor):
    consultation = _decide(
        consultation, [Status.ACTIVE], Status.COMPLETED, actor, "completed"
    )
    booking.complete(consultation, actor)
    chat.announce_end(consultation)
    return consultation


@transaction.atomic
def update_method(method, *, actor, **changes):
    for name, value in changes.items():
        setattr(method, name, value)
    method.save(update_fields=changes)
    audit.record(actor, "method.updated", method, **changes)
    return method


@transaction.atomic
def _decide(consultation, allowed, status, actor, verb=None, reason=""):
    """Change the status on behalf of a consultant or an admin."""
    consultation = transitions.lock(consultation, allowed)
    transitions.change_status(consultation, status, actor, reason)
    if verb:
        audit.record(actor, f"consultation.{verb}", consultation)
    return consultation
