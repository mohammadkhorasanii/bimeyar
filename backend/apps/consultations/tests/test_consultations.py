import uuid

import pytest
from django.db import IntegrityError

from apps.accounts.tests.helpers import error_code
from apps.consultations.models import Consultation, ConsultationMethod
from apps.core.models import AuditLog

URL = "/api/v1/consultations/"
ADMIN_URL = "/api/v1/admin/consultations/"
ONLINE = {
    "method": "online",
    "subject": "اعتراض به بدهی",
    "description": "برای کارگاه بدهی اعلام شده است.",
}
PHONE = {**ONLINE, "method": "phone", "applicant_type": "company"}


def create(client, data=ONLINE):
    response = client.post(URL, data)
    assert response.status_code == 201
    return response.json()


def act(client, consultation, action, data=None):
    return client.post(f"{ADMIN_URL}{consultation['id']}/{action}/", data)


def set_price(client, consultation, amount=5_000_000):
    path = f"{ADMIN_URL}{consultation['id']}/price/"
    return client.put(path, {"amount_rial": amount})


def accepted(client_api, consultant_api, data=ONLINE):
    consultation = create(client_api, data)
    act(consultant_api, consultation, "review")
    assert act(consultant_api, consultation, "accept").status_code == 200
    return consultation


def test_create(client_api):
    consultation = create(client_api)

    assert consultation["status"] == "pending_review"
    assert consultation["applicant_type"] is None
    assert consultation["amount_rial"] is None
    assert consultation["allowed_actions"] == ["cancel"]
    assert [item["status"] for item in consultation["status_history"]] == [
        "pending_review"
    ]
    assert client_api.get(f"{URL}{consultation['id']}/").json() == consultation


def test_create_requires_login(api, db):
    assert api.post(URL, ONLINE).status_code == 401
    assert not Consultation.objects.exists()


@pytest.mark.django_db
@pytest.mark.parametrize("role", ["consultant_api", "admin_api"])
def test_staff_cannot_create(role, request):
    client = request.getfixturevalue(role)
    response = client.post(URL, ONLINE)
    assert response.status_code == 403
    assert error_code(response) == "permission_denied"
    assert not Consultation.objects.exists()
    assert client.get(URL).status_code == 200


@pytest.mark.parametrize(
    ("change", "field"),
    [
        ({"method": "email"}, "method"),
        ({"method": "phone"}, "applicant_type"),
        ({"method": "in_person"}, "applicant_type"),
        ({"applicant_type": "company"}, "applicant_type"),
        ({"subject": "  "}, "subject"),
        ({"subject": "x" * 201}, "subject"),
        ({"description": ""}, "description"),
        ({"description": "x" * 5001}, "description"),
        ({"file_ids": ["x"]}, "file_ids.0"),
    ],
)
def test_create_validation(client_api, change, field):
    response = client_api.post(URL, {**ONLINE, **change})

    assert response.status_code == 400
    assert field in response.json()["error"]["fields"]
    assert not Consultation.objects.exists()


def test_client_cannot_choose_status_or_price(client_api):
    consultation = create(client_api, {**ONLINE, "status": "active", "amount_rial": 1})

    assert consultation["status"] == "pending_review"
    assert consultation["amount_rial"] is None


def test_unknown_file_is_refused(client_api):
    response = client_api.post(URL, {**ONLINE, "file_ids": [str(uuid.uuid4())]})

    assert response.status_code == 409
    assert error_code(response) == "file_not_usable"


def test_disabled_method_only_refuses_new_requests(client_api, consultant_api):
    consultation = create(client_api)
    ConsultationMethod.objects.filter(id="online").update(is_enabled=False)

    response = client_api.post(URL, ONLINE)

    assert response.status_code == 409
    assert error_code(response) == "method_disabled"
    create(client_api, PHONE)
    assert act(consultant_api, consultation, "review").status_code == 200


def test_create_is_rate_limited(client_api):
    for _ in range(10):
        create(client_api)

    assert client_api.post(URL, ONLINE).status_code == 429
    assert client_api.get(URL).status_code == 200


def test_requests_of_others_are_hidden(client_api, signed_in):
    consultation = create(client_api)
    stranger = signed_in("stranger")

    assert stranger.get(f"{URL}{consultation['id']}/").status_code == 404
    assert stranger.post(f"{URL}{consultation['id']}/cancel/").status_code == 404
    assert stranger.get(URL).json()["count"] == 0


def test_list_filters_and_pages(client_api):
    online, phone = create(client_api), create(client_api, PHONE)

    page = client_api.get(URL, {"page_size": 1}).json()
    assert (page["count"], page["results"][0]["id"]) == (2, phone["id"])
    page = client_api.get(URL, {"page_size": 1, "page": 2}).json()
    assert page["results"][0]["id"] == online["id"]
    assert client_api.get(URL, {"page": 10**30}).json()["results"] == []
    assert client_api.get(URL, {"method": "phone"}).json()["count"] == 1
    assert client_api.get(URL, {"status": "active"}).json()["count"] == 0
    for query in ({"page": 0}, {"page_size": 101}, {"status": "x"}):
        assert client_api.get(URL, query).status_code == 400


@pytest.mark.parametrize(
    ("data", "status"),
    [(ONLINE, "awaiting_payment"), (PHONE, "awaiting_appointment")],
)
def test_review_accept_and_price(client_api, consultant_api, data, status):
    consultation = accepted(client_api, consultant_api, data)
    response = set_price(consultant_api, consultation)

    assert response.status_code == 200
    assert response.json()["client"]["email"] == "client@example.com"
    seen = client_api.get(f"{URL}{consultation['id']}/").json()
    assert seen["allowed_actions"][-1] == "cancel"
    assert (seen["status"], seen["amount_rial"]) == (status, 5_000_000)
    assert [item["status"] for item in seen["status_history"]] == [
        "pending_review",
        "under_review",
        "awaiting_price",
        status,
    ]
    assert list(AuditLog.objects.values_list("action", flat=True)) == [
        "consultation.priced",
        "consultation.accepted",
    ]


def test_price_can_be_corrected(client_api, consultant_api):
    consultation = accepted(client_api, consultant_api)
    set_price(consultant_api, consultation)
    response = set_price(consultant_api, consultation, 6_000_000)

    assert response.json()["amount_rial"] == 6_000_000
    assert len(response.json()["status_history"]) == 4
    assert AuditLog.objects.first().details == {"old": 5_000_000, "new": 6_000_000}


@pytest.mark.parametrize("amount", [0, -1, 1.5, "abc", None, 2**63])
def test_invalid_price(client_api, consultant_api, amount):
    consultation = accepted(client_api, consultant_api)

    assert set_price(consultant_api, consultation, amount).status_code == 400


def test_reject_needs_a_reason_the_client_can_read(client_api, consultant_api):
    consultation = create(client_api)
    act(consultant_api, consultation, "review")
    assert act(consultant_api, consultation, "reject").status_code == 400

    response = act(consultant_api, consultation, "reject", {"reason": "خارج از حوزه"})

    assert response.status_code == 200
    seen = client_api.get(f"{URL}{consultation['id']}/").json()
    assert seen["status"] == "rejected"
    assert seen["rejection_reason"] == "خارج از حوزه"
    assert seen["cancellation_reason"] is None
    assert seen["allowed_actions"] == []


def test_steps_cannot_be_skipped_or_repeated(client_api, consultant_api):
    consultation = create(client_api)
    reason = {"reason": "دلیل"}

    assert act(consultant_api, consultation, "accept").status_code == 409
    assert act(consultant_api, consultation, "reject", reason).status_code == 409
    assert set_price(consultant_api, consultation).status_code == 409
    act(consultant_api, consultation, "review")
    response = act(consultant_api, consultation, "review")
    assert response.status_code == 409
    assert error_code(response) == "invalid_status"
    act(consultant_api, consultation, "reject", reason)
    assert act(consultant_api, consultation, "accept").status_code == 409
    assert act(consultant_api, consultation, "cancel", reason).status_code == 409


def test_client_cancels(client_api, consultant_api):
    consultation = accepted(client_api, consultant_api)
    path = f"{URL}{consultation['id']}/cancel/"

    response = client_api.post(path, {"reason": "منصرف شدم"})

    assert response.status_code == 200
    assert response.json()["cancellation_reason"] == "منصرف شدم"
    assert response.json()["allowed_actions"] == []
    assert client_api.post(path).status_code == 409
    assert set_price(consultant_api, consultation).status_code == 409


def test_client_cancels_without_a_reason(client_api):
    consultation = create(client_api)
    response = client_api.post(f"{URL}{consultation['id']}/cancel/")

    assert response.json()["status"] == "cancelled"
    assert response.json()["cancellation_reason"] is None


@pytest.mark.parametrize("staff", ["consultant_api", "admin_api"])
def test_staff_cancels_with_a_reason(client_api, staff, request):
    staff = request.getfixturevalue(staff)
    consultation = create(client_api)

    assert act(staff, consultation, "cancel").status_code == 400
    response = act(staff, consultation, "cancel", {"reason": "تعطیلی"})
    assert response.json()["cancellation_reason"] == "تعطیلی"


def test_roles(client_api, admin_api):
    consultation = create(client_api)

    for client in (client_api, admin_api):
        for action in ("review", "accept", "reject"):
            response = act(client, consultation, action, {"reason": "x"})
            assert response.status_code == 403
        assert set_price(client, consultation).status_code == 403
    assert act(client_api, consultation, "cancel", {"reason": "x"}).status_code == 403
    assert client_api.get(ADMIN_URL).status_code == 403
    assert client_api.get(f"{ADMIN_URL}{consultation['id']}/").status_code == 403
    assert admin_api.get(f"{ADMIN_URL}{consultation['id']}/").status_code == 200


def test_staff_search(client_api, consultant_api):
    consultation = create(client_api)
    mobile = client_api.user.mobile
    persian_mobile = mobile.translate(str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹"))

    for search in ("بدهی", "CLIENT@", mobile, persian_mobile, consultation["id"]):
        page = consultant_api.get(ADMIN_URL, {"search": search}).json()
        assert page["count"] == 1, search
        assert page["results"][0]["client"]["mobile"] == mobile
    assert consultant_api.get(ADMIN_URL, {"search": "نیست"}).json()["count"] == 0


def test_staff_list_query_count(
    client_api, consultant_api, django_assert_max_num_queries
):
    for _ in range(5):
        create(client_api)

    # Session, user, roles of the user, overdue holds, count, page, appointments
    # and roles of the clients.
    with django_assert_max_num_queries(8):
        consultant_api.get(ADMIN_URL)


def test_database_refuses_an_unpriced_payment(client_api):
    consultation = create(client_api)

    with pytest.raises(IntegrityError, match="consultation_priced"):
        Consultation.objects.filter(id=consultation["id"]).update(
            status="awaiting_payment"
        )


def test_methods(api, db):
    methods = api.get("/api/v1/methods/").json()

    assert [method["id"] for method in methods] == ["online", "phone", "in_person"]
    assert all(method["is_enabled"] for method in methods)


def test_methods_are_switched_independently(api, admin_api, consultant_api):
    path = "/api/v1/admin/methods/phone/"
    assert consultant_api.patch(path, {"is_enabled": False}).status_code == 403
    assert admin_api.patch(path, {"is_enabled": False}).status_code == 200

    enabled = {m["id"]: m["is_enabled"] for m in api.get("/api/v1/methods/").json()}
    assert enabled == {"online": True, "phone": False, "in_person": True}
    log = admin_api.get("/api/v1/admin/audit-logs/").json()["results"][0]
    assert (log["action"], log["target_id"]) == ("method.updated", "phone")
    assert log["details"] == {"is_enabled": False}


def test_method_validation(admin_api):
    path = "/api/v1/admin/methods/{}/"
    assert admin_api.patch(path.format("fax"), {"title": "x"}).status_code == 404
    for data in ({}, {"title": ""}, {"steps": ["x"] * 9}, {"steps": [""]}):
        assert admin_api.patch(path.format("phone"), data).status_code == 400
