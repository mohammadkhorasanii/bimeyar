"""The WebSocket of a conversation, as described in docs/architecture.md."""

import asyncio
import json
import logging
import uuid
from contextlib import contextmanager
from importlib import import_module

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncWebsocketConsumer
from django.conf import settings
from django.contrib.auth import get_user
from django.db import DatabaseError
from django.http import Http404, HttpRequest
from rest_framework.exceptions import APIException, ValidationError

from apps.core.exceptions import error_body

from . import services
from .events import encode, group_name
from .serializers import (
    MessageSerializer,
    ReadMessagesSerializer,
    SendMessageSerializer,
    TypingSerializer,
)
from .throttles import ChatThrottle

logger = logging.getLogger(__name__)

# More than the longest message needs.
MAX_EVENT_LENGTH = 32 * 1024

# The events of a browser and the methods that handle them.
_EVENTS = {
    "message.send": "_send_message",
    "message.read": "_read_messages",
    "typing": "_type",
}

NOT_AUTHENTICATED = 4401
NOT_FOUND = 4404
TOO_MANY = 4429


class Closed(Exception):
    def __init__(self, code):
        self.code = code


class ConversationConsumer(AsyncWebsocketConsumer):
    connection = None
    heartbeat = None

    async def connect(self):
        self.conversation_id = self.scope["url_route"]["kwargs"]["conversation_id"]
        self.group = group_name(self.conversation_id)
        # Browsers only see the code of a connection that was accepted.
        await self.accept()
        try:
            self.role = await self._find_role(await self._find_user())
        except Closed as closed:
            await self.close(closed.code)
            return
        # Joined before it is announced, so that neither side misses the other.
        await self.channel_layer.group_add(self.group, self.channel_name)
        self.connection = await database_sync_to_async(services.connect)(
            self.conversation_id, self.role
        )
        await self._send_presence()
        self.heartbeat = asyncio.create_task(self._keep_alive())

    async def disconnect(self, code):
        if self.heartbeat:
            self.heartbeat.cancel()
        await self.channel_layer.group_discard(self.group, self.channel_name)
        if self.connection:
            await database_sync_to_async(services.disconnect)(self.connection)

    async def receive(self, text_data=None, bytes_data=None):
        if self.connection is None:
            return
        client_message_id = None
        try:
            # Checked every time: the session may have ended meanwhile.
            user = await self._find_user()
            await self._refuse_too_many(user)
            event, data = _parse(text_data)
            client_message_id = data.get("client_message_id")
            await getattr(self, _EVENTS[event])(user, data)
        except Closed as closed:
            await self.close(closed.code)
        except APIException as error:
            await self._send_error(error, client_message_id)

    async def broadcast(self, event):
        """Called by the channel layer."""
        if event["skip"] != self.role:
            await self.send(event["text"])

    async def _send_message(self, user, data):
        data = _validated(SendMessageSerializer, data)
        earlier = await self._save_message(user, data)
        if earlier:
            # Everyone else has it, but this browser missed the answer.
            await self._send("message.new", earlier)

    async def _read_messages(self, user, data):
        data = _validated(ReadMessagesSerializer, data)
        await self._mark_read(user, data)

    async def _type(self, user, data):
        data = _validated(TypingSerializer, data)
        await self.channel_layer.group_send(
            self.group,
            {
                "type": "broadcast",
                "text": encode("typing", {"sender": self.role, **data}),
                "skip": self.role,
            },
        )

    async def _keep_alive(self):
        while True:
            await asyncio.sleep(services.HEARTBEAT_SECONDS)
            try:
                # Ends the connection soon after a sign-out or a change of roles.
                await self._find_role(await self._find_user())
                await database_sync_to_async(services.keep_alive)(self.connection)
                # Nobody announced the end of a connection that a crash cut.
                await self._send_presence()
            except Closed as closed:
                await self.close(closed.code)
                return
            except DatabaseError:
                logger.exception("Could not keep a conversation connection alive")

    async def _send_presence(self):
        """Tell this browser whether the other side is there."""
        other = self.role.other
        is_online = await database_sync_to_async(services.is_online)(
            self.conversation_id, other
        )
        await self._send("presence", {"participant": other, "is_online": is_online})

    async def _send(self, event, data):
        await self.send(encode(event, data))

    async def _send_error(self, error, client_message_id):
        code, message = error.get_codes(), str(error.detail)
        if isinstance(error, ValidationError):
            code = "validation_error"
            message = error_body(code)["error"]["message"]
        await self._send(
            "error",
            {
                "code": code,
                "message": message,
                "client_message_id": _uuid_or_none(client_message_id),
            },
        )

    @database_sync_to_async
    def _find_user(self):
        """The user of the session, with every check of an HTTP request."""
        request = HttpRequest()
        session_key = self.scope["cookies"].get(settings.SESSION_COOKIE_NAME)
        engine = import_module(settings.SESSION_ENGINE)
        request.session = engine.SessionStore(session_key)
        user = get_user(request)
        if not user.is_authenticated:
            raise Closed(NOT_AUTHENTICATED)
        return user

    @database_sync_to_async
    def _find_role(self, user):
        with _closes_if_missing():
            conversation = services.get_conversation(user, self.conversation_id)
        return services.role_in(conversation, user)

    @database_sync_to_async
    def _refuse_too_many(self, user):
        if ChatThrottle(user).is_exceeded():
            raise Closed(TOO_MANY)

    @database_sync_to_async
    def _save_message(self, user, data):
        """Returns the message only if it had already been sent."""
        with _closes_if_missing():
            message, is_repeated = services.send_message(
                user, self.conversation_id, **data
            )
        return MessageSerializer(message).data if is_repeated else None

    @database_sync_to_async
    def _mark_read(self, user, data):
        with _closes_if_missing():
            services.read_messages(user, self.conversation_id, **data)


@contextmanager
def _closes_if_missing():
    try:
        yield
    except Http404:
        raise Closed(NOT_FOUND) from None


def _parse(text):
    """The type and the data of an event from the browser."""
    event = None
    if text and len(text) <= MAX_EVENT_LENGTH:
        try:
            event = json.loads(text)
        except (ValueError, RecursionError):
            pass
    if (
        not isinstance(event, dict)
        or not isinstance(event.get("data"), dict)
        # A list cannot be looked up in a dict.
        or str(event.get("type")) not in _EVENTS
    ):
        raise ValidationError
    return event["type"], event["data"]


def _validated(serializer_class, data):
    serializer = serializer_class(data=data)
    serializer.is_valid(raise_exception=True)
    return serializer.validated_data


def _uuid_or_none(value):
    try:
        return str(uuid.UUID(value))
    except (AttributeError, TypeError, ValueError):
        return None
