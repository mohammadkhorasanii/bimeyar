"""Sending events to the open connections of a conversation."""

import json

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.db import transaction
from rest_framework.utils.encoders import JSONEncoder


def encode(event, data):
    return json.dumps(
        {"type": event, "data": data}, cls=JSONEncoder, ensure_ascii=False
    )


def group_name(conversation_id):
    return f"conversation.{conversation_id}"


def broadcast(conversation_id, event, data, *, skip=None):
    """Send after the commit. ``skip`` is the role that needs no event."""
    text = encode(event, data)
    transaction.on_commit(
        lambda: async_to_sync(get_channel_layer().group_send)(
            group_name(conversation_id),
            {"type": "broadcast", "text": text, "skip": skip},
        ),
        # The change is saved. Without Redis, pages see it after a reload.
        robust=True,
    )
