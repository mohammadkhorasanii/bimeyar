from rest_framework import serializers

from apps.core.api import PageQuerySerializer
from apps.files.serializers import FileSerializer

from .models import Conversation, Message, ParticipantRole


class ConversationSerializer(serializers.ModelSerializer):
    """Needs a conversation from `for_user`."""

    subject = serializers.CharField(source="consultation.subject", read_only=True)
    client_name = serializers.CharField(
        source="consultation.client.full_name", read_only=True
    )
    is_open = serializers.BooleanField(read_only=True)
    unread_count = serializers.IntegerField(min_value=0, read_only=True)
    awaiting_reply_from = serializers.ChoiceField(
        choices=ParticipantRole.choices, read_only=True, allow_null=True
    )

    class Meta:
        model = Conversation
        fields = [
            "id",
            "consultation_id",
            "subject",
            "client_name",
            "is_open",
            "unread_count",
            "awaiting_reply_from",
            "client_read_sequence",
            "consultant_read_sequence",
            "last_message_at",
        ]
        read_only_fields = fields


class ConversationQuerySerializer(PageQuerySerializer):
    is_open = serializers.BooleanField(required=False, allow_null=True, default=None)


class MessageSerializer(serializers.ModelSerializer):
    files = FileSerializer(many=True, read_only=True)

    class Meta:
        model = Message
        fields = [
            "id",
            "sequence",
            "client_message_id",
            "sender",
            "body",
            "files",
            "created_at",
        ]
        read_only_fields = fields


class MessageListSerializer(serializers.Serializer):
    results = MessageSerializer(many=True)
    has_more = serializers.BooleanField()


class MessageQuerySerializer(serializers.Serializer):
    before = serializers.IntegerField(min_value=1, required=False)
    after = serializers.IntegerField(min_value=0, required=False)
    limit = serializers.IntegerField(min_value=1, max_value=100, default=50)

    def validate(self, attrs):
        if "before" in attrs and "after" in attrs:
            raise serializers.ValidationError(
                "فقط یکی از before و after پذیرفته می‌شود."
            )
        return attrs


# Events that the browser sends


class SendMessageSerializer(serializers.Serializer):
    client_message_id = serializers.UUIDField()
    body = serializers.CharField(max_length=4000, allow_blank=True)
    file_ids = serializers.ListField(
        child=serializers.UUIDField(), max_length=5, required=False
    )

    def validate(self, attrs):
        if not attrs["body"] and not attrs.get("file_ids"):
            raise serializers.ValidationError("پیام خالی است.")
        return attrs


class ReadMessagesSerializer(serializers.Serializer):
    up_to_sequence = serializers.IntegerField(min_value=1)


class TypingSerializer(serializers.Serializer):
    is_typing = serializers.BooleanField()
