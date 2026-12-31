import uuid

from django.conf import settings
from django.contrib.postgres.constraints import ExclusionConstraint
from django.contrib.postgres.fields import DateTimeRangeField, RangeOperators
from django.db import models
from django.db.models import F, Func, Q
from django.utils import timezone


class ScheduledMethod(models.TextChoices):
    PHONE = "phone"
    IN_PERSON = "in_person"


class ScheduleSettings(models.Model):
    """The calendar of one method. A migration creates both rows."""

    method = models.CharField(
        max_length=10, primary_key=True, choices=ScheduledMethod
    )
    duration_minutes = models.PositiveSmallIntegerField(default=30)
    gap_minutes = models.PositiveSmallIntegerField(default=0)
    min_notice_minutes = models.PositiveIntegerField(default=24 * 60)
    max_advance_days = models.PositiveSmallIntegerField(default=30)
    hold_minutes = models.PositiveSmallIntegerField(default=30)
    cancellation_notice_minutes = models.PositiveIntegerField(default=24 * 60)
    # {"title", "address"}, only for in-person appointments.
    default_location = models.JSONField(null=True)

    def __str__(self):
        return self.method


class Window(models.Model):
    """Working hours within one day, in Tehran time."""

    start_time = models.TimeField()
    end_time = models.TimeField()

    class Meta:
        abstract = True
        constraints = [
            models.CheckConstraint(
                condition=Q(end_time__gt=F("start_time")), name="%(class)s_order"
            )
        ]


class WeeklyWindow(Window):
    # In the order of `date.weekday()`.
    WEEKDAYS = [
        "monday",
        "tuesday",
        "wednesday",
        "thursday",
        "friday",
        "saturday",
        "sunday",
    ]

    schedule = models.ForeignKey(
        ScheduleSettings, on_delete=models.CASCADE, related_name="weekly_windows"
    )
    weekday = models.CharField(max_length=9, choices=[(day, day) for day in WEEKDAYS])

    def __str__(self):
        return f"{self.weekday} {self.start_time}"


class DateWindow(Window):
    """Replaces the weekly windows on its date."""

    schedule = models.ForeignKey(
        ScheduleSettings, on_delete=models.CASCADE, related_name="date_windows"
    )
    date = models.DateField()

    class Meta(Window.Meta):
        ordering = ["date", "start_time"]

    def __str__(self):
        return f"{self.date} {self.start_time}"


class BlockedPeriod(models.Model):
    schedule = models.ForeignKey(
        ScheduleSettings, on_delete=models.CASCADE, related_name="blocked_periods"
    )
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    note = models.CharField(max_length=200, blank=True)

    class Meta:
        ordering = ["starts_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(ends_at__gt=F("starts_at")), name="blockedperiod_order"
            )
        ]

    def __str__(self):
        return str(self.starts_at)


class Appointment(models.Model):
    class Status(models.TextChoices):
        HELD = "held"
        CONFIRMED = "confirmed"
        COMPLETED = "completed"
        CANCELLED = "cancelled"
        EXPIRED = "expired"

    # These take their time away from everyone else.
    BUSY = [Status.HELD, Status.CONFIRMED]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    consultation = models.ForeignKey(
        "consultations.Consultation",
        on_delete=models.PROTECT,
        related_name="appointments",
    )
    method = models.CharField(max_length=10, choices=ScheduledMethod)
    status = models.CharField(max_length=10, choices=Status, default=Status.HELD)
    starts_at = models.DateTimeField(db_index=True)
    ends_at = models.DateTimeField()
    # Null once a receipt waits for its review: the time is then kept.
    hold_expires_at = models.DateTimeField(null=True)
    location = models.JSONField(null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["starts_at", "created_at"]
        constraints = [
            # There is one consultant, so both calendars share their time.
            ExclusionConstraint(
                name="appointment_no_overlap",
                expressions=[
                    (
                        Func(
                            "starts_at",
                            "ends_at",
                            function="TSTZRANGE",
                            output_field=DateTimeRangeField(),
                        ),
                        RangeOperators.OVERLAPS,
                    )
                ],
                condition=Q(status__in=["held", "confirmed"]),
            ),
            models.UniqueConstraint(
                fields=["consultation"],
                condition=Q(status__in=["held", "confirmed"]),
                name="appointment_one_per_consultation",
            ),
            models.CheckConstraint(
                condition=Q(ends_at__gt=F("starts_at")), name="appointment_order"
            ),
            models.CheckConstraint(
                condition=Q(status="held") | Q(hold_expires_at=None),
                name="appointment_hold",
            ),
        ]
        indexes = [
            models.Index(
                fields=["hold_expires_at"],
                condition=Q(status="held"),
                name="appointment_expiry",
            )
        ]

    def __str__(self):
        return f"{self.method} {self.starts_at}"


class AppointmentChange(models.Model):
    """Every status and time an appointment has had, including the first."""

    appointment = models.ForeignKey(
        Appointment, on_delete=models.CASCADE, related_name="history"
    )
    status = models.CharField(max_length=10, choices=Appointment.Status)
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    reason = models.CharField(max_length=1000, blank=True)
    # Null when the time to pay ran out.
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, related_name="+"
    )
    changed_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return self.status
