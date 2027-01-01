import uuid
from datetime import timedelta

from django.conf import settings
from django.core.files.storage import storages
from django.db import models
from django.db.models import Q
from django.utils import timezone


def private_storage():
    return storages["private"]


def random_path(file, filename):
    # The name given by the user never reaches the disk.
    return f"{timezone.now():%Y/%m}/{uuid.uuid4().hex}"


class FileQuerySet(models.QuerySet):
    def unused(self):
        return self.filter(consultation=None, receipt=None, message=None)

    def expired(self):
        limit = timezone.now() - timedelta(hours=settings.UNUSED_FILE_HOURS)
        return self.unused().filter(created_at__lt=limit)


class File(models.Model):
    """An uploaded file. The API is the only way to its content."""

    class Purpose(models.TextChoices):
        DOCUMENT = "document"
        RECEIPT = "receipt"
        CHAT = "chat"

    class Type(models.TextChoices):
        JPEG = "image/jpeg"
        PNG = "image/png"
        PDF = "application/pdf"

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="files"
    )
    purpose = models.CharField(max_length=10, choices=Purpose)
    name = models.CharField(max_length=150)
    content_type = models.CharField(max_length=20, choices=Type)
    size_bytes = models.PositiveIntegerField()
    content = models.FileField(storage=private_storage, upload_to=random_path)
    # Set when the file is attached to a request.
    consultation = models.ForeignKey(
        "consultations.Consultation",
        on_delete=models.PROTECT,
        null=True,
        related_name="files",
    )
    # Set when the file is sent in a conversation.
    message = models.ForeignKey(
        "chat.Message", on_delete=models.PROTECT, null=True, related_name="files"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    objects = FileQuerySet.as_manager()

    class Meta:
        ordering = ["created_at", "id"]
        constraints = [
            models.CheckConstraint(
                condition=Q(consultation=None) | Q(purpose="document"),
                name="file_consultation_document",
            ),
            models.CheckConstraint(
                condition=Q(message=None) | Q(purpose="chat"),
                name="file_message_chat",
            ),
        ]

    def __str__(self):
        return self.name
