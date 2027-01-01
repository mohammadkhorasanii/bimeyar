"""Working hours and the free times that follow from them."""

from datetime import datetime, timedelta
from typing import NamedTuple

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.core import audit
from apps.core.exceptions import Conflict

from .models import (
    Appointment,
    BlockedPeriod,
    DateWindow,
    ScheduleSettings,
    WeeklyWindow,
)


class Slot(NamedTuple):
    starts_at: datetime
    ends_at: datetime

    def overlaps(self, other, gap=timedelta(0)):
        return (
            self.starts_at < other.ends_at + gap
            and other.starts_at < self.ends_at + gap
        )


def lock_calendars():
    """Make every change that depends on free times wait for the previous one.

    Always lock the calendars before a consultation.
    """
    list(ScheduleSettings.objects.select_for_update().order_by("method"))


def free_slots(method, first, last, *, moving=None):
    """The free times from the date ``first`` up to and including ``last``.

    ``moving`` is an appointment that staff move to another time: its own time
    does not get in the way, and the notice that clients must give is not needed.
    """
    schedules = ScheduleSettings.objects.in_bulk()
    schedule = schedules[method]
    now = timezone.now()
    today = timezone.localdate(now)
    first = max(first, today)
    last = min(last, today + timedelta(days=schedule.max_advance_days))
    if first > last:
        return []

    earliest = now
    if not moving:
        earliest += timedelta(minutes=schedule.min_notice_minutes)
    blocks = list(schedule.blocked_periods.filter(ends_at__gt=now))
    busy = list(
        Appointment.objects.filter(
            status__in=Appointment.BUSY, ends_at__gt=now - timedelta(days=1)
        ).exclude(pk=moving and moving.pk)
    )
    gaps = {
        other.method: timedelta(minutes=max(other.gap_minutes, schedule.gap_minutes))
        for other in schedules.values()
    }

    return [
        slot
        for slot in _all_slots(schedule, first, last)
        if slot.starts_at >= earliest
        and not (moving and slot.starts_at == moving.starts_at)
        and not any(slot.overlaps(block) for block in blocks)
        and not any(slot.overlaps(other, gaps[other.method]) for other in busy)
    ]


def _all_slots(schedule, first, last):
    weekly, special = {}, {}
    for window in schedule.weekly_windows.order_by("start_time"):
        weekly.setdefault(window.weekday, []).append(window)
    for window in schedule.date_windows.filter(date__range=(first, last)):
        special.setdefault(window.date, []).append(window)

    duration = timedelta(minutes=schedule.duration_minutes)
    step = duration + timedelta(minutes=schedule.gap_minutes)
    zone = timezone.get_default_timezone()
    for offset in range((last - first).days + 1):
        date = first + timedelta(days=offset)
        weekday = WeeklyWindow.WEEKDAYS[date.weekday()]
        for window in special.get(date) or weekly.get(weekday, []):
            start = datetime.combine(date, window.start_time, zone)
            end = datetime.combine(date, window.end_time, zone)
            while start + duration <= end:
                yield Slot(start, start + duration)
                start += step


@transaction.atomic
def update_settings(schedule, *, actor, **changes):
    lock_calendars()
    for name, value in changes.items():
        setattr(schedule, name, value)
    schedule.save()
    audit.record(actor, "schedule.updated", schedule, **changes)
    return schedule


@transaction.atomic
def replace_weekly_windows(schedule, windows, *, actor):
    lock_calendars()
    schedule.weekly_windows.all().delete()
    WeeklyWindow.objects.bulk_create(
        WeeklyWindow(schedule=schedule, **window) for window in windows
    )
    audit.record(actor, "schedule.weekly_updated", schedule, count=len(windows))


@transaction.atomic
def add_date_window(schedule, *, actor, date, start_time, end_time):
    lock_calendars()
    if schedule.date_windows.filter(
        date=date, start_time__lt=end_time, end_time__gt=start_time
    ).exists():
        message = "این بازه با بازه دیگری در همین تاریخ تداخل دارد."
        raise ValidationError({"start_time": [message]})
    window = DateWindow.objects.create(
        schedule=schedule, date=date, start_time=start_time, end_time=end_time
    )
    audit.record(actor, "schedule.date_added", schedule, date=str(date))
    return window


@transaction.atomic
def delete_date_window(window, *, actor):
    audit.record(
        actor, "schedule.date_deleted", window.schedule, date=str(window.date)
    )
    window.delete()


@transaction.atomic
def add_blocked_period(schedule, *, actor, starts_at, ends_at, note=""):
    lock_calendars()
    if Appointment.objects.filter(
        method=schedule.method,
        status__in=Appointment.BUSY,
        starts_at__lt=ends_at,
        ends_at__gt=starts_at,
    ).exists():
        raise Conflict(
            "appointments_in_period",
            "در این بازه نوبت ثبت شده است. ابتدا آن را جابه‌جا یا لغو کنید.",
        )
    block = BlockedPeriod.objects.create(
        schedule=schedule, starts_at=starts_at, ends_at=ends_at, note=note
    )
    _record_block(actor, "schedule.blocked", block)
    return block


@transaction.atomic
def delete_blocked_period(block, *, actor):
    _record_block(actor, "schedule.unblocked", block)
    block.delete()


def _record_block(actor, action, block):
    audit.record(
        actor,
        action,
        block.schedule,
        starts_at=block.starts_at.isoformat(),
        ends_at=block.ends_at.isoformat(),
    )
