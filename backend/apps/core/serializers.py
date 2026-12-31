from rest_framework import serializers

from .models import AuditLog, Notification


class HealthSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=["ok", "unavailable"])


class AuditLogSerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source="actor.full_name", read_only=True)
    details = serializers.DictField(read_only=True)

    class Meta:
        model = AuditLog
        fields = [
            "id",
            "actor_name",
            "action",
            "target_type",
            "target_id",
            "details",
            "created_at",
        ]
        read_only_fields = fields


class NotificationSerializer(serializers.ModelSerializer):
    is_read = serializers.BooleanField(read_only=True)

    class Meta:
        model = Notification
        fields = [
            "id",
            "kind",
            "title",
            "body",
            "consultation_id",
            "is_read",
            "created_at",
        ]
        read_only_fields = fields
