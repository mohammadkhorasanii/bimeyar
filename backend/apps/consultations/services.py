"""The life of a consultation request, as described in docs/workflows.md."""

import uuid

from django.db import transaction
from django.db.models import Q

from apps.accounts.services import matches_user
from apps.core import audit
from apps.core.exceptions import Conflict
from apps.files.services import attach_to_consultation

from . import notices
from .models import Consultation, ConsultationMethod, StatusChange

Status = Consultation.Status

# TODO: active consultations can be cancelled and completed too, once
# appointments (phase B5) and refunds (phase B6) exist. Nothing can become
# active before that.
_CANCELLABLE = [
    Status.PENDING_REVIEW,
    Status.UNDER_REVIEW,
    Status.AWAITING_PRICE,
    Status.AWAITING_APPOINTMENT,
    Status.AWAITING_PAYMENT,
]
_PRICEABLE = [
    Status.AWAITING_PRICE,
    Status.AWAITING_APPOINTMENT,
    Status.AWAITING_PAYMENT,
]


def find_consultations(*, client=None, status=None, method=None, search=""):
    consultations = Consultation.objects.select_related("client")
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
    return ["cancel"] if consultation.status in _CANCELLABLE else []


@transaction.atomic
def create_consultation(client, *, method, file_ids=(), **details):
    if not ConsultationMethod.objects.filter(id=method, is_enabled=True).exists():
        raise Conflict("method_disabled", "این روش مشاوره موقتاً در دسترس نیست.")
    consultation = Consultation.objects.create(
        client=client, method_id=method, **details
    )
    attach_to_consultation(consultation, file_ids)
    _add_history(consultation, client)
    notices.created(consultation)
    return consultation


def start_review(consultation, *, actor):
    return _decide(
        consultation, [Status.PENDING_REVIEW], Status.UNDER_REVIEW, actor
    )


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
    # TODO: refuse with `price_locked` once a payment exists (phase B6).
    consultation = _lock(consultation, _PRICEABLE)
    old_amount = consultation.amount_rial
    consultation.amount_rial = amount_rial
    if consultation.status == Status.AWAITING_PRICE:
        online = consultation.method_id == ConsultationMethod.ID.ONLINE
        next_status = (
            Status.AWAITING_PAYMENT if online else Status.AWAITING_APPOINTMENT
        )
        _change_status(consultation, next_status, actor)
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
    consultation = _lock(consultation, _CANCELLABLE)
    _change_status(consultation, Status.CANCELLED, consultation.client, reason)
    notices.cancelled_by_client(consultation)
    return consultation


@transaction.atomic
def cancel_by_staff(consultation, *, actor, reason):
    consultation = _decide(
        consultation, _CANCELLABLE, Status.CANCELLED, actor, "cancelled", reason
    )
    notices.cancelled_by_staff(consultation)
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
    consultation = _lock(consultation, allowed)
    _change_status(consultation, status, actor, reason)
    if verb:
        audit.record(actor, f"consultation.{verb}", consultation)
    return consultation


def _lock(consultation, allowed_statuses):
    consultation = Consultation.objects.select_for_update(of=["self"]).get(
        pk=consultation.pk
    )
    if consultation.status not in allowed_statuses:
        raise Conflict(
            "invalid_status",
            "وضعیت درخواست تغییر کرده است. صفحه را تازه کنید.",
        )
    return consultation


def _change_status(consultation, status, actor, reason=""):
    consultation.status = status
    consultation.save()
    _add_history(consultation, actor, reason)


def _add_history(consultation, actor, reason=""):
    StatusChange.objects.create(
        consultation=consultation,
        status=consultation.status,
        changed_by=actor,
        reason=reason,
    )
