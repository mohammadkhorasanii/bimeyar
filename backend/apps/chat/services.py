"""Conversations between a client and the consultants."""

from datetime import timedelta

from django.db import transaction
from django.http import Http404
from django.utils import timezone

from apps.accounts.models import Role, User
from apps.consultations import transitions
from apps.consultations.models import Consultation
from apps.core.models import Notification
from apps.core.notifications import mark_read, notify
from apps.files.models import File
from apps.files.services import lock_unused

from .events import broadcast
from .models import Connection, Conversation, Message, ParticipantRole
from .serializers import MessageSerializer

# How often an open connection reports that it is still there.
HEARTBEAT_SECONDS = 30


def conversations_of(user):
    conversations = Conversation.objects.for_user(user)
    if Role.CONSULTANT in user.roles:
        return conversations
    return conversations.filter(consultation__client=user)


def get_conversation(user, conversation_id):
    conversation = conversations_of(user).filter(pk=conversation_id).first()
    if conversation is None:
        raise Http404
    return conversation


def role_in(conversation, user):
    if conversation.consultation.client_id == user.pk:
        return ParticipantRole.CLIENT
    return ParticipantRole.CONSULTANT


# The next two need a locked consultation.


def open_conversation(consultation):
    return Conversation.objects.create(consultation=consultation)


def announce_end(consultation):
    """Tell the open pages that the consultation no longer takes messages."""
    conversation = Conversation.objects.filter(consultation=consultation).first()
    if conversation:
        broadcast(
            conversation.pk, "conversation.closed", {"reason": consultation.status}
        )


@transaction.atomic
def send_message(user, conversation_id, *, client_message_id, body="", file_ids=()):
    """Save a message and send it to both sides.

    Returns it, with whether it had already been sent.
    """
    consultation = transitions.lock(
        get_conversation(user, conversation_id).consultation
    )
    # Read under the lock, which makes the senders wait for each other.
    conversation = Conversation.objects.get(pk=conversation_id)
    conversation.consultation = consultation
    sent = conversation.messages.filter(
        author=user, client_message_id=client_message_id
    ).first()
    if sent:
        return sent, True
    if consultation.status != Consultation.Status.ACTIVE:
        raise transitions.invalid_status()

    files = lock_unused(file_ids, owner=user, purpose=File.Purpose.CHAT)
    role = role_in(conversation, user)
    message = Message.objects.create(
        conversation=conversation,
        sequence=conversation.last_sequence + 1,
        client_message_id=client_message_id,
        sender=role,
        author=user,
        body=body,
    )
    for file in files:
        file.message = message
    File.objects.bulk_update(files, ["message"])

    conversation.last_sequence = message.sequence
    conversation.last_sender = role
    conversation.last_message_at = message.created_at
    # Not the read numbers, which change without the lock.
    conversation.save(update_fields=["last_sequence", "last_sender", "last_message_at"])
    broadcast(conversation.pk, "message.new", MessageSerializer(message).data)
    _notify_absent(conversation, role.other)
    return message, False


def _notify_absent(conversation, role):
    """Once until they read: a talk must not fill the list of notifications."""
    if is_online(conversation.pk, role):
        return
    consultation = conversation.consultation
    if role == ParticipantRole.CLIENT:
        people, area = User.objects.filter(pk=consultation.client_id), "/account"
    else:
        people = User.objects.filter(groups__name=Role.CONSULTANT, is_active=True)
        area = "/admin"
    told = _message_notifications(consultation.pk).filter(read_at=None)
    notify(
        people.exclude(pk__in=told.values("recipient")),
        kind=Notification.Kind.MESSAGE,
        title="پیام جدید در گفت‌وگو",
        body=f"یک پیام تازه دارید: «{consultation.subject}»",
        path=f"{area}/requests/{consultation.pk}",
        consultation=consultation,
        by_email=False,
    )


def _message_notifications(consultation_id):
    return Notification.objects.filter(
        kind=Notification.Kind.MESSAGE, consultation_id=consultation_id
    )


@transaction.atomic
def read_messages(user, conversation_id, *, up_to_sequence):
    conversation = get_conversation(user, conversation_id)
    role = role_in(conversation, user)
    mark_read(
        _message_notifications(conversation.consultation_id).filter(recipient=user)
    )
    field = f"{role}_read_sequence"
    up_to_sequence = min(up_to_sequence, conversation.last_sequence)
    # Two pages of the same person may report in any order.
    changed = Conversation.objects.filter(
        pk=conversation.pk, **{f"{field}__lt": up_to_sequence}
    ).update(**{field: up_to_sequence})
    if changed:
        broadcast(
            conversation.pk,
            "message.read",
            {"reader": role, "up_to_sequence": up_to_sequence},
            skip=role,
        )


# Who is online


def is_online(conversation_id, role):
    # Two missed reports mean that the connection is gone.
    limit = timezone.now() - timedelta(seconds=HEARTBEAT_SECONDS * 2.5)
    return Connection.objects.filter(
        conversation=conversation_id, role=role, seen_at__gt=limit
    ).exists()


@transaction.atomic
def connect(conversation_id, role):
    # What crashes left behind.
    day_ago = timezone.now() - timedelta(days=1)
    Connection.objects.filter(seen_at__lt=day_ago).delete()
    connection = Connection.objects.create(conversation_id=conversation_id, role=role)
    _announce_presence(conversation_id, role, is_online=True)
    return connection


def keep_alive(connection):
    connection.seen_at = timezone.now()
    # Nothing to update when the conversation is gone.
    Connection.objects.filter(pk=connection.pk).update(seen_at=connection.seen_at)


@transaction.atomic
def disconnect(connection):
    connection.delete()
    conversation_id, role = connection.conversation_id, connection.role
    # Another page of the same side may still be open.
    if not is_online(conversation_id, role):
        _announce_presence(conversation_id, role, is_online=False)


def _announce_presence(conversation_id, role, *, is_online):
    broadcast(
        conversation_id,
        "presence",
        {"participant": role, "is_online": is_online},
        skip=role,
    )
