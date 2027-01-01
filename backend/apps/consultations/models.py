import uuid

from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils import timezone


class ConsultationMethod(models.Model):
    class ID(models.TextChoices):
        ONLINE = "online"
        PHONE = "phone"
        IN_PERSON = "in_person"

    id = models.CharField(max_length=10, primary_key=True, choices=ID)
    title = models.CharField(max_length=100)
    description = models.CharField(max_length=500)
    steps = models.JSONField()
    is_enabled = models.BooleanField(default=True)
    position = models.PositiveSmallIntegerField()

    class Meta:
        ordering = ["position"]

    def __str__(self):
        return self.title


class Consultation(models.Model):
    class Status(models.TextChoices):
        PENDING_REVIEW = "pending_review"
        UNDER_REVIEW = "under_review"
        REJECTED = "rejected"
        AWAITING_PRICE = "awaiting_price"
        AWAITING_APPOINTMENT = "awaiting_appointment"
        AWAITING_PAYMENT = "awaiting_payment"
        ACTIVE = "active"
        COMPLETED = "completed"
        CANCELLED = "cancelled"

    class ApplicantType(models.TextChoices):
        INDIVIDUAL = "individual"
        COMPANY = "company"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    client = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="consultations",
    )
    method = models.ForeignKey(
        ConsultationMethod, on_delete=models.PROTECT, related_name="+"
    )
    applicant_type = models.CharField(
        max_length=10, choices=ApplicantType, null=True, blank=True
    )
    subject = models.CharField(max_length=200)
    description = models.TextField(max_length=5000)
    status = models.CharField(
        max_length=20, choices=Status, default=Status.PENDING_REVIEW
    )
    amount_rial = models.PositiveBigIntegerField(null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(fields=["client", "-created_at"]),
            models.Index(fields=["status", "-created_at"]),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(method="online", applicant_type=None)
                | (~Q(method="online") & Q(applicant_type__isnull=False)),
                name="consultation_applicant_type",
            ),
            models.CheckConstraint(
                condition=Q(amount_rial=None) | Q(amount_rial__gt=0),
                name="consultation_amount_positive",
            ),
            models.CheckConstraint(
                condition=Q(amount_rial__isnull=False)
                | ~Q(
                    status__in=[
                        "awaiting_appointment",
                        "awaiting_payment",
                        "active",
                        "completed",
                    ]
                ),
                name="consultation_priced",
            ),
        ]

    def __str__(self):
        return self.subject

    @property
    def appointment(self):
        """The one that counts: neither cancelled nor expired."""
        # Not a query of its own, so that lists can prefetch the appointments.
        for appointment in self.appointments.all():
            if appointment.status in ("held", "confirmed", "completed"):
                return appointment
        return None

    @property
    def payment(self):
        """The one that counts: open or confirmed."""
        for payment in self.payments.all():
            if payment.is_current:
                return payment
        return None


class StatusChange(models.Model):
    """Every status a consultation has had, including the first one."""

    consultation = models.ForeignKey(
        Consultation, on_delete=models.CASCADE, related_name="status_history"
    )
    status = models.CharField(max_length=20, choices=Consultation.Status)
    # Shown to the client.
    reason = models.CharField(max_length=1000, blank=True)
    # Null when nobody acted, as when the time to pay ran out.
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, related_name="+"
    )
    changed_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["id"]

    def __str__(self):
        return self.status
