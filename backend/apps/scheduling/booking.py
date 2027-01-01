"""The life of an appointment, as described in docs/workflows.md."""

from contextlib import contextmanager
from datetime import timedelta

from django.db import IntegrityError, transaction
from django.utils import timezone

from apps.consultations import notices, transitions
from apps.consultations.models import Consultation
from apps.core import audit
from apps.core.exceptions import Conflict
from apps.payments import ledger
from apps.payments.models import Payment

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
                _set_status(appointment, Status.EXPIRED, actor=None)
                ledger.close_open_payment(consultation, Payment.Status.EXPIRED)
                transitions.change_status(
                    consultation, Consultation.Status.AWAITING_APPOINTMENT, None
                )
                notices.hold_expired(consultation)
                count += 1
    return count


def select_slot(consultation, *, starts_at):
    """Hold a time for the client, or confirm it when the payment came too late
    for an earlier one."""
    expire_holds()
    with transaction.atomic(), _refuse_overlaps():
        lock_calendars()
        consultation = transitions.lock(
            consultation, [Consultation.Status.AWAITING_APPOINTMENT]
        )
        slot = _find_slot(consultation.method_id, starts_at)
        appointment = Appointment.objects.create(
            consultation=consultation,
            method=consultation.method_id,
            starts_at=slot.starts_at,
            ends_at=slot.ends_at,
            hold_expires_at=_hold_end(consultation.method_id, slot.starts_at),
        )
        _add_history(appointment, consultation.client)
        transitions.change_status(
            consultation, Consultation.Status.AWAITING_PAYMENT, consultation.client
        )
        if ledger.is_paid(consultation):
            return confirm(consultation, consultation.client)
        return appointment


def _hold_end(method, starts_at):
    minutes = ScheduleSettings.objects.get(method=method).hold_minutes
    return min(timezone.now() + timedelta(minutes=minutes), starts_at)


def release_slot(consultation):
    expire_holds()
    with transaction.atomic():
        consultation = transitions.lock(
            consultation, [Consultation.Status.AWAITING_PAYMENT]
        )
        if not consultation.appointment:
            raise transitions.invalid_status()
        ledger.close_open_payment(consultation, Payment.Status.CANCELLED)
        cancel(consultation, consultation.client)
        transitions.change_status(
            consultation, Consultation.Status.AWAITING_APPOINTMENT, consultation.client
        )


# The functions from here to `is_cancellation_late` need a locked consultation.


def cancel(consultation, actor):
    """Free the time of the consultation, if it has one."""
    if consultation.appointment:
        _set_status(consultation.appointment, Status.CANCELLED, actor)


def complete(consultation, actor):
    appointment = consultation.appointment
    if appointment is None:
        return
    if appointment.ends_at > timezone.now():
        raise Conflict("appointment_not_finished", "زمان این نوبت هنوز تمام نشده است.")
    _set_status(appointment, Status.COMPLETED, actor)


def has_lost_hold(consultation):
    """Whether the client now needs another time, having paid too late."""
    last = consultation.appointments.order_by("created_at").last()
    return (
        consultation.status == Consultation.Status.AWAITING_APPOINTMENT
        and last is not None
        and last.status == Status.EXPIRED
    )


def pause_hold(consultation):
    """Keep the time for as long as a receipt is being reviewed."""
    consultation.appointments.filter(status=Status.HELD).update(hold_expires_at=None)


def renew_hold(consultation):
    """Give the client the full time again after a rejected receipt."""
    appointment = consultation.appointment
    if appointment:
        appointment.hold_expires_at = _hold_end(
            appointment.method, appointment.starts_at
        )
        appointment.save()


def confirm(consultation, actor):
    """The payment is confirmed: so is the time, unless it has passed."""
    appointment = consultation.appointment
    if appointment.starts_at <= timezone.now():
        _set_status(appointment, Status.EXPIRED, actor)
        transitions.change_status(
            consultation, Consultation.Status.AWAITING_APPOINTMENT, actor
        )
        notices.paid_too_late(consultation)
        return appointment
    if appointment.method == ScheduledMethod.IN_PERSON:
        schedule = ScheduleSettings.objects.get(method=appointment.method)
        appointment.location = schedule.default_location
    _set_status(appointment, Status.CONFIRMED, actor)
    transitions.change_status(consultation, Consultation.Status.ACTIVE, actor)
    notices.appointment_confirmed(
        consultation,
        needs_location=appointment.method == ScheduledMethod.IN_PERSON
        and not appointment.location,
    )
    return appointment


def is_cancellation_late(appointment):
    """Whether the client can no longer cancel a confirmed appointment."""
    if appointment is None or appointment.status != Status.CONFIRMED:
        return False
    schedule = ScheduleSettings.objects.get(method=appointment.method)
    notice = timedelta(minutes=schedule.cancellation_notice_minutes)
    return timezone.now() > appointment.starts_at - notice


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


def _set_status(appointment, status, actor):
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
