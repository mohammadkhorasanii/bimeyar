from django.db.models import BigIntegerField
from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.core.api import PageQuerySerializer
from apps.files.serializers import FileSerializer

from .models import Payment, Receipt, Refund
from .numbers import normalize_card, normalize_iban, normalize_reference


class NullableTextField(serializers.CharField):
    """Shows an empty text of the database as null."""

    def __init__(self, **kwargs):
        super().__init__(read_only=True, allow_null=True, **kwargs)

    def to_representation(self, value):
        return value or None


class BankTransferSerializer(serializers.Serializer):
    card_number = serializers.CharField()
    account_holder = serializers.CharField(max_length=150)
    bank_name = serializers.CharField(max_length=50)

    def validate_card_number(self, value):
        return normalize_card(value)


class PaymentSettingsSerializer(serializers.Serializer):
    gateway_enabled = serializers.BooleanField()
    gateway_configured = serializers.BooleanField(read_only=True, default=False)
    bank_transfer_enabled = serializers.BooleanField()
    bank_transfer = BankTransferSerializer(allow_null=True)


class PaymentOptionsSerializer(serializers.Serializer):
    amount_rial = serializers.IntegerField()
    methods = serializers.ListField(child=serializers.CharField())


class CreatePaymentSerializer(serializers.Serializer):
    method = serializers.ChoiceField(choices=Payment.Method.choices)


class ReceiptSerializer(serializers.ModelSerializer):
    file = FileSerializer(read_only=True)
    rejection_reason = NullableTextField()

    class Meta:
        model = Receipt
        fields = [
            "id",
            "status",
            "file",
            "rejection_reason",
            "submitted_at",
            "reviewed_at",
        ]
        read_only_fields = fields


class PaymentSerializer(serializers.ModelSerializer):
    expires_at = serializers.DateTimeField(read_only=True, allow_null=True)
    # Only for gateways, which do not exist yet.
    redirect_url = serializers.URLField(read_only=True, default=None)
    bank_transfer = BankTransferSerializer(read_only=True, allow_null=True)
    receipts = ReceiptSerializer(many=True, read_only=True)

    class Meta:
        model = Payment
        fields = [
            "id",
            "consultation_id",
            "method",
            "status",
            "amount_rial",
            "expires_at",
            "redirect_url",
            "bank_transfer",
            "receipts",
            "reference",
            "created_at",
            "confirmed_at",
        ]
        read_only_fields = fields


class PaymentQuerySerializer(PageQuerySerializer):
    status = serializers.ChoiceField(choices=Payment.Status.choices, required=False)


class AdminPaymentQuerySerializer(PaymentQuerySerializer):
    method = serializers.ChoiceField(choices=Payment.Method.choices, required=False)


class SubmitReceiptSerializer(serializers.Serializer):
    file_id = serializers.UUIDField()


class AdminReceiptSerializer(ReceiptSerializer):
    payment = PaymentSerializer(read_only=True)
    client_name = serializers.CharField(
        source="payment.consultation.client.full_name", read_only=True
    )

    class Meta(ReceiptSerializer.Meta):
        fields = [*ReceiptSerializer.Meta.fields, "payment", "client_name"]
        read_only_fields = fields


class ReceiptQuerySerializer(PageQuerySerializer):
    status = serializers.ChoiceField(choices=Receipt.Status.choices, required=False)


class ApproveReceiptSerializer(serializers.Serializer):
    bank_reference = serializers.CharField(max_length=100)
    deposit_verified = serializers.BooleanField()

    def validate_bank_reference(self, value):
        if not normalize_reference(value):
            raise serializers.ValidationError("شماره پیگیری را وارد کنید.")
        return value

    def validate_deposit_verified(self, value):
        if not value:
            raise serializers.ValidationError(
                "پیش از تأیید، واریز را در حساب بانکی ببینید."
            )
        return value


class DestinationSerializer(serializers.Serializer):
    type = serializers.ChoiceField(choices=["card", "iban"])
    number = serializers.CharField(max_length=50)
    account_holder = serializers.CharField(max_length=150)

    def validate(self, attrs):
        normalize = normalize_card if attrs["type"] == "card" else normalize_iban
        try:
            attrs["number"] = normalize(attrs["number"])
        except serializers.ValidationError as error:
            raise serializers.ValidationError({"number": error.detail}) from error
        return attrs


class CreateRefundSerializer(serializers.Serializer):
    payment_id = serializers.UUIDField()
    reason = serializers.CharField(max_length=1000)
    destination = DestinationSerializer()


class RefundSerializer(serializers.ModelSerializer):
    consultation_id = serializers.UUIDField(
        source="payment.consultation_id", read_only=True
    )
    destination_masked = serializers.SerializerMethodField()
    decision_note = NullableTextField()
    tracking_code = NullableTextField()

    class Meta:
        model = Refund
        fields = [
            "id",
            "payment_id",
            "consultation_id",
            "status",
            "reason",
            "destination_masked",
            "approved_amount_rial",
            "decision_note",
            "tracking_code",
            "created_at",
            "decided_at",
            "paid_at",
        ]
        read_only_fields = fields

    def get_destination_masked(self, refund) -> str | None:
        ending = refund.destination_ending
        return f"**** {ending}" if ending else None


class AdminRefundSerializer(RefundSerializer):
    client_name = serializers.CharField(
        source="payment.consultation.client.full_name", read_only=True
    )
    refundable_amount_rial = serializers.IntegerField(
        source="payment.refundable_rial", read_only=True
    )
    destination = DestinationSerializer(read_only=True, allow_null=True)

    class Meta(RefundSerializer.Meta):
        fields = [
            *RefundSerializer.Meta.fields,
            "client_name",
            "refundable_amount_rial",
            "destination",
        ]
        read_only_fields = fields


class AdminRefundListSerializer(AdminRefundSerializer):
    """Keeps the accounts of clients out of lists."""

    destination = serializers.SerializerMethodField()

    @extend_schema_field(DestinationSerializer(allow_null=True))
    def get_destination(self, refund):
        return None


class RefundQuerySerializer(PageQuerySerializer):
    status = serializers.ChoiceField(choices=Refund.Status.choices, required=False)


class ApproveRefundSerializer(serializers.Serializer):
    amount_rial = serializers.IntegerField(
        min_value=1, max_value=BigIntegerField.MAX_BIGINT
    )
    note = serializers.CharField(max_length=1000, allow_blank=True, required=False)


class MarkRefundPaidSerializer(serializers.Serializer):
    tracking_code = serializers.CharField(max_length=100)
