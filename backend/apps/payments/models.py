import uuid

from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils import timezone

from apps.core import crypto


class PaymentSettings(models.Model):
    """The single row of settings. A migration creates it."""

    bank_transfer_enabled = models.BooleanField(default=False)
    gateway_enabled = models.BooleanField(default=False)
    # {"card_number", "account_holder", "bank_name"}
    bank_transfer = models.JSONField(null=True)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=Q(id=1), name="paymentsettings_single_row"
            ),
            models.CheckConstraint(
                condition=Q(bank_transfer_enabled=False)
                | Q(bank_transfer__isnull=False),
                name="paymentsettings_bank_details",
            ),
        ]

    def __str__(self):
        return "payment settings"


class Payment(models.Model):
    class Method(models.TextChoices):
        GATEWAY = "gateway"
        BANK_TRANSFER = "bank_transfer"

    class Status(models.TextChoices):
        PENDING = "pending"
        UNDER_REVIEW = "under_review"
        REJECTED = "rejected"
        CONFIRMED = "confirmed"
        FAILED = "failed"
        EXPIRED = "expired"
        CANCELLED = "cancelled"

    # The client can still pay, or has sent a receipt.
    OPEN = [Status.PENDING, Status.UNDER_REVIEW, Status.REJECTED]
    AWAITING_RECEIPT = [Status.PENDING, Status.REJECTED]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    consultation = models.ForeignKey(
        "consultations.Consultation", on_delete=models.PROTECT, related_name="payments"
    )
    method = models.CharField(max_length=15, choices=Method)
    status = models.CharField(max_length=15, choices=Status, default=Status.PENDING)
    amount_rial = models.PositiveBigIntegerField()
    # As the client saw it: later changes of the settings do not reach it.
    bank_transfer = models.JSONField(null=True)
    reference = models.CharField(max_length=100, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    confirmed_at = models.DateTimeField(null=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["consultation"],
                condition=Q(status__in=["pending", "under_review", "rejected"]),
                name="payment_one_open",
            ),
            models.UniqueConstraint(
                fields=["reference"],
                condition=Q(method="bank_transfer"),
                name="payment_bank_reference",
            ),
            models.CheckConstraint(
                condition=Q(
                    status="confirmed",
                    reference__isnull=False,
                    confirmed_at__isnull=False,
                )
                | (~Q(status="confirmed") & Q(reference=None, confirmed_at=None)),
                name="payment_confirmation",
            ),
            models.CheckConstraint(
                condition=Q(amount_rial__gt=0), name="payment_amount_positive"
            ),
        ]

    def __str__(self):
        return f"{self.method} {self.status}"

    @property
    def is_current(self):
        return self.status in [*self.OPEN, self.Status.CONFIRMED]

    @property
    def expires_at(self):
        """When the time held for the client, and with it the payment, ends."""
        appointment = self.consultation.appointment
        if self.status in self.AWAITING_RECEIPT and appointment:
            return appointment.hold_expires_at
        return None

    @property
    def refundable_rial(self):
        """What has not been refunded or approved for a refund."""
        refunded = self.refunds.filter(
            status__in=[Refund.Status.APPROVED, Refund.Status.PAID]
        ).aggregate(total=models.Sum("approved_amount_rial"))["total"]
        return self.amount_rial - (refunded or 0)


class Receipt(models.Model):
    """An image that claims a transfer. Only an admin who saw the money confirms."""

    class Status(models.TextChoices):
        PENDING_REVIEW = "pending_review"
        APPROVED = "approved"
        REJECTED = "rejected"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    payment = models.ForeignKey(
        Payment, on_delete=models.PROTECT, related_name="receipts"
    )
    file = models.OneToOneField(
        "files.File", on_delete=models.PROTECT, related_name="receipt"
    )
    status = models.CharField(
        max_length=15, choices=Status, default=Status.PENDING_REVIEW
    )
    rejection_reason = models.CharField(max_length=1000, blank=True)
    submitted_at = models.DateTimeField(default=timezone.now)
    reviewed_at = models.DateTimeField(null=True)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, related_name="+"
    )

    class Meta:
        ordering = ["-submitted_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["payment"],
                condition=Q(status="pending_review"),
                name="receipt_one_pending",
            )
        ]

    def __str__(self):
        return self.status


class Refund(models.Model):
    """Money that an admin returns by hand, outside of this system."""

    class Status(models.TextChoices):
        AWAITING_DESTINATION = "awaiting_destination"
        PENDING_REVIEW = "pending_review"
        APPROVED = "approved"
        REJECTED = "rejected"
        PAID = "paid"

    OPEN = [Status.AWAITING_DESTINATION, Status.PENDING_REVIEW, Status.APPROVED]

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    payment = models.ForeignKey(
        Payment, on_delete=models.PROTECT, related_name="refunds"
    )
    status = models.CharField(max_length=20, choices=Status)
    reason = models.CharField(max_length=1000)
    encrypted_destination = models.TextField(blank=True)
    destination_ending = models.CharField(max_length=4, blank=True)
    approved_amount_rial = models.PositiveBigIntegerField(null=True)
    decision_note = models.CharField(max_length=1000, blank=True)
    tracking_code = models.CharField(max_length=100, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    decided_at = models.DateTimeField(null=True)
    paid_at = models.DateTimeField(null=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["payment"],
                condition=Q(
                    status__in=["awaiting_destination", "pending_review", "approved"]
                ),
                name="refund_one_open",
            ),
            models.CheckConstraint(
                condition=~Q(status__in=["approved", "paid"])
                | Q(approved_amount_rial__gt=0),
                name="refund_approved_amount",
            ),
        ]

    def __str__(self):
        return self.status

    @property
    def destination(self):
        """{"type", "number", "account_holder"}, or None when not known yet."""
        if not self.encrypted_destination:
            return None
        return crypto.decrypt(self.encrypted_destination)

    @destination.setter
    def destination(self, destination):
        self.encrypted_destination = crypto.encrypt(destination)
        self.destination_ending = destination["number"][-4:]
