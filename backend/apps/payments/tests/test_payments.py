from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

import pytest
from cryptography.fernet import Fernet, InvalidToken
from django.core import mail
from django.db import IntegrityError, connection, transaction
from django.test import override_settings
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.accounts.tests.helpers import error_code
from apps.consultations.models import Consultation
from apps.core import crypto
from apps.core.exceptions import Conflict
from apps.core.models import AuditLog, Notification
from apps.files.models import File
from apps.payments import services
from apps.payments.models import Payment, PaymentSettings, Receipt, Refund
from apps.payments.numbers import normalize_card, normalize_iban
from apps.scheduling.models import Appointment, ScheduleSettings
from apps.scheduling.tests.helpers import (
    at,
    let_holds_run_out,
    open_hours,
    priced,
    release,
    select,
)

CONSULTATIONS = "/api/v1/consultations/"
ADMIN = "/api/v1/admin/"
PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 100
# Made-up numbers with valid check digits.
CARD = "6037990000000006"
OTHER_CARD = "5022291234567897"
IBAN = "IR700120000000000000000000"
BANK = {"card_number": CARD, "account_holder": "نام آزمایشی", "bank_name": "آزمایشی"}
DESTINATION = {"type": "card", "number": OTHER_CARD, "account_holder": "علی"}


@pytest.fixture(autouse=True)
def bank_transfer(db):
    PaymentSettings.objects.update_or_create(
        id=1, defaults={"bank_transfer_enabled": True, "bank_transfer": BANK}
    )


@pytest.fixture
def online(client_api):
    consultation = priced(client_api.user, "online")
    consultation.status = "awaiting_payment"
    consultation.save()
    return consultation


@pytest.fixture
def held(client_api, db):
    """A phone request with a chosen time."""
    open_hours("phone")
    consultation = priced(client_api.user)
    assert select(client_api, consultation, at(9)).status_code == 201
    return consultation


def pay(client, consultation, method="bank_transfer"):
    return client.post(
        f"{CONSULTATIONS}{consultation.pk}/payments/", {"method": method}
    )


def send_receipt(client, payment, file_id=None):
    file_id = file_id or client.upload(PNG, purpose="receipt").json()["id"]
    return client.post(
        f"/api/v1/payments/{payment['id']}/receipts/", {"file_id": file_id}
    )


def paid_with_receipt(client, consultation):
    """Pay and return the receipt that waits for an admin."""
    payment = pay(client, consultation).json()
    assert send_receipt(client, payment).status_code == 201
    return Receipt.objects.get(payment_id=payment["id"], status="pending_review")


def approve(admin, receipt, reference="123456", verified=True):
    return admin.post(
        f"{ADMIN}receipts/{receipt.pk}/approve/",
        {"bank_reference": reference, "deposit_verified": verified},
    )


def reject(admin, receipt, reason="مبلغ نادرست"):
    return admin.post(f"{ADMIN}receipts/{receipt.pk}/reject/", {"reason": reason})


def confirm(client, admin, consultation, reference="123456"):
    response = approve(admin, paid_with_receipt(client, consultation), reference)
    assert response.status_code == 200
    return Payment.objects.get(id=response.json()["payment"]["id"])


def seen(client, consultation):
    return client.get(f"{CONSULTATIONS}{consultation.pk}/").json()


def cancel(client, consultation, **data):
    return client.post(f"{CONSULTATIONS}{consultation.pk}/cancel/", data)


def staff_cancel(client, consultation):
    return client.post(
        f"{ADMIN}consultations/{consultation.pk}/cancel/", {"reason": "بیماری"}
    )


def complete(client, consultation):
    return client.post(f"{ADMIN}consultations/{consultation.pk}/complete/")


def request_refund(client, payment, **changes):
    return client.post(
        "/api/v1/refunds/",
        {
            "payment_id": str(payment.pk),
            "reason": "انصراف",
            "destination": DESTINATION,
            **changes,
        },
    )


def decide(admin, refund_id, action, **data):
    return admin.post(f"{ADMIN}refunds/{refund_id}/{action}/", data)


def titles(user):
    return set(
        Notification.objects.filter(recipient=user).values_list("title", flat=True)
    )


# Settings


def test_nothing_can_be_paid_before_the_settings(client_api, online):
    PaymentSettings.objects.update(bank_transfer_enabled=False, bank_transfer=None)
    options = client_api.get(f"{CONSULTATIONS}{online.pk}/payment-options/").json()
    assert options == {"amount_rial": 1000, "methods": []}
    assert error_code(pay(client_api, online)) == "payment_method_disabled"


def test_settings(admin_api):
    response = admin_api.put(
        f"{ADMIN}payment-settings/",
        {
            "gateway_enabled": False,
            "bank_transfer_enabled": True,
            # As people type it.
            "bank_transfer": {**BANK, "card_number": "۵۰۲۲-۲۹۱۲ 3456 7897"},
        },
    )
    assert response.status_code == 200
    assert response.json()["bank_transfer"]["card_number"] == OTHER_CARD
    assert admin_api.get(f"{ADMIN}payment-settings/").json() == response.json()
    # The whole number stays out of the log.
    assert OTHER_CARD not in str(AuditLog.objects.get().__dict__)


@pytest.mark.parametrize(
    ("change", "status", "code"),
    [
        ({"gateway_enabled": True}, 409, "gateway_not_configured"),
        ({"bank_transfer_enabled": False}, 409, "no_payment_method_enabled"),
        ({"bank_transfer": None}, 409, "bank_details_missing"),
        (
            {"bank_transfer": {**BANK, "card_number": "6037990000000007"}},
            400,
            "validation_error",
        ),
    ],
)
def test_invalid_settings(admin_api, change, status, code):
    data = {
        "gateway_enabled": False,
        "bank_transfer_enabled": True,
        "bank_transfer": BANK,
        **change,
    }
    response = admin_api.put(f"{ADMIN}payment-settings/", data)
    assert (response.status_code, error_code(response)) == (status, code)


def test_only_admins_manage_money(client_api, consultant_api, online):
    receipt = paid_with_receipt(client_api, online)
    for client in (client_api, consultant_api):
        for path in ("payment-settings", "payments", "receipts", "refunds"):
            assert client.get(f"{ADMIN}{path}/").status_code == 403
        assert approve(client, receipt).status_code == 403
        assert reject(client, receipt).status_code == 403


# Payment and receipts


def test_online_payment(client_api, consultant_api, admin_api, online):
    options = client_api.get(f"{CONSULTATIONS}{online.pk}/payment-options/").json()
    assert options == {"amount_rial": 1000, "methods": ["bank_transfer"]}

    response = pay(client_api, online)
    assert response.status_code == 201
    payment = response.json()
    assert (payment["status"], payment["amount_rial"]) == ("pending", 1000)
    assert payment["bank_transfer"] == BANK
    assert payment["expires_at"] is None
    assert seen(client_api, online)["allowed_actions"] == ["upload_receipt", "cancel"]
    # Starting again gives the same payment.
    assert pay(client_api, online).json()["id"] == payment["id"]

    payment = send_receipt(client_api, payment).json()
    assert payment["status"] == payment_status(client_api, payment) == "under_review"
    consultation = seen(client_api, online)
    assert consultation["status"] == "awaiting_payment"
    assert consultation["allowed_actions"] == []
    assert "رسید پرداخت جدید" in titles(admin_api.user)
    assert "رسید پرداخت جدید" not in titles(consultant_api.user)

    (receipt,) = admin_api.get(
        f"{ADMIN}receipts/", {"status": "pending_review"}
    ).json()["results"]
    assert receipt["client_name"] == client_api.user.full_name
    response = approve(admin_api, Receipt.objects.get())
    assert response.status_code == 200
    assert response.json()["status"] == "approved"
    assert response.json()["payment"]["status"] == "confirmed"

    consultation = seen(client_api, online)
    assert consultation["status"] == "active"
    assert consultation["payment"]["reference"] == "123456"
    assert consultation["allowed_actions"] == ["cancel"]
    assert "پرداخت شما تأیید شد" in titles(client_api.user)
    assert "مشاوره آنلاین فعال شد" in titles(consultant_api.user)
    assert AuditLog.objects.filter(action="payment.confirmed").exists()


def payment_status(client, payment):
    return client.get(f"/api/v1/payments/{payment['id']}/").json()["status"]


def test_the_deposit_has_to_be_verified(client_api, admin_api, online):
    receipt = paid_with_receipt(client_api, online)
    assert approve(admin_api, receipt, verified=False).status_code == 400
    assert approve(admin_api, receipt, reference=" - ").status_code == 400
    assert seen(client_api, online)["status"] == "awaiting_payment"


def test_rejected_receipt(
    client_api, admin_api, online, django_capture_on_commit_callbacks
):
    first = paid_with_receipt(client_api, online)
    assert reject(admin_api, first, reason=" ").status_code == 400
    with django_capture_on_commit_callbacks(execute=True):
        assert reject(admin_api, first).status_code == 200

    consultation = seen(client_api, online)
    assert consultation["status"] == "awaiting_payment"
    assert consultation["payment"]["status"] == "rejected"
    assert consultation["payment"]["receipts"][0]["rejection_reason"] == "مبلغ نادرست"
    assert consultation["allowed_actions"] == ["upload_receipt", "cancel"]
    assert "رسید شما پذیرفته نشد" in titles(client_api.user)
    # The reason is for the site only.
    (message,) = mail.outbox
    assert "مبلغ نادرست" not in message.body

    assert error_code(approve(admin_api, first)) == "invalid_status"
    second = send_receipt(client_api, consultation["payment"])
    assert [receipt["status"] for receipt in second.json()["receipts"]] == [
        "pending_review",
        "rejected",
    ]


def test_bank_reference_is_used_once(client_api, signed_in, admin_api, online):
    confirm(client_api, admin_api, online, reference="AB-12 34")
    other = signed_in("other")
    theirs = priced(other.user, "online")
    Consultation.objects.filter(pk=theirs.pk).update(status="awaiting_payment")
    receipt = paid_with_receipt(other, theirs)

    response = approve(admin_api, receipt, reference="ab۱۲۳۴")
    assert error_code(response) == "duplicate_bank_reference"
    receipt.refresh_from_db()
    assert receipt.status == "pending_review"
    assert seen(other, theirs)["status"] == "awaiting_payment"


def test_receipt_file(client_api, signed_in, consultant_api, admin_api, online):
    payment = pay(client_api, online).json()
    other = signed_in("other")
    foreign = other.upload(PNG, purpose="receipt").json()["id"]
    document = client_api.upload(PNG).json()["id"]
    for file_id in (foreign, document):
        response = send_receipt(client_api, payment, file_id)
        assert error_code(response) == "file_not_usable"

    send_receipt(client_api, payment)
    file = Receipt.objects.get().file
    assert file not in File.objects.unused()
    url = f"/api/v1/files/{file.pk}/download/"
    assert client_api.get(url).status_code == 200
    assert admin_api.get(url).status_code == 200
    assert other.get(url).status_code == 404
    assert consultant_api.get(url).status_code == 404

    reject(admin_api, Receipt.objects.get())
    response = send_receipt(client_api, payment, str(file.pk))
    assert error_code(response) == "file_not_usable"


def test_strangers_see_no_payment(client_api, signed_in, online):
    payment = pay(client_api, online).json()
    other = signed_in("other")
    assert pay(other, online).status_code == 404
    assert other.get(f"/api/v1/payments/{payment['id']}/").status_code == 404
    assert send_receipt(other, payment).status_code == 404
    assert other.get("/api/v1/payments/").json()["count"] == 0
    assert client_api.get("/api/v1/payments/").json()["count"] == 1


def test_payment_needs_the_right_status(client_api, held):
    waiting = priced(client_api.user)
    assert error_code(pay(client_api, waiting)) == "invalid_status"
    response = client_api.get(f"{CONSULTATIONS}{waiting.pk}/payment-options/")
    assert error_code(response) == "invalid_status"
    assert error_code(pay(client_api, held, "gateway")) == "payment_method_disabled"


def test_amount_and_card_stay_as_they_were(client_api, consultant_api, online):
    payment = pay(client_api, online).json()
    response = consultant_api.put(
        f"{ADMIN}consultations/{online.pk}/price/", {"amount_rial": 5}
    )
    assert error_code(response) == "price_locked"
    PaymentSettings.objects.update(bank_transfer={**BANK, "card_number": OTHER_CARD})
    again = client_api.get(f"/api/v1/payments/{payment['id']}/").json()
    assert again == payment


def test_payment_lists_of_admins(client_api, admin_api, online, held):
    confirm(client_api, admin_api, online)
    pay(client_api, held)
    listed = admin_api.get(f"{ADMIN}payments/", {"status": "confirmed"}).json()
    assert [payment["consultation_id"] for payment in listed["results"]] == [
        str(online.pk)
    ]
    listed = admin_api.get(f"{ADMIN}payments/", {"method": "gateway"}).json()
    assert listed["count"] == 0


# The time of an appointment


def test_payment_confirms_the_appointment(client_api, consultant_api, admin_api, held):
    payment = pay(client_api, held).json()
    assert payment["expires_at"] is not None
    send_receipt(client_api, payment)
    # The time waits for the decision, however long it takes.
    assert Appointment.objects.get().hold_expires_at is None
    assert seen(client_api, held)["appointment"]["status"] == "held"
    assert error_code(release(client_api, held)) == "payment_under_review"
    assert error_code(cancel(client_api, held)) == "payment_under_review"
    assert error_code(staff_cancel(consultant_api, held)) == "payment_under_review"
    assert seen(client_api, held)["status"] == "awaiting_payment"

    assert approve(admin_api, Receipt.objects.get()).status_code == 200
    consultation = seen(client_api, held)
    assert consultation["status"] == "active"
    assert consultation["appointment"]["status"] == "confirmed"
    assert "نوبت شما قطعی شد" in titles(client_api.user)
    assert "نوبت قطعی شد" in titles(consultant_api.user)


def test_rejected_receipt_starts_the_time_again(client_api, admin_api, held):
    receipt = paid_with_receipt(client_api, held)
    reject(admin_api, receipt)
    left = Appointment.objects.get().hold_expires_at - timezone.now()
    assert timedelta(minutes=29) < left <= timedelta(minutes=30)


def test_receipt_after_the_hold(client_api, held):
    payment = pay(client_api, held).json()
    file_id = client_api.upload(PNG, purpose="receipt").json()["id"]
    let_holds_run_out()
    assert error_code(send_receipt(client_api, payment, file_id)) == "hold_expired"
    assert error_code(pay(client_api, held)) == "hold_expired"
    consultation = seen(client_api, held)
    assert consultation["status"] == "awaiting_appointment"
    assert consultation["payment"] is None
    assert payment_status(client_api, payment) == "expired"

    # The same receipt serves the payment of another time.
    select(client_api, held, at(10))
    payment = pay(client_api, held).json()
    assert send_receipt(client_api, payment, file_id).status_code == 201


def test_release_cancels_the_payment(client_api, held):
    payment = pay(client_api, held).json()
    assert release(client_api, held).status_code == 204
    assert payment_status(client_api, payment) == "cancelled"
    assert error_code(send_receipt(client_api, payment)) == "invalid_status"


def test_approval_after_the_time(client_api, admin_api, held):
    receipt = paid_with_receipt(client_api, held)
    past = timezone.now() - timedelta(hours=1)
    Appointment.objects.update(starts_at=past, ends_at=past + timedelta(minutes=30))
    assert approve(admin_api, receipt).status_code == 200

    consultation = seen(client_api, held)
    assert consultation["status"] == "awaiting_appointment"
    assert consultation["payment"]["status"] == "confirmed"
    assert consultation["allowed_actions"] == ["select_slot", "cancel"]

    # Another time needs no other payment.
    response = select(client_api, held, at(10))
    assert response.status_code == 201
    assert response.json()["status"] == "confirmed"
    assert seen(client_api, held)["status"] == "active"
    assert Payment.objects.count() == 1


@pytest.mark.parametrize("location", [None, {"title": "دفتر", "address": "نشانی"}])
def test_location_of_a_confirmed_appointment(client_api, admin_api, db, location):
    open_hours("in_person", default_location=location)
    consultation = priced(client_api.user, "in_person")
    select(client_api, consultation, at(9))
    confirm(client_api, admin_api, consultation)
    assert seen(client_api, consultation)["appointment"]["location"] == location
    body = Notification.objects.get(title="نوبت شما قطعی شد").body
    assert ("نشانی بعداً" in body) == (location is None)


# Cancelling and completing


def test_cancel_before_payment(client_api, online):
    payment = pay(client_api, online).json()
    assert cancel(client_api, online).status_code == 200
    assert payment_status(client_api, payment) == "cancelled"
    assert Refund.objects.count() == 0


def test_client_cancels_in_time(client_api, admin_api, held):
    confirm(client_api, admin_api, held)
    assert cancel(client_api, held).status_code == 200
    assert Appointment.objects.get().status == "cancelled"
    consultation = seen(client_api, held)
    # A refund has to be asked for.
    assert Refund.objects.count() == 0
    assert consultation["allowed_actions"] == ["request_refund"]


def test_client_cancels_too_late(client_api, admin_api, held):
    confirm(client_api, admin_api, held)
    ScheduleSettings.objects.update(cancellation_notice_minutes=60 * 24 * 7)
    assert seen(client_api, held)["allowed_actions"] == []
    assert error_code(cancel(client_api, held)) == "cancellation_deadline_passed"


def test_staff_cancellation_starts_a_refund(
    client_api, consultant_api, admin_api, held
):
    confirm(client_api, admin_api, held)
    assert staff_cancel(consultant_api, held).status_code == 200
    (refund,) = client_api.get("/api/v1/refunds/").json()["results"]
    assert refund["status"] == "awaiting_destination"
    assert refund["destination_masked"] is None
    assert seen(client_api, held)["allowed_actions"] == []

    url = f"/api/v1/refunds/{refund['id']}/destination/"
    response = client_api.put(url, DESTINATION)
    assert response.json()["status"] == "pending_review"
    assert response.json()["destination_masked"] == "**** 7897"
    assert error_code(client_api.put(url, DESTINATION)) == "invalid_status"


def test_complete(client_api, consultant_api, admin_api, held, online):
    assert error_code(complete(consultant_api, online)) == "invalid_status"
    confirm(client_api, admin_api, online)
    assert complete(admin_api, online).status_code == 403
    assert complete(consultant_api, online).json()["status"] == "completed"

    confirm(client_api, admin_api, held, reference="2")
    assert error_code(complete(consultant_api, held)) == "appointment_not_finished"
    assert seen(client_api, held)["status"] == "active"
    past = timezone.now() - timedelta(hours=1)
    Appointment.objects.update(starts_at=past, ends_at=past + timedelta(minutes=30))
    assert complete(consultant_api, held).json()["status"] == "completed"
    assert Appointment.objects.get().status == "completed"


# Refunds


@pytest.fixture
def cancelled(client_api, admin_api, online):
    """A confirmed payment of 1000 rial whose request was cancelled."""
    payment = confirm(client_api, admin_api, online)
    cancel(client_api, online)
    return payment


def test_refund(client_api, admin_api, cancelled, django_capture_on_commit_callbacks):
    # Emails leave after the commit.
    with django_capture_on_commit_callbacks(execute=True):
        response = request_refund(client_api, cancelled)
    assert response.status_code == 201
    refund = response.json()
    assert refund["destination_masked"] == "**** 7897"
    assert error_code(request_refund(client_api, cancelled)) == "refund_in_progress"
    assert "درخواست بازپرداخت" in titles(admin_api.user)
    assert f"/admin/refunds/{refund['id']}" in mail.outbox[-1].body

    (listed,) = admin_api.get(f"{ADMIN}refunds/").json()["results"]
    assert listed["destination"] is None
    assert not AuditLog.objects.filter(action="refund.destination_viewed").exists()
    shown = admin_api.get(f"{ADMIN}refunds/{refund['id']}/").json()
    assert shown["destination"] == DESTINATION
    assert shown["refundable_amount_rial"] == 1000
    assert AuditLog.objects.filter(action="refund.destination_viewed").exists()

    assert error_code(decide(admin_api, refund["id"], "mark-paid", tracking_code="1"))
    response = decide(admin_api, refund["id"], "approve", amount_rial=1001)
    assert error_code(response) == "amount_exceeds_refundable"
    response = decide(admin_api, refund["id"], "approve", amount_rial=400)
    assert response.json()["refundable_amount_rial"] == 600
    response = decide(admin_api, refund["id"], "mark-paid", tracking_code="T-9")
    assert response.json()["status"] == "paid"

    mine = client_api.get(f"/api/v1/refunds/{refund['id']}/").json()
    assert (mine["status"], mine["tracking_code"]) == ("paid", "T-9")
    assert mine["approved_amount_rial"] == 400
    assert {"بازپرداخت تأیید شد", "وجه بازگردانده شد"} <= titles(client_api.user)
    cancelled.refresh_from_db()
    assert cancelled.status == "confirmed"

    # The rest can be asked for, but no more than that.
    rest = request_refund(client_api, cancelled).json()["id"]
    response = decide(admin_api, rest, "approve", amount_rial=601)
    assert error_code(response) == "amount_exceeds_refundable"
    decide(admin_api, rest, "approve", amount_rial=600)
    decide(admin_api, rest, "mark-paid", tracking_code="2")
    assert error_code(request_refund(client_api, cancelled)) == "payment_not_refundable"


def test_rejected_refund(client_api, admin_api, cancelled):
    refund = request_refund(client_api, cancelled).json()["id"]
    assert decide(admin_api, refund, "reject").status_code == 400
    assert decide(admin_api, refund, "reject", reason="مهلت").status_code == 200
    mine = client_api.get(f"/api/v1/refunds/{refund}/").json()
    assert (mine["status"], mine["decision_note"]) == ("rejected", "مهلت")
    assert request_refund(client_api, cancelled).status_code == 201


def test_what_cannot_be_refunded(client_api, signed_in, admin_api, online):
    payment = confirm(client_api, admin_api, online)
    # Still active.
    assert error_code(request_refund(client_api, payment)) == "payment_not_refundable"
    cancel(client_api, online)
    other = signed_in("other")
    assert error_code(request_refund(other, payment)) == "payment_not_refundable"
    refund = request_refund(client_api, payment).json()["id"]
    assert other.get(f"/api/v1/refunds/{refund}/").status_code == 404
    url = f"/api/v1/refunds/{refund}/destination/"
    assert other.put(url, DESTINATION).status_code == 404


@pytest.mark.parametrize(
    "change", [{"number": "6037990000000007"}, {"type": "iban"}, {"account_holder": ""}]
)
def test_invalid_destination(client_api, cancelled, change):
    destination = {**DESTINATION, **change}
    response = request_refund(client_api, cancelled, destination=destination)
    assert response.status_code == 400
    assert Refund.objects.count() == 0


def test_destination_is_encrypted(client_api, cancelled):
    request_refund(client_api, cancelled)
    with connection.cursor() as cursor:
        cursor.execute("SELECT r::text FROM payments_refund r")
        (row,) = cursor.fetchone()
    assert OTHER_CARD not in row and "علی" not in row


# The parts


def test_keys_can_be_changed():
    old, new = Fernet.generate_key().decode(), Fernet.generate_key().decode()
    with override_settings(DATA_ENCRYPTION_KEYS=[old]):
        token = crypto.encrypt({"a": "ب"})
    with override_settings(DATA_ENCRYPTION_KEYS=[new, old]):
        assert crypto.decrypt(token) == {"a": "ب"}
    with override_settings(DATA_ENCRYPTION_KEYS=[new]), pytest.raises(InvalidToken):
        crypto.decrypt(token)


def test_numbers():
    assert normalize_card("۶۰۳۷-۹۹۰۰-۰۰۰۰-۰۰۰۶") == CARD
    assert normalize_iban("ir70 0120 0000 0000 0000 0000 00") == IBAN
    for wrong in ("", "6037990000000060", CARD[:-1], CARD + "0"):
        with pytest.raises(ValidationError):
            normalize_card(wrong)
    for wrong in ("", IBAN[2:], IBAN[:-1] + "1", "GB" + IBAN[2:]):
        with pytest.raises(ValidationError):
            normalize_iban(wrong)


def test_database_allows_one_open_payment(client_api, online):
    pay(client_api, online)
    with pytest.raises(IntegrityError), transaction.atomic():
        Payment.objects.create(consultation=online, method="gateway", amount_rial=1)


def test_parallel_requests(seeded, bank_transfer, client_api, admin_api):
    def together(action):
        def run(_):
            try:
                return action()
            except Conflict as error:
                return error.get_codes()
            finally:
                connection.close()

        with ThreadPoolExecutor(4) as executor:
            return list(executor.map(run, range(4)))

    consultation = priced(client_api.user, "online")
    Consultation.objects.filter(pk=consultation.pk).update(status="awaiting_payment")
    payments = together(
        lambda: services.create_payment(consultation, method="bank_transfer").pk
    )
    assert len(set(payments)) == Payment.objects.count() == 1

    send_receipt(client_api, {"id": payments[0]})
    receipt = Receipt.objects.get()
    results = together(
        lambda: (
            services.approve_receipt(receipt, actor=admin_api.user, bank_reference="1")
            and "approved"
        )
    )
    assert results.count("approved") == 1
    assert consultation.status_history.filter(status="active").count() == 1
