from datetime import datetime, time, timedelta

from django.utils import timezone

from apps.consultations.models import Consultation
from apps.scheduling.models import Appointment, ScheduleSettings, WeeklyWindow

CONSULTATIONS = "/api/v1/consultations/"
SCHEDULES = "/api/v1/admin/schedules/"
APPOINTMENTS = "/api/v1/admin/appointments/"


def day(offset=3):
    return timezone.localdate() + timedelta(days=offset)


def at(hour, minute=0, offset=3):
    """A time in Tehran, some days from today."""
    return datetime.combine(
        day(offset), time(hour, minute), timezone.get_default_timezone()
    )


def open_hours(method, start="09:00", end="11:00", **settings):
    """Work at the same hours on every day of the week."""
    schedule = ScheduleSettings.objects.get(method=method)
    for name, value in settings.items():
        setattr(schedule, name, value)
    schedule.save()
    schedule.weekly_windows.all().delete()
    for weekday in WeeklyWindow.WEEKDAYS:
        schedule.weekly_windows.create(weekday=weekday, start_time=start, end_time=end)
    return schedule


def priced(client, method="phone"):
    """A request of the client that waits for a time."""
    return Consultation.objects.create(
        client=client,
        method_id=method,
        applicant_type=None if method == "online" else "individual",
        subject="مستمری",
        description="شرح محرمانه",
        status="awaiting_appointment",
        amount_rial=1000,
    )


def confirmed(client, starts_at, method="phone"):
    # Skips the payment, which the tests of payments cover.
    consultation = priced(client, method)
    Consultation.objects.filter(pk=consultation.pk).update(status="active")
    return Appointment.objects.create(
        consultation=consultation,
        method=method,
        status="confirmed",
        starts_at=starts_at,
        ends_at=starts_at + timedelta(minutes=30),
    )


def dates(first, last=None):
    return {"from": str(first), "to": str(last or first)}


def slots(client, consultation, first=None, last=None):
    response = client.get(
        f"{CONSULTATIONS}{consultation.pk}/slots/", dates(first or day(), last)
    )
    assert response.status_code == 200
    return [slot["starts_at"][11:16] for slot in response.json()["slots"]]


def select(client, consultation, starts_at):
    return client.post(
        f"{CONSULTATIONS}{consultation.pk}/appointment/",
        {"starts_at": starts_at.isoformat()},
    )


def release(client, consultation):
    return client.delete(f"{CONSULTATIONS}{consultation.pk}/appointment/")


def let_holds_run_out():
    Appointment.objects.filter(status="held").update(
        hold_expires_at=timezone.now() - timedelta(seconds=1)
    )
