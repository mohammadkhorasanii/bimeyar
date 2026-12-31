"""How the status of a consultation changes, whatever the reason."""

from apps.core.exceptions import Conflict

from .models import Consultation, StatusChange


def invalid_status():
    return Conflict(
        "invalid_status", "وضعیت درخواست تغییر کرده است. صفحه را تازه کنید."
    )


def lock(consultation, allowed_statuses=None):
    consultation = Consultation.objects.select_for_update(of=["self"]).get(
        pk=consultation.pk
    )
    if allowed_statuses and consultation.status not in allowed_statuses:
        raise invalid_status()
    return consultation


def change_status(consultation, status, actor, reason=""):
    """``actor`` is None when nobody acted, as when a deadline has passed."""
    consultation.status = status
    consultation.save()
    add_history(consultation, actor, reason)


def add_history(consultation, actor, reason=""):
    StatusChange.objects.create(
        consultation=consultation,
        status=consultation.status,
        changed_by=actor,
        reason=reason,
    )
