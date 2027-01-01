import json
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from importlib import import_module

import pytest
from asgiref.sync import async_to_sync, sync_to_async
from channels.testing import WebsocketCommunicator
from django.apps import apps
from django.db import connection
from django.utils import timezone
from jsonschema import Draft202012Validator

from apps.chat import consumers, services
from apps.chat.models import Connection, Conversation, Message
from apps.chat.throttles import ChatThrottle
from apps.consultations.models import Consultation
from apps.core.models import Notification
from apps.files.models import File
from apps.payments.services import _activate
from apps.scheduling.tests.helpers import priced
from config.asgi import application
from conftest import Contract

API = "/api/v1/conversations/"
PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 100
CONTRACT = Contract()


@pytest.fixture
def conversation(client_api):
    consultation = priced(client_api.user, "online")
    consultation.status = "active"
    consultation.save()
    return services.open_conversation(consultation)


class Page:
    """A browser page with an open WebSocket."""

    def __init__(self, client, conversation_id, origin="http://localhost:3000"):
        session = client.cookies.get("sessionid")
        cookie = f"sessionid={session.value}" if session else ""
        self.socket = WebsocketCommunicator(
            application,
            f"/ws/conversations/{conversation_id}/",
            headers=[(b"origin", origin.encode()), (b"cookie", cookie.encode())],
        )

    async def open(self):
        accepted, _ = await self.socket.connect()
        assert accepted
        return await self.receive("presence")

    async def send(self, event, **data):
        await self.socket.send_to(text_data=json.dumps({"type": event, "data": data}))

    async def receive(self, event):
        """The next event, which must be of this type."""
        received = json.loads(await self.socket.receive_from())
        check_contract(received)
        assert received["type"] == event, received
        return received["data"]

    async def closed_with(self):
        output = await self.socket.receive_output()
        assert output["type"] == "websocket.close"
        return output["code"]

    async def is_quiet(self):
        return await self.socket.receive_nothing()

    async def close(self):
        await self.socket.disconnect()


def check_contract(event):
    options = CONTRACT.document["components"]["schemas"]["ChatServerEvent"]["oneOf"]
    (schema,) = [
        option
        for option in options
        if option["properties"]["type"]["const"] == event["type"]
    ]
    Draft202012Validator(
        {**schema, "components": CONTRACT.document["components"]}
    ).validate(event)
    CONTRACT.check_documented(schema, event)


def message(body="سلام", **data):
    return {"client_message_id": str(uuid.uuid4()), "body": body, **data}


def save(user, conversation, body="سلام", **data):
    return services.send_message(
        user, conversation.pk, client_message_id=uuid.uuid4(), body=body, **data
    )[0]


def run(scenario):
    async_to_sync(scenario)()


in_thread = sync_to_async


# The life of a conversation


def test_payment_opens_the_conversation(client_api, conversation):
    consultation = priced(client_api.user, "online")
    path = f"/api/v1/consultations/{consultation.pk}/"
    assert client_api.get(path).json()["conversation_id"] is None
    _activate(consultation, None)
    found = client_api.get(path).json()["conversation_id"]
    assert found == str(Conversation.objects.get(consultation=consultation).pk)


def test_migration_opens_conversations_of_earlier_requests(client_api, conversation):
    migration = import_module("apps.chat.migrations.0002_open_conversations")
    consultation = priced(client_api.user, "online")
    Consultation.objects.filter(pk=consultation.pk).update(status="active")
    migration.open_conversations(apps, None)
    assert Conversation.objects.filter(consultation=consultation).count() == 1
    assert Conversation.objects.count() == 2


@pytest.mark.parametrize(
    ("action", "reason"), [("complete", "completed"), ("cancel", "cancelled")]
)
def test_end_reaches_open_pages(
    seeded, client_api, consultant_api, conversation, action, reason
):
    path = f"/api/v1/admin/consultations/{conversation.consultation_id}/{action}/"

    async def scenario():
        page = Page(client_api, conversation.pk)
        await page.open()
        data = {"reason": "بیماری"} if action == "cancel" else {}
        response = await in_thread(consultant_api.post)(path, data)
        assert response.status_code == 200
        assert await page.receive("conversation.closed") == {"reason": reason}
        sent = message()
        await page.send("message.send", **sent)
        error = await page.receive("error")
        assert error["code"] == "invalid_status"
        assert error["client_message_id"] == sent["client_message_id"]
        await page.close()
        # It can still be opened.
        await page.__class__(client_api, conversation.pk).open()

    run(scenario)
    found = client_api.get(f"{API}{conversation.pk}/").json()
    assert (found["is_open"], found["awaiting_reply_from"]) == (False, None)
    assert not Message.objects.exists()


# REST


def test_list(client_api, consultant_api, admin_api, signed_in, conversation):
    save(client_api.user, conversation, "یک")
    save(client_api.user, conversation, "دو")
    mine = client_api.get(API).json()["results"][0]
    assert mine["id"] == str(conversation.pk)
    assert (mine["unread_count"], mine["awaiting_reply_from"]) == (0, "consultant")
    theirs = consultant_api.get(API).json()["results"][0]
    assert (theirs["unread_count"], theirs["client_name"]) == (2, "client")

    assert client_api.get(f"{API}?is_open=true").json()["count"] == 1
    assert client_api.get(f"{API}?is_open=false").json()["count"] == 0
    assert client_api.get(f"{API}?is_open=x").status_code == 400
    # An admin manages money, not talks.
    for other in (signed_in("stranger"), admin_api):
        assert other.get(API).json()["count"] == 0
        assert other.get(f"{API}{conversation.pk}/").status_code == 404
        assert other.get(f"{API}{conversation.pk}/messages/").status_code == 404


def test_list_starts_with_the_latest(client_api, conversation):
    other = priced(client_api.user, "online")
    Consultation.objects.filter(pk=other.pk).update(status="active")
    newer = services.open_conversation(Consultation.objects.get(pk=other.pk))

    def ids():
        return [item["id"] for item in client_api.get(API).json()["results"]]

    assert ids() == [str(newer.pk), str(conversation.pk)]
    save(client_api.user, conversation)
    assert ids() == [str(conversation.pk), str(newer.pk)]


def test_signing_in_is_required(api, db):
    for path in (API, f"{API}{uuid.uuid4()}/", f"{API}{uuid.uuid4()}/messages/"):
        assert api.get(path).status_code == 401


def test_history(client_api, conversation):
    for number in range(1, 6):
        save(client_api.user, conversation, str(number))

    def page(query):
        body = client_api.get(f"{API}{conversation.pk}/messages/?{query}").json()
        return [item["sequence"] for item in body["results"]], body["has_more"]

    assert page("") == ([1, 2, 3, 4, 5], False)
    assert page("limit=2") == ([4, 5], True)
    assert page("limit=2&before=4") == ([2, 3], True)
    assert page("limit=2&before=3") == ([1, 2], False)
    assert page("limit=2&after=0") == ([1, 2], True)
    assert page("after=3") == ([4, 5], False)
    assert page("after=9") == ([], False)
    for query in ("after=1&before=3", "before=0", "after=-1", "limit=101"):
        path = f"{API}{conversation.pk}/messages/?{query}"
        assert client_api.get(path).status_code == 400


# WebSocket


def test_talk(seeded, client_api, consultant_api, conversation):
    async def scenario():
        client = Page(client_api, conversation.pk)
        presence = await client.open()
        assert presence == {"participant": "consultant", "is_online": False}
        consultant = Page(consultant_api, conversation.pk)
        presence = await consultant.open()
        assert presence == {"participant": "client", "is_online": True}
        presence = await client.receive("presence")
        assert presence == {"participant": "consultant", "is_online": True}

        await client.send("typing", is_typing=True)
        typing = await consultant.receive("typing")
        assert typing == {"sender": "client", "is_typing": True}

        sent = message("  سلام\nخوبید؟ ")
        await client.send("message.send", **sent)
        received = await consultant.receive("message.new")
        assert await client.receive("message.new") == received
        assert received["client_message_id"] == sent["client_message_id"]
        assert received["body"] == "سلام\nخوبید؟"
        assert (received["sequence"], received["sender"]) == (1, "client")

        # More than there is.
        await consultant.send("message.read", up_to_sequence=50)
        read = await client.receive("message.read")
        assert read == {"reader": "consultant", "up_to_sequence": 1}
        await consultant.send("message.read", up_to_sequence=1)
        assert await client.is_quiet()
        assert await consultant.is_quiet()

        await consultant.close()
        presence = await client.receive("presence")
        assert presence == {"participant": "consultant", "is_online": False}
        await client.close()

    run(scenario)
    # Both were there.
    assert not Notification.objects.filter(kind="message").exists()
    assert not Connection.objects.exists()


def test_two_pages_of_one_person(seeded, client_api, consultant_api, conversation):
    async def scenario():
        consultant = Page(consultant_api, conversation.pk)
        await consultant.open()
        first, second = (Page(client_api, conversation.pk) for _ in range(2))
        await first.open()
        await second.open()
        for _ in range(2):
            assert (await consultant.receive("presence"))["is_online"]
        await first.send("message.send", **message())
        for page in (first, second, consultant):
            await page.receive("message.new")
        await first.close()
        # The other page is still open.
        assert await consultant.is_quiet()
        await second.close()
        assert not (await consultant.receive("presence"))["is_online"]
        await consultant.close()

    run(scenario)


def test_sending_again_makes_no_second_message(seeded, client_api, conversation):
    async def scenario():
        page = Page(client_api, conversation.pk)
        await page.open()
        sent = message()
        await page.send("message.send", **sent)
        first = await page.receive("message.new")
        await page.send("message.send", **sent)
        assert await page.receive("message.new") == first
        await page.close()

    run(scenario)
    assert Message.objects.count() == 1


def test_files(seeded, client_api, consultant_api, admin_api, signed_in, conversation):
    file_id = client_api.upload(PNG, purpose="chat").json()["id"]
    wrong = client_api.upload(PNG, purpose="document").json()["id"]
    strangers = consultant_api.upload(PNG, purpose="chat").json()["id"]
    path = f"/api/v1/files/{file_id}/download/"
    assert consultant_api.get(path).status_code == 404

    async def scenario():
        page = Page(client_api, conversation.pk)
        await page.open()
        for unusable in (wrong, strangers, str(uuid.uuid4())):
            await page.send("message.send", **message(file_ids=[file_id, unusable]))
            assert (await page.receive("error"))["code"] == "file_not_usable"
        await page.send("message.send", **message("", file_ids=[file_id]))
        received = await page.receive("message.new")
        assert [file["id"] for file in received["files"]] == [file_id]
        await page.send("message.send", **message(file_ids=[file_id]))
        assert (await page.receive("error"))["code"] == "file_not_usable"
        await page.close()

    run(scenario)
    assert Message.objects.count() == 1
    assert not File.objects.unused().filter(pk=file_id).exists()
    assert client_api.get(path).status_code == 200
    assert consultant_api.get(path).status_code == 200
    assert admin_api.get(path).status_code == 404
    assert signed_in("stranger").get(path).status_code == 404


def test_client_downloads_a_file_of_the_consultant(
    client_api, consultant_api, conversation
):
    file_id = consultant_api.upload(PNG, purpose="chat").json()["id"]
    save(consultant_api.user, conversation, "", file_ids=[uuid.UUID(file_id)])
    assert client_api.get(f"/api/v1/files/{file_id}/download/").status_code == 200


@pytest.mark.parametrize(
    "text",
    [
        "x",
        "[]",
        "{}",
        '{"type": "message.send"}',
        '{"type": "message.send", "data": []}',
        '{"type": ["typing"], "data": {}}',
        '{"type": "broadcast", "data": {}}',
        '{"type": "message.send", "data": {"body": "سلام"}}',
        '{"type": "message.read", "data": {"up_to_sequence": 0}}',
        '{"type": "typing", "data": {}}',
        json.dumps({"type": "message.send", "data": message("  ")}),
        json.dumps({"type": "message.send", "data": message("a" * 4001)}),
        json.dumps({"type": "message.send", "data": message("a\x00")}),
        json.dumps({"type": "message.send", "data": message("\ud800")}),
        json.dumps({"type": "message.send", "data": message(file_ids=["x"])}),
        json.dumps({"type": "typing", "data": {"is_typing": True, "x": "a" * 40000}}),
        "[" * 30000,
    ],
)
def test_invalid_events(seeded, client_api, conversation, text):
    async def scenario():
        page = Page(client_api, conversation.pk)
        await page.open()
        await page.socket.send_to(text_data=text)
        assert (await page.receive("error"))["code"] == "validation_error"
        # The connection survives.
        await page.send("message.send", **message())
        await page.receive("message.new")
        await page.close()

    run(scenario)


def test_who_may_connect(seeded, client_api, signed_in, admin_api, api, conversation):
    async def code(client, conversation_id=conversation.pk):
        page = Page(client, conversation_id)
        await page.socket.connect()
        return await page.closed_with()

    stranger = signed_in("stranger")

    async def scenario():
        assert await code(api) == 4401
        assert await code(stranger) == 4404
        assert await code(admin_api) == 4404
        assert await code(client_api, uuid.uuid4()) == 4404

    run(scenario)
    assert not Connection.objects.exists()


@pytest.mark.parametrize(
    "origin",
    [
        "https://evil.example",
        "null",
        "",
        "http://localhost:4000",
        "https://localhost:3000",
    ],
)
def test_other_sites_cannot_connect(seeded, client_api, conversation, origin):
    async def scenario():
        page = Page(client_api, conversation.pk, origin=origin)
        accepted, _ = await page.socket.connect()
        assert not accepted

    run(scenario)


def test_signing_out_ends_the_connection(seeded, client_api, conversation):
    async def scenario():
        page = Page(client_api, conversation.pk)
        await page.open()
        await in_thread(client_api.post)("/api/v1/auth/logout/")
        await page.send("message.send", **message())
        assert await page.closed_with() == 4401

    run(scenario)
    assert not Message.objects.exists()


def test_silent_connection_ends_after_sign_out(
    seeded, client_api, conversation, monkeypatch
):
    monkeypatch.setattr(services, "HEARTBEAT_SECONDS", 0.05)

    async def scenario():
        page = Page(client_api, conversation.pk)
        await page.open()
        await in_thread(client_api.post)("/api/v1/auth/logout/")
        output = {"type": "websocket.send"}
        while output["type"] == "websocket.send":
            output = await page.socket.receive_output()
        assert output["code"] == 4401

    run(scenario)


def test_presence_recovers_from_a_crash(seeded, client_api, conversation, monkeypatch):
    services.connect(conversation.pk, "consultant")
    monkeypatch.setattr(services, "HEARTBEAT_SECONDS", 0.05)

    async def scenario():
        page = Page(client_api, conversation.pk)
        assert (await page.open())["is_online"]
        # The server of the consultant is gone and says nothing.
        while (await page.receive("presence"))["is_online"]:
            pass
        await page.close()

    run(scenario)


def test_lost_role_ends_the_connection(
    seeded, consultant_api, admin_api, client_api, conversation
):
    async def scenario():
        page = Page(consultant_api, conversation.pk)
        await page.open()
        await in_thread(consultant_api.user.groups.clear)()
        await page.send("message.send", **message())
        assert await page.closed_with() == 4404

    run(scenario)


def test_too_many_events(seeded, client_api, conversation, monkeypatch):
    monkeypatch.setattr(ChatThrottle, "rate", "2/min", raising=False)

    async def scenario():
        page = Page(client_api, conversation.pk)
        await page.open()
        for _ in range(2):
            await page.send("message.send", **message())
            await page.receive("message.new")
        await page.send("message.send", **message())
        assert await page.closed_with() == consumers.TOO_MANY

    run(scenario)
    assert Message.objects.count() == 2


# Notifications


def test_absent_side_is_told_once_until_it_reads(
    client_api, consultant_api, conversation
):
    told = Notification.objects.filter(kind="message")
    save(client_api.user, conversation, "متن محرمانه")
    save(client_api.user, conversation)
    notification = told.get()
    assert notification.recipient == consultant_api.user
    assert notification.consultation_id == conversation.consultation_id
    # The talk itself stays in the conversation.
    assert "محرمانه" not in notification.body

    services.read_messages(consultant_api.user, conversation.pk, up_to_sequence=2)
    assert told.get().is_read
    save(client_api.user, conversation)
    assert told.filter(read_at=None).count() == 1

    save(consultant_api.user, conversation)
    assert told.filter(recipient=client_api.user).count() == 1


def test_lost_connection_does_not_count(client_api, consultant_api, conversation):
    connection = services.connect(conversation.pk, "consultant")
    save(client_api.user, conversation)
    assert not Notification.objects.exists()
    Connection.objects.update(seen_at=timezone.now() - timedelta(minutes=5))
    save(client_api.user, conversation)
    assert Notification.objects.count() == 1
    services.keep_alive(connection)
    assert services.is_online(conversation.pk, "consultant")

    Connection.objects.update(seen_at=timezone.now() - timedelta(days=2))
    services.connect(conversation.pk, "client")
    assert Connection.objects.count() == 1


def test_reading_never_goes_back(client_api, consultant_api, conversation):
    for _ in range(3):
        save(client_api.user, conversation)
    for number in (2, 1, 9):
        services.read_messages(
            consultant_api.user, conversation.pk, up_to_sequence=number
        )
        conversation.refresh_from_db()
        assert conversation.consultant_read_sequence == max(2, min(number, 3))
    assert consultant_api.get(API).json()["results"][0]["unread_count"] == 0


# Concurrency


def test_concurrent_messages(seeded, client_api, conversation):
    repeated = uuid.uuid4()

    def send(number):
        try:
            services.send_message(
                client_api.user,
                conversation.pk,
                # Half of them are the same message.
                client_message_id=repeated if number % 2 else uuid.uuid4(),
                body=str(number),
            )
        finally:
            connection.close()

    with ThreadPoolExecutor(8) as pool:
        list(pool.map(send, range(16)))
    sequences = list(Message.objects.values_list("sequence", flat=True))
    assert sequences == list(range(1, 10))
