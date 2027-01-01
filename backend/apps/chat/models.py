import uuid

from django.conf import settings
from django.db import models
from django.db.models import Count, F, Q
from django.db.models.functions import Coalesce
from django.utils import timezone

from apps.consultations.models import Consultation


class ParticipantRole(models.TextChoices):
    CLIENT = "client"
    CONSULTANT = "consultant"

    @property
    def other(self):
        return self.CONSULTANT if self == self.CLIENT else self.CLIENT


class ConversationQuerySet(models.QuerySet):
    def for_user(self, user):
        """What one user sees in a list, the latest conversation first."""
        is_client = Q(consultation__client=user)
        unread = is_client & Q(
            messages__sender=ParticipantRole.CONSULTANT,
            messages__sequence__gt=F("client_read_sequence"),
        ) | ~is_client & Q(
            messages__sender=ParticipantRole.CLIENT,
            messages__sequence__gt=F("consultant_read_sequence"),
        )
        return (
            self.select_related("consultation__client")
            .annotate(unread_count=Count("messages", filter=unread))
            .order_by(Coalesce("last_message_at", "created_at").desc(), "id")
        )


class Conversation(models.Model):
    """The messages of an online consultation, from the payment on."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    consultation = models.OneToOneField(
        Consultation, on_delete=models.PROTECT, related_name="conversation"
    )
    last_sequence = models.PositiveIntegerField(default=0)
    last_sender = models.CharField(max_length=10, choices=ParticipantRole, blank=True)
    last_message_at = models.DateTimeField(null=True)
    client_read_sequence = models.PositiveIntegerField(default=0)
    consultant_read_sequence = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    objects = ConversationQuerySet.as_manager()

    def __str__(self):
        return str(self.pk)

    @property
    def is_open(self):
        return self.consultation.status == Consultation.Status.ACTIVE

    @property
    def awaiting_reply_from(self):
        if not self.is_open or not self.last_sender:
            return None
        return ParticipantRole(self.last_sender).other


class Message(models.Model):
    """Messages are never changed or deleted."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    conversation = models.ForeignKey(
        Conversation, on_delete=models.PROTECT, related_name="messages"
    )
    sequence = models.PositiveIntegerField()
    # Chosen by the browser, so that sending again makes no second message.
    client_message_id = models.UUIDField()
    sender = models.CharField(max_length=10, choices=ParticipantRole)
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )
    body = models.TextField(max_length=4000, blank=True)
    created_at = models.DateTimeField(default=timezone.now)

    class Meta:
        ordering = ["sequence"]
        constraints = [
            models.UniqueConstraint(
                fields=["conversation", "sequence"], name="message_sequence"
            ),
            models.UniqueConstraint(
                fields=["conversation", "author", "client_message_id"],
                name="message_sent_once",
            ),
        ]

    def __str__(self):
        return f"{self.sender} {self.sequence}"


class Connection(models.Model):
    """An open WebSocket. Tells who is online, whatever process serves them."""

    conversation = models.ForeignKey(
        Conversation, on_delete=models.CASCADE, related_name="connections"
    )
    role = models.CharField(max_length=10, choices=ParticipantRole)
    # Kept up to date while connected. A crash leaves the row behind.
    seen_at = models.DateTimeField(default=timezone.now)

    def __str__(self):
        return self.role
