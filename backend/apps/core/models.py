import uuid

from django.conf import settings
from django.db import models
from django.db.models import Q


class AuditLog(models.Model):
    """What a consultant or an admin did. Rows are only ever added."""

    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )
    action = models.CharField(max_length=50, db_index=True)
    target_type = models.CharField(max_length=30)
    target_id = models.CharField(max_length=40)
    details = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]

    def __str__(self):
        return f"{self.action} {self.target_type} {self.target_id}"


class Notification(models.Model):
    """A message to one person, shown on the site."""

    class Kind(models.TextChoices):
        CONSULTATION = "consultation"
        APPOINTMENT = "appointment"
        PAYMENT = "payment"
        REFUND = "refund"
        MESSAGE = "message"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications"
    )
    kind = models.CharField(max_length=20, choices=Kind)
    title = models.CharField(max_length=100)
    body = models.CharField(max_length=500)
    # Not a foreign key: every other app builds on this one.
    consultation_id = models.UUIDField(null=True)
    read_at = models.DateTimeField(null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [
            models.Index(fields=["recipient", "-created_at"]),
            models.Index(
                fields=["recipient"],
                condition=Q(read_at=None),
                name="notification_unread",
            ),
        ]

    def __str__(self):
        return self.title

    @property
    def is_read(self):
        return self.read_at is not None
