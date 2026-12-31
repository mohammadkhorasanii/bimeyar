import pytest
from django.core import mail

from apps.accounts.models import Role

URL = "/api/v1/notifications/"
CONSULTATIONS = "/api/v1/consultations/"
ADMIN = "/api/v1/admin/consultations/"
REQUEST = {"method": "online", "subject": "بدهی", "description": "شرح محرمانه"}


@pytest.fixture
def commit(django_capture_on_commit_callbacks):
    """Run a call and then what waits for its transaction to be committed."""

    def run(call, *args):
        with django_capture_on_commit_callbacks(execute=True):
            response = call(*args)
        assert response.status_code < 300
        return response.json()

    return run


@pytest.fixture
def consultation(client_api, commit):
    return commit(client_api.post, CONSULTATIONS, REQUEST)


def received(client):
    return client.get(URL).json()


def titles(client):
    return [item["title"] for item in received(client)["results"]]


def recipients():
    return [message.to for message in mail.outbox]


def test_consultants_hear_about_a_new_request(
    client_api, consultant_api, admin_api, signed_in, commit
):
    inactive = signed_in("inactive", Role.CONSULTANT).user
    inactive.is_active = False
    inactive.save()

    created = commit(client_api.post, CONSULTATIONS, REQUEST)

    (item,) = received(consultant_api)["results"]
    assert item["kind"] == "consultation"
    assert item["consultation_id"] == created["id"]
    assert item["is_read"] is False
    assert received(admin_api)["count"] == received(client_api)["count"] == 0
    assert recipients() == [["consultant@example.com"]]
    message = mail.outbox[0]
    assert f"/admin/requests/{created['id']}" in message.body
    assert REQUEST["description"] not in message.body


def test_client_hears_about_the_decision(
    consultation, client_api, consultant_api, commit
):
    path = f"{ADMIN}{consultation['id']}/"
    mail.outbox.clear()

    commit(consultant_api.post, path + "review/")
    assert titles(client_api) == []
    commit(consultant_api.post, path + "accept/")
    assert titles(client_api) == ["درخواست شما پذیرفته شد"]
    assert mail.outbox == []

    for amount in (1000, 1000, 2000):
        commit(consultant_api.put, path + "price/", {"amount_rial": amount})
    assert titles(client_api)[:2] == ["هزینه مشاوره تغییر کرد", "هزینه مشاوره اعلام شد"]
    assert received(client_api)["count"] == 3
    assert recipients() == [["client@example.com"]] * 2
    assert f"/account/requests/{consultation['id']}" in mail.outbox[0].body


def test_rejection(consultation, client_api, consultant_api, commit):
    path = f"{ADMIN}{consultation['id']}/"
    mail.outbox.clear()
    commit(consultant_api.post, path + "review/")
    commit(consultant_api.post, path + "reject/", {"reason": "دلیل خصوصی"})

    assert titles(client_api) == ["درخواست شما پذیرفته نشد"]
    assert recipients() == [["client@example.com"]]
    assert "دلیل خصوصی" not in mail.outbox[0].body


def test_cancellation_reaches_the_other_side(
    client_api, consultant_api, admin_api, commit
):
    first, second = (commit(client_api.post, CONSULTATIONS, REQUEST) for _ in "ab")
    mail.outbox.clear()

    commit(client_api.post, f"{CONSULTATIONS}{first['id']}/cancel/")
    assert titles(consultant_api)[0] == "درخواست لغو شد"
    assert received(client_api)["count"] == 0

    path = f"{ADMIN}{second['id']}/cancel/"
    commit(admin_api.post, path, {"reason": "تکراری"})
    assert titles(client_api) == ["درخواست شما لغو شد"]
    assert recipients() == [["consultant@example.com"], ["client@example.com"]]


def test_refused_step_tells_nobody(consultation, client_api, consultant_api):
    path = f"{ADMIN}{consultation['id']}/accept/"

    assert consultant_api.post(path).status_code == 409
    assert received(client_api)["count"] == 0


def test_reading(client_api, consultant_api, signed_in):
    for _ in range(3):
        client_api.post(CONSULTATIONS, REQUEST)
    first = received(consultant_api)["results"][0]
    path = f"{URL}{first['id']}/read/"

    assert signed_in("other", Role.CONSULTANT).post(path).status_code == 404
    assert received(consultant_api)["unread_count"] == 3
    for _ in range(2):
        assert consultant_api.post(path).status_code == 204
    page = consultant_api.get(URL + "?page_size=1").json()
    assert (page["count"], page["unread_count"]) == (3, 2)
    assert page["results"][0]["is_read"] is True

    assert client_api.post(URL + "read-all/").status_code == 204
    assert received(consultant_api)["unread_count"] == 2
    assert consultant_api.post(URL + "read-all/").status_code == 204
    assert received(consultant_api)["unread_count"] == 0


def test_notifications_require_login(api, db):
    assert api.get(URL).status_code == 401
    assert api.post(URL + "read-all/").status_code == 401
