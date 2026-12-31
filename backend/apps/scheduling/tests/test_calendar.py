from datetime import timedelta

import pytest

from apps.accounts.tests.helpers import error_code
from apps.core.models import AuditLog
from apps.scheduling.models import WeeklyWindow

from .helpers import (
    CONSULTATIONS,
    SCHEDULES,
    at,
    confirmed,
    dates,
    day,
    open_hours,
    priced,
    slots,
)

PHONE = SCHEDULES + "phone/"
SETTINGS = {
    "duration_minutes": 45,
    "gap_minutes": 15,
    "min_notice_minutes": 60,
    "max_advance_days": 14,
    "hold_minutes": 20,
    "cancellation_notice_minutes": 120,
    "default_location": None,
}
LOCATION = {"title": "دفتر", "address": "نشانی آزمایشی"}


@pytest.fixture
def request_(client_api):
    return priced(client_api.user)


def test_no_working_hours_means_no_times(client_api, request_):
    assert slots(client_api, request_, day(0), day(31)) == []


def test_times_fill_the_windows(client_api, request_):
    open_hours("phone")
    assert slots(client_api, request_) == ["09:00", "09:30", "10:00", "10:30"]

    # A slot that does not fit is left out.
    open_hours("phone", duration_minutes=45, gap_minutes=10)
    assert slots(client_api, request_) == ["09:00", "09:55"]


def test_response(client_api, request_):
    open_hours("phone", end="09:30")
    path = f"{CONSULTATIONS}{request_.pk}/slots/"
    body = client_api.get(path, dates(day())).json()

    assert (body["time_zone"], body["duration_minutes"]) == ("Asia/Tehran", 30)
    assert body["slots"] == [
        {
            "starts_at": f"{day()}T09:00:00+03:30",
            "ends_at": f"{day()}T09:30:00+03:30",
        }
    ]


def test_weekday(client_api, request_):
    schedule = open_hours("phone", end="09:30")
    name = WeeklyWindow.WEEKDAYS[day().weekday()]
    schedule.weekly_windows.exclude(weekday=name).delete()

    assert slots(client_api, request_) == ["09:00"]
    assert slots(client_api, request_, day(4), day(9)) == []


def test_date_replaces_the_week(client_api, request_):
    schedule = open_hours("phone")
    schedule.date_windows.create(date=day(), start_time="17:00", end_time="17:30")

    assert slots(client_api, request_) == ["17:00"]
    assert "17:00" not in slots(client_api, request_, day(4))


def test_blocked_period(client_api, request_):
    schedule = open_hours("phone")
    schedule.blocked_periods.create(starts_at=at(9, 45), ends_at=at(10, 30))

    assert slots(client_api, request_) == ["09:00", "10:30"]


def test_notice_and_advance(client_api, request_):
    open_hours("phone", end="09:30", min_notice_minutes=0, max_advance_days=5)
    assert len(slots(client_api, request_, day(1), day(20))) == 5
    assert slots(client_api, request_, day(-10), day(-1)) == []

    open_hours("phone", end="09:30", min_notice_minutes=3 * 24 * 60)
    assert slots(client_api, request_, day(0), day(2)) == []


def test_both_calendars_share_the_consultant(client_api, request_):
    open_hours("phone")
    open_hours("in_person", gap_minutes=20)
    confirmed(client_api.user, at(10), "in_person")

    # The longer gap of the two calendars applies.
    assert slots(client_api, request_) == ["09:00"]


@pytest.mark.parametrize(
    "query",
    [
        {},
        {"from": "x", "to": "2027-01-01"},
        {"from": "2027-01-02", "to": "2027-01-01"},
        {"from": "2027-01-01", "to": "2027-02-02"},
    ],
)
def test_invalid_range(client_api, request_, query):
    path = f"{CONSULTATIONS}{request_.pk}/slots/"
    assert client_api.get(path, query).status_code == 400


def test_extreme_dates(client_api, request_):
    open_hours("phone")
    for edge in ("0001-01-01", "9999-12-31"):
        assert slots(client_api, request_, edge) == []


def test_slots_need_the_right_request(client_api, signed_in, request_):
    path = f"{CONSULTATIONS}{request_.pk}/slots/"
    assert signed_in("other").get(path, dates(day())).status_code == 404

    request_.status = "awaiting_payment"
    request_.save()
    response = client_api.get(path, dates(day()))
    assert (response.status_code, error_code(response)) == (409, "invalid_status")


def test_settings(admin_api, consultant_api):
    assert admin_api.put(PHONE, SETTINGS).status_code == 200
    assert consultant_api.get(PHONE).json() == {"method": "phone", **SETTINGS}
    assert consultant_api.get(SCHEDULES + "in_person/").json()["gap_minutes"] == 0
    assert AuditLog.objects.get().action == "schedule.updated"


@pytest.mark.parametrize(
    ("change", "field"),
    [
        ({"duration_minutes": 0}, "duration_minutes"),
        ({"gap_minutes": -1}, "gap_minutes"),
        ({"max_advance_days": 366}, "max_advance_days"),
        ({"hold_minutes": None}, "hold_minutes"),
        ({"default_location": LOCATION}, "default_location"),
    ],
)
def test_invalid_settings(admin_api, change, field):
    response = admin_api.put(PHONE, {**SETTINGS, **change})
    assert response.status_code == 400
    assert field in response.json()["error"]["fields"]


def test_default_location(admin_api):
    path = SCHEDULES + "in_person/"
    data = {**SETTINGS, "default_location": LOCATION}
    assert admin_api.put(path, data).json()["default_location"] == LOCATION
    data["default_location"] = {"title": "دفتر"}
    assert admin_api.put(path, data).status_code == 400


def window(start, end, **rest):
    return {"start_time": start, "end_time": end, **rest}


def test_weekly_windows(admin_api, consultant_api):
    week = [
        window("09:00", "12:00", weekday="saturday"),
        window("12:00", "13:00", weekday="saturday"),
        window("09:00", "12:00", weekday="sunday"),
    ]
    assert admin_api.put(PHONE + "weekly/", week).json() == week
    assert consultant_api.get(PHONE + "weekly/").json() == week

    assert admin_api.put(PHONE + "weekly/", week[:1]).json() == week[:1]
    for wrong in (
        [*week, window("11:00", "11:30", weekday="saturday")],
        [window("12:00", "12:00", weekday="sunday")],
        [window("9", "24:00", weekday="sunday")],
        [window("09:00", "10:00", weekday="someday")],
        week * 20,
        {"weekday": "sunday"},
    ):
        assert admin_api.put(PHONE + "weekly/", wrong).status_code == 400
    assert admin_api.get(PHONE + "weekly/").json() == week[:1]


def test_date_windows(admin_api):
    path = PHONE + "dates/"
    data = window("09:00", "12:00", date=str(day()))
    created = admin_api.post(path, data)
    assert created.status_code == 201
    assert admin_api.get(path).json() == [created.json()]

    for wrong in (
        window("11:00", "13:00", date=str(day())),
        window("09:00", "12:00", date=str(day(-1))),
        window("12:00", "09:00", date=str(day(5))),
    ):
        assert admin_api.post(path, wrong).status_code == 400
    assert admin_api.post(path, window("12:00", "13:00", date=str(day()))).json()["id"]

    item = f"{path}{created.json()['id']}/"
    in_other_calendar = item.replace("phone", "in_person")
    assert admin_api.delete(in_other_calendar).status_code == 404
    assert admin_api.delete(item).status_code == 204
    assert admin_api.delete(item).status_code == 404


def test_blocked_periods(admin_api, client_api):
    path = PHONE + "blocks/"
    confirmed(client_api.user, at(10))

    def block(start, end, **rest):
        data = {"starts_at": start.isoformat(), "ends_at": end.isoformat(), **rest}
        return admin_api.post(path, data)

    response = block(at(9), at(12))
    assert response.status_code == 409
    assert error_code(response) == "appointments_in_period"
    assert block(at(12), at(12)).status_code == 400
    assert block(at(9, offset=-2), at(9, offset=-1)).status_code == 400

    created = block(at(10, 30), at(12), note="تعطیل")
    assert created.status_code == 201
    assert admin_api.get(path).json() == [created.json()]
    assert admin_api.delete(f"{path}{created.json()['id']}/").status_code == 204
    assert admin_api.get(path).json() == []


def test_only_admins_change_the_calendar(client_api, consultant_api, api):
    for path in ("", "weekly/", "dates/", "blocks/"):
        assert api.get(PHONE + path).status_code == 401
        assert client_api.get(PHONE + path).status_code == 403
        assert consultant_api.get(PHONE + path).status_code == 200
    assert consultant_api.put(PHONE, SETTINGS).status_code == 403
    assert consultant_api.put(PHONE + "weekly/", []).status_code == 403
    assert consultant_api.post(PHONE + "dates/").status_code == 403
    assert consultant_api.post(PHONE + "blocks/").status_code == 403
    assert consultant_api.delete(PHONE + "dates/1/").status_code == 403
    assert consultant_api.delete(PHONE + "blocks/1/").status_code == 403


def test_online_has_no_calendar(admin_api):
    assert admin_api.get(SCHEDULES + "online/").status_code == 404


def test_changes_leave_appointments_alone(admin_api, client_api):
    appointment = confirmed(client_api.user, at(10))
    open_hours("phone")
    admin_api.put(PHONE, SETTINGS)
    admin_api.put(PHONE + "weekly/", [])

    appointment.refresh_from_db()
    assert appointment.ends_at - appointment.starts_at == timedelta(minutes=30)
