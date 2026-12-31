"""The life of an appointment, as described in docs/workflows.md."""

from contextlib import contextmanager
from datetime import timedelta

from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.consultations import notices, transitions
from apps.consultations.models import Consultation
from apps.core import audit
from apps.core.exceptions import Conflict

from .calendar import free_slots, lock_calendars
from .models import Appointment, AppointmentChange, ScheduledMethod, ScheduleSettings

Status = Appointment.Status


def expire_holds():
    """Free the times that were not paid for in time.

    Everything that shows or depends on appointments calls this first, so nobody
    waits for the periodic command.
    """
    overdue = Appointment.objects.filter(
        status=Status.HELD, hold_expires_at__lte=timezone.now()
    )
    count = 0
    for appointment in overdue.select_related("consultation"):
        with transaction.atomic():
            consultation = transitions.lock(appointment.consultation)
            # Another request may have been faster.
            appointment = overdue.filter(pk=appointment.pk).first()
            if appointment:
                _end(appointment, Status.EXPIRED, actor=None)
                transitions.change_status(
                    consultation, Consultation.Status.AWAITING_APPOINTMENT, None
                )
                notices.hold_expired(consultation)
                count += 1
    return count


def select_slot(consultation, *, starts_at):
    # TODO: confirm the appointment at once when a payment of the consultation
    # is already confirmed (phase B6).
    expire_holds()
    with transaction.atomic(), _refuse_overlaps():
        lock_calendars()
        consultation = transitions.lock(
            consultation, [Consultation.Status.AWAITING_APPOINTMENT]
        )
        slot = _find_slot(consultation.method_id, starts_at)
        schedule = ScheduleSettings.objects.get(method=consultation.method_id)
        hold_ends = timezone.now() + timedelta(minutes=schedule.hold_minutes)
        appointment = Appointment.objects.create(
            consultation=consultation,
            method=consultation.method_id,
            starts_at=slot.starts_at,
            ends_at=slot.ends_at,
            hold_expires_at=min(hold_ends, slot.starts_at),
        )
        _add_history(appointment, consultation.client)
        transitions.change_status(
            consultation, Consultation.Status.AWAITING_PAYMENT, consultation.client
        )
        return appointment


def release_slot(consultation):
    # TODO: refuse with `payment_under_review` and cancel the open payment
    # (phase B6).
    expire_holds()
    with transaction.atomic():
        consultation = transitions.lock(
            consultation, [Consultation.Status.AWAITING_PAYMENT]
        )
        if not cancel_hold(consultation, consultation.client):
            raise transitions.invalid_status()
        transitions.change_status(
            consultation, Consultation.Status.AWAITING_APPOINTMENT, consultation.client
        )


def cancel_hold(consultation, actor):
    """Free the held time of a locked consultation. Tells whether it had one."""
    appointment = consultation.appointments.filter(status=Status.HELD).first()
    if appointment:
        _end(appointment, Status.CANCELLED, actor)
    return appointment is not None


@transaction.atomic
def reschedule(appointment, *, actor, starts_at, reason):
    with _refuse_overlaps():
        lock_calendars()
        appointment = _lock_confirmed(appointment)
        old_start = appointment.starts_at
        slot = _find_slot(appointment.method, starts_at, moving=appointment)
        appointment.starts_at, appointment.ends_at = slot
        appointment.save()
        _add_history(appointment, actor, reason)
        audit.record(
            actor,
            "appointment.rescheduled",
            appointment,
            old=old_start.isoformat(),
            new=slot.starts_at.isoformat(),
        )
        notices.rescheduled(appointment.consultation)
        return appointment


@transaction.atomic
def set_location(appointment, *, actor, location):
    if appointment.method != ScheduledMethod.IN_PERSON:
        raise Conflict("not_in_person", "فقط نوبت حضوری مکان دارد.")
    appointment = _lock_confirmed(appointment)
    appointment.location = location
    appointment.save()
    audit.record(actor, "appointment.location_set", appointment, **location)
    notices.location_set(appointment.consultation)
    return appointment


def _find_slot(method, starts_at, **options):
    date = timezone.localdate(starts_at)
    for slot in free_slots(method, date, date, **options):
        if slot.starts_at == starts_at:
            return slot
    raise _slot_unavailable()


def _slot_unavailable():
    return Conflict(
        "slot_unavailable", "این زمان دیگر در دسترس نیست. زمان دیگری انتخاب کنید."
    )


@contextmanager
def _refuse_overlaps():
    """The lock on the calendars prevents overlaps; the database makes sure."""
    try:
        with transaction.atomic():
            yield
    except IntegrityError as error:
        if "appointment_no_overlap" not in str(error):
            raise
        raise _slot_unavailable() from error


def _lock_confirmed(appointment):
    transitions.lock(appointment.consultation)
    appointment = Appointment.objects.select_related("consultation__client").get(
        pk=appointment.pk
    )
    if appointment.status != Status.CONFIRMED:
        raise transitions.invalid_status()
    return appointment


def _end(appointment, status, actor):
    appointment.status = status
    appointment.hold_expires_at = None
    appointment.save()
    _add_history(appointment, actor)


def _add_history(appointment, actor, reason=""):
    AppointmentChange.objects.create(
        appointment=appointment,
        status=appointment.status,
        starts_at=appointment.starts_at,
        ends_at=appointment.ends_at,
        changed_by=actor,
        reason=reason,
    )
