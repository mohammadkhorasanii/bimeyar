from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from importlib import import_module

import pytest
from django.apps import apps
from django.core import mail
from django.core.management import call_command
from django.db import IntegrityError, connection
from django.utils import timezone

from apps.accounts.models import User
from apps.accounts.tests.helpers import error_code
from apps.consultations.models import Consultation, ConsultationMethod
from apps.core.exceptions import Conflict
from apps.core.models import AuditLog, Notification
from apps.scheduling import booking
from apps.scheduling.calendar import Slot
from apps.scheduling.models import Appointment, ScheduleSettings

from .helpers import (
    APPOINTMENTS,
    CONSULTATIONS,
    at,
    confirmed,
    dates,
    day,
    let_holds_run_out,
    open_hours,
    priced,
    release,
    select,
    slots,
)

LOCATION = {"title": "دفتر", "address": "نشانی آزمایشی"}


@pytest.fixture
def calendar(db):
    return open_hours("phone")


@pytest.fixture
def request_(client_api, calendar):
    return priced(client_api.user)


def seen(client, consultation):
    return client.get(f"{CONSULTATIONS}{consultation.pk}/").json()


def statuses(consultation):
    return [change.status for change in consultation.status_history.all()]


def test_select(client_api, request_):
    assert seen(client_api, request_)["allowed_actions"] == ["select_slot", "cancel"]
    response = select(client_api, request_, at(9, 30))

    assert response.status_code == 201
    appointment = response.json()
    assert (appointment["status"], appointment["method"]) == ("held", "phone")
    assert appointment["starts_at"] == f"{day()}T09:30:00+03:30"
    held_for = Appointment.objects.get().hold_expires_at - timezone.now()
    assert timedelta(minutes=29) < held_for <= timedelta(minutes=30)

    consultation = seen(client_api, request_)
    assert consultation["status"] == "awaiting_payment"
    assert consultation["appointment"] == appointment
    assert consultation["allowed_actions"] == ["release_slot", "cancel"]
    listed = client_api.get(CONSULTATIONS).json()["results"][0]
    assert listed["appointment"] == appointment


def test_a_held_time_is_taken(client_api, signed_in, request_):
    select(client_api, request_, at(9, 30))
    other = signed_in("other")
    theirs = priced(other.user)

    assert slots(other, theirs) == ["09:00", "10:00", "10:30"]
    response = select(other, theirs, at(9, 30))
    assert (response.status_code, error_code(response)) == (409, "slot_unavailable")
    assert seen(other, theirs)["status"] == "awaiting_appointment"
    assert select(other, theirs, at(10)).status_code == 201


@pytest.mark.parametrize(
    "starts_at", [at(9, 10), at(12), at(9, offset=0), at(9, offset=40)]
)
def test_only_offered_times(client_api, request_, starts_at):
    response = select(client_api, request_, starts_at)

    assert (response.status_code, error_code(response)) == (409, "slot_unavailable")
    assert not Appointment.objects.exists()


@pytest.mark.parametrize(
    "value", [None, "", "x", "9999-12-31T23:59:00Z", "0001-01-01T00:00:00+14:00"]
)
def test_invalid_time(client_api, request_, value):
    path = f"{CONSULTATIONS}{request_.pk}/appointment/"
    assert client_api.post(path, {"starts_at": value}).status_code == 400


def test_select_needs_the_right_request(client_api, signed_in, request_):
    assert select(signed_in("other"), request_, at(9)).status_code == 404
    select(client_api, request_, at(9))
    response = select(client_api, request_, at(10))
    assert (response.status_code, error_code(response)) == (409, "invalid_status")


def test_selection_is_rate_limited(client_api, request_):
    for _ in range(20):
        select(client_api, request_, at(12))
    assert select(client_api, request_, at(9)).status_code == 429


def test_release(client_api, signed_in, request_):
    assert release(client_api, request_).status_code == 409
    select(client_api, request_, at(9))
    assert release(signed_in("other"), request_).status_code == 404

    assert release(client_api, request_).status_code == 204

    consultation = seen(client_api, request_)
    assert consultation["status"] == "awaiting_appointment"
    assert consultation["appointment"] is None
    assert Appointment.objects.get().status == "cancelled"
    assert select(client_api, request_, at(9)).status_code == 201


def test_online_payment_has_nothing_to_release(client_api):
    consultation = Consultation.objects.create(
        client=client_api.user,
        method_id="online",
        status="awaiting_payment",
        amount_rial=1,
    )
    assert release(client_api, consultation).status_code == 409
    assert seen(client_api, consultation)["allowed_actions"] == ["cancel"]


def test_hold_runs_out(client_api, signed_in, request_):
    select(client_api, request_, at(9))
    let_holds_run_out()

    other = signed_in("other")
    theirs = priced(other.user)
    assert select(other, theirs, at(9)).status_code == 201

    consultation = seen(client_api, request_)
    assert consultation["status"] == "awaiting_appointment"
    assert consultation["appointment"] is None
    assert statuses(request_) == ["awaiting_payment", "awaiting_appointment"]
    expired = request_.appointments.get()
    assert expired.status == "expired"
    assert [change.changed_by for change in expired.history.all()] == [
        client_api.user,
        None,
    ]
    notification = Notification.objects.get(recipient=client_api.user)
    assert notification.kind == "appointment"
    assert mail.outbox == []


def test_command_frees_overdue_holds_once(client_api, request_, capsys):
    select(client_api, request_, at(9))
    call_command("expire_holds")
    let_holds_run_out()
    for _ in range(2):
        call_command("expire_holds")

    counts = [line.split()[1] for line in capsys.readouterr().out.splitlines()]
    assert counts == ["0", "1", "0"]


def test_hold_under_review_does_not_run_out(client_api, request_):
    select(client_api, request_, at(9))
    Appointment.objects.update(hold_expires_at=None)

    assert booking.expire_holds() == 0
    assert seen(client_api, request_)["appointment"]["status"] == "held"


def test_hold_ends_when_the_appointment_starts(client_api, request_):
    # The window covers what is left of today, and tomorrow for late test runs.
    open_hours("phone", "00:00", "23:59", duration_minutes=5, min_notice_minutes=0)
    ScheduleSettings.objects.filter(method="phone").update(hold_minutes=1440)
    path = f"{CONSULTATIONS}{request_.pk}/slots/"
    first = client_api.get(path, dates(day(0), day(1))).json()["slots"][0]
    client_api.post(
        f"{CONSULTATIONS}{request_.pk}/appointment/", {"starts_at": first["starts_at"]}
    )

    appointment = Appointment.objects.get()
    assert appointment.hold_expires_at == appointment.starts_at


@pytest.mark.parametrize("by_staff", [True, False])
def test_cancelling_the_request_frees_the_time(
    client_api, consultant_api, request_, by_staff
):
    select(client_api, request_, at(9))
    if by_staff:
        path = f"/api/v1/admin/consultations/{request_.pk}/cancel/"
        assert consultant_api.post(path, {"reason": "سفر"}).status_code == 200
    else:
        path = f"{CONSULTATIONS}{request_.pk}/cancel/"
        response = client_api.post(path)
        assert response.json()["appointment"] is None

    assert Appointment.objects.get().status == "cancelled"
    assert slots(client_api, priced(client_api.user))[0] == "09:00"


def test_staff_calendar(client_api, consultant_api, admin_api, request_):
    select(client_api, request_, at(9))
    confirmed(client_api.user, at(10), "in_person")
    confirmed(client_api.user, at(10, offset=5))

    page = consultant_api.get(APPOINTMENTS, dates(day())).json()
    assert [item["status"] for item in page["results"]] == ["held", "confirmed"]
    assert page["results"][0]["client_mobile"] == client_api.user.mobile
    for change, count in (
        ({"to": day(5)}, 3),
        ({"method": "in_person"}, 1),
        ({"status": "held"}, 1),
    ):
        query = {**dates(day()), **change}
        assert admin_api.get(APPOINTMENTS, query).json()["count"] == count
    let_holds_run_out()
    query = {**dates(day()), "status": "held"}
    assert consultant_api.get(APPOINTMENTS, query).json()["count"] == 0
    assert consultant_api.get(APPOINTMENTS).status_code == 400
    assert client_api.get(APPOINTMENTS, dates(day())).status_code == 403


def move(client, appointment, starts_at, reason="سفر"):
    return client.post(
        f"{APPOINTMENTS}{appointment.pk}/reschedule/",
        {"starts_at": starts_at.isoformat(), "reason": reason},
    )


def test_reschedule(
    client_api, consultant_api, calendar, django_capture_on_commit_callbacks
):
    appointment = confirmed(client_api.user, at(9))
    path = f"{APPOINTMENTS}{appointment.pk}/slots/"
    offered = consultant_api.get(path, dates(day())).json()["slots"]
    assert [slot["starts_at"][11:16] for slot in offered] == ["09:30", "10:00", "10:30"]

    with django_capture_on_commit_callbacks(execute=True):
        response = move(consultant_api, appointment, at(10))

    assert response.status_code == 200
    assert response.json()["starts_at"] == f"{day()}T10:00:00+03:30"
    assert response.json()["status"] == "confirmed"
    (change,) = appointment.history.all()
    assert (change.starts_at, change.reason) == (at(10), "سفر")
    assert AuditLog.objects.get().details["old"].startswith(str(day()))
    assert [message.to for message in mail.outbox] == [
        ["client@example.com"],
        ["consultant@example.com"],
    ]
    assert "سفر" not in mail.outbox[0].body
    assert slots(client_api, priced(client_api.user)) == ["09:00", "09:30", "10:30"]


def test_staff_may_move_to_a_time_without_notice(client_api, admin_api):
    open_hours("phone", min_notice_minutes=3 * 24 * 60)
    appointment = confirmed(client_api.user, at(9, offset=5))
    assert move(admin_api, appointment, at(9, offset=1)).status_code == 200


def test_refused_reschedule(client_api, consultant_api, calendar):
    appointment = confirmed(client_api.user, at(9))
    confirmed(client_api.user, at(10))

    assert move(consultant_api, appointment, at(10, 30), "").status_code == 400
    assert move(client_api, appointment, at(10, 30)).status_code == 403
    response = move(consultant_api, appointment, at(10))
    assert (response.status_code, error_code(response)) == (409, "slot_unavailable")
    appointment.refresh_from_db()
    assert appointment.starts_at == at(9)

    Appointment.objects.filter(pk=appointment.pk).update(status="cancelled")
    response = move(consultant_api, appointment, at(10, 30))
    assert (response.status_code, error_code(response)) == (409, "invalid_status")


def test_location(client_api, consultant_api, admin_api, request_):
    phone = confirmed(client_api.user, at(9))
    visit = confirmed(client_api.user, at(10), "in_person")

    def locate(client, appointment, data=LOCATION):
        return client.put(f"{APPOINTMENTS}{appointment.pk}/location/", data)

    assert error_code(locate(admin_api, phone)) == "not_in_person"
    assert locate(consultant_api, visit).status_code == 403
    assert locate(admin_api, visit, {"title": "x"}).status_code == 400
    assert locate(admin_api, visit).json()["location"] == LOCATION
    assert seen(client_api, visit.consultation)["appointment"]["location"] == LOCATION
    assert Notification.objects.filter(kind="appointment").count() == 2

    Appointment.objects.filter(pk=visit.pk).update(status="completed")
    assert error_code(locate(admin_api, visit)) == "invalid_status"


def test_database_refuses_overlaps(client_api):
    confirmed(client_api.user, at(9))
    with pytest.raises(IntegrityError, match="appointment_no_overlap"):
        confirmed(client_api.user, at(9, 15), "in_person")


def test_overlap_that_only_the_database_sees(client_api, request_, monkeypatch):
    confirmed(client_api.user, at(9))
    slot = Slot(at(9), at(9, 30))
    monkeypatch.setattr(booking, "_find_slot", lambda *_: slot)
    assert error_code(select(client_api, request_, at(9))) == "slot_unavailable"


def new_requests(count):
    """Requests of as many people, one for each parallel booking."""
    people = [
        User.objects.create_user(
            email=f"p{number}@example.com",
            mobile=f"0936{number:07}",
            full_name="x",
            password=None,
        )
        for number in range(count)
    ]
    return [priced(person) for person in people]


def in_parallel(function, items):
    def run(item):
        try:
            return function(item)
        except Conflict as error:
            return error.get_codes()
        finally:
            connection.close()

    with ThreadPoolExecutor(8) as pool:
        return list(pool.map(run, items))


@pytest.fixture
def seeded(transactional_db):
    """An earlier transactional test may have emptied the seeded tables."""
    if not ConsultationMethod.objects.exists():
        import_module("apps.consultations.migrations.0002_methods").create_methods(
            apps, None
        )
        import_module("apps.scheduling.migrations.0002_schedules").create_schedules(
            apps, None
        )


def test_parallel_selections_give_the_time_to_one(seeded):
    open_hours("phone")
    results = in_parallel(
        lambda request: booking.select_slot(request, starts_at=at(9)).status,
        new_requests(8),
    )
    assert results.count("held") == 1
    assert results.count("slot_unavailable") == 7


def test_parallel_expiry_happens_once(seeded):
    open_hours("phone")
    requests = new_requests(4)
    for number, request in enumerate(requests):
        booking.select_slot(request, starts_at=at(9) + timedelta(minutes=30 * number))
    let_holds_run_out()

    assert sum(in_parallel(lambda _: booking.expire_holds(), range(8))) == 4
    assert Notification.objects.count() == 4
