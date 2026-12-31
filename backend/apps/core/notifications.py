"""Tell people about events, on the site and optionally by email."""

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from .mail import send_mail_in_background
from .models import Notification


@transaction.atomic
def notify(recipients, *, kind, title, body, path, consultation=None, by_email=True):
    """Call it in the transaction of the event.

    ``path`` is the page of the site that shows more.
    """
    recipients = list(recipients)
    Notification.objects.bulk_create(
        Notification(
            recipient=recipient,
            kind=kind,
            title=title,
            body=body,
            consultation_id=consultation.pk if consultation else None,
        )
        for recipient in recipients
    )
    if by_email:
        text = f"{body}\n\n{settings.SITE_URL}{path}"
        for recipient in recipients:
            transaction.on_commit(
                lambda email=recipient.email: send_mail_in_background(
                    title, text, email
                )
            )


def mark_read(notifications):
    notifications.filter(read_at=None).update(read_at=timezone.now())
