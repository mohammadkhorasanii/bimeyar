from django.db.models import BigIntegerField
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.accounts.serializers import AdminUserSerializer
from apps.core.api import PageQuerySerializer
from apps.files.serializers import FileSerializer
from apps.payments.serializers import PaymentSerializer
from apps.scheduling.serializers import AppointmentSerializer

from . import services
from .models import Consultation, ConsultationMethod, StatusChange

MethodID = ConsultationMethod.ID
Status = Consultation.Status


class MethodSerializer(serializers.ModelSerializer):
    steps = serializers.ListField(child=serializers.CharField())

    class Meta:
        model = ConsultationMethod
        fields = ["id", "title", "description", "steps", "is_enabled"]
        read_only_fields = fields


class UpdateMethodSerializer(serializers.Serializer):
    is_enabled = serializers.BooleanField(required=False)
    title = serializers.CharField(max_length=100, required=False)
    description = serializers.CharField(max_length=500, required=False)
    steps = serializers.ListField(
        child=serializers.CharField(max_length=100), max_length=8, required=False
    )

    def validate(self, attrs):
        if not attrs:
            raise serializers.ValidationError("هیچ تغییری ارسال نشده است.")
        return attrs


class CreateConsultationSerializer(serializers.Serializer):
    method = serializers.ChoiceField(choices=MethodID.choices)
    applicant_type = serializers.ChoiceField(
        choices=Consultation.ApplicantType.choices, required=False
    )
    subject = serializers.CharField(max_length=200)
    description = serializers.CharField(max_length=5000)
    file_ids = serializers.ListField(
        child=serializers.UUIDField(), max_length=10, required=False
    )

    def validate(self, attrs):
        is_online = attrs["method"] == MethodID.ONLINE
        if is_online and "applicant_type" in attrs:
            message = "برای مشاوره آنلاین نوع متقاضی ارسال نمی‌شود."
            raise serializers.ValidationError({"applicant_type": message})
        if not is_online and "applicant_type" not in attrs:
            message = "نوع متقاضی را انتخاب کنید."
            raise serializers.ValidationError({"applicant_type": message})
        return attrs


class ReasonSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=1000)


class OptionalReasonSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=1000, allow_blank=True, required=False)


class SetPriceSerializer(serializers.Serializer):
    amount_rial = serializers.IntegerField(
        min_value=1, max_value=BigIntegerField.MAX_BIGINT
    )


class ConsultationQuerySerializer(PageQuerySerializer):
    status = serializers.ChoiceField(choices=Status.choices, required=False)
    method = serializers.ChoiceField(choices=MethodID.choices, required=False)


class AdminConsultationQuerySerializer(ConsultationQuerySerializer):
    search = serializers.CharField(allow_blank=True, default="")


class StatusChangeSerializer(serializers.ModelSerializer):
    reason = serializers.SerializerMethodField()

    class Meta:
        model = StatusChange
        fields = ["status", "changed_at", "reason"]

    def get_reason(self, change) -> str | None:
        return change.reason or None


class ConsultationSummarySerializer(serializers.ModelSerializer):
    method = serializers.ChoiceField(choices=MethodID.choices, source="method_id")
    appointment = AppointmentSerializer(read_only=True, allow_null=True)

    class Meta:
        model = Consultation
        fields = [
            "id",
            "method",
            "status",
            "subject",
            "amount_rial",
            "appointment",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class ConsultationSerializer(ConsultationSummarySerializer):
    files = FileSerializer(many=True, read_only=True)
    payment = PaymentSerializer(read_only=True, allow_null=True)
    # Only a paid online consultation has one.
    conversation_id = serializers.UUIDField(
        source="conversation.pk", read_only=True, default=None
    )
    rejection_reason = serializers.SerializerMethodField()
    cancellation_reason = serializers.SerializerMethodField()
    allowed_actions = serializers.SerializerMethodField()
    status_history = StatusChangeSerializer(many=True, read_only=True)

    class Meta(ConsultationSummarySerializer.Meta):
        fields = [
            *ConsultationSummarySerializer.Meta.fields,
            "applicant_type",
            "description",
            "files",
            "rejection_reason",
            "cancellation_reason",
            "payment",
            "conversation_id",
            "allowed_actions",
            "status_history",
        ]
        read_only_fields = fields

    def get_rejection_reason(self, consultation) -> str | None:
        return self._reason_for(consultation, Status.REJECTED)

    def get_cancellation_reason(self, consultation) -> str | None:
        return self._reason_for(consultation, Status.CANCELLED)

    @extend_schema_field(serializers.ListField(child=serializers.CharField()))
    def get_allowed_actions(self, consultation):
        return services.allowed_actions(consultation)

    def _reason_for(self, consultation, status):
        if consultation.status != status:
            return None
        # Both statuses are final, so their entry is the last one.
        return consultation.status_history.last().reason or None


class AdminConsultationSummarySerializer(ConsultationSummarySerializer):
    client = AdminUserSerializer(read_only=True)

    class Meta(ConsultationSummarySerializer.Meta):
        fields = [*ConsultationSummarySerializer.Meta.fields, "client"]
        read_only_fields = fields


class AdminConsultationSerializer(ConsultationSerializer):
    client = AdminUserSerializer(read_only=True)

    class Meta(ConsultationSerializer.Meta):
        fields = [*ConsultationSerializer.Meta.fields, "client"]
        read_only_fields = fields
