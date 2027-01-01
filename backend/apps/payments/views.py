from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.accounts.permissions import has_role
from apps.consultations import transitions
from apps.consultations.models import Consultation
from apps.consultations.serializers import ReasonSerializer
from apps.consultations.views import own_consultation
from apps.core import audit
from apps.core.api import (
    PageQuerySerializer,
    page_of,
    paginated,
    validated,
    validated_query,
)
from apps.scheduling.booking import expire_holds

from . import refunds, services
from .models import Payment, PaymentSettings, Receipt, Refund
from .serializers import (
    AdminPaymentQuerySerializer,
    AdminReceiptSerializer,
    AdminRefundListSerializer,
    AdminRefundSerializer,
    ApproveReceiptSerializer,
    ApproveRefundSerializer,
    CreatePaymentSerializer,
    CreateRefundSerializer,
    DestinationSerializer,
    MarkRefundPaidSerializer,
    PaymentOptionsSerializer,
    PaymentQuerySerializer,
    PaymentSerializer,
    PaymentSettingsSerializer,
    ReceiptQuerySerializer,
    RefundQuerySerializer,
    RefundSerializer,
    SubmitReceiptSerializer,
)
from .throttles import ReceiptThrottle, RefundThrottle

PAYMENT_PARTS = ("receipts__file", "consultation__appointments")


class PaymentOptionsView(APIView):
    @extend_schema(
        operation_id="get_payment_options", responses=PaymentOptionsSerializer
    )
    def get(self, request, consultation_id):
        consultation = own_consultation(request, consultation_id)
        if consultation.status != Consultation.Status.AWAITING_PAYMENT:
            raise transitions.invalid_status()
        options = {
            "amount_rial": consultation.amount_rial,
            "methods": services.enabled_methods(),
        }
        return Response(PaymentOptionsSerializer(options).data)


class CreatePaymentView(APIView):
    @extend_schema(
        operation_id="create_payment",
        request=CreatePaymentSerializer,
        responses={201: PaymentSerializer},
    )
    def post(self, request, consultation_id):
        consultation = own_consultation(request, consultation_id)
        data = validated(CreatePaymentSerializer, request)
        payment = services.create_payment(consultation, **data)
        return Response(PaymentSerializer(payment).data, status=status.HTTP_201_CREATED)


class PaymentListView(APIView):
    @extend_schema(
        operation_id="list_payments",
        parameters=[PaymentQuerySerializer],
        responses=page_of(PaymentSerializer),
    )
    def get(self, request):
        query = validated_query(PaymentQuerySerializer, request)
        return payment_page(
            query, Payment.objects.filter(consultation__client=request.user)
        )


class AdminPaymentListView(APIView):
    permission_classes = [has_role(Role.ADMIN)]

    @extend_schema(
        operation_id="admin_list_payments",
        parameters=[AdminPaymentQuerySerializer],
        responses=page_of(PaymentSerializer),
    )
    def get(self, request):
        query = validated_query(AdminPaymentQuerySerializer, request)
        return payment_page(query, Payment.objects.all())


def payment_page(query, payments):
    expire_holds()
    for name in ("status", "method"):
        if name in query:
            payments = payments.filter(**{name: query[name]})
    payments = payments.select_related("consultation").prefetch_related(*PAYMENT_PARTS)
    return paginated(payments, query, PaymentSerializer)


class PaymentView(APIView):
    @extend_schema(operation_id="get_payment", responses=PaymentSerializer)
    def get(self, request, payment_id):
        return Response(PaymentSerializer(own_payment(request, payment_id)).data)


def own_payment(request, payment_id):
    expire_holds()
    return get_object_or_404(Payment, id=payment_id, consultation__client=request.user)


class SubmitReceiptView(APIView):
    throttle_classes = [ReceiptThrottle]

    @extend_schema(
        operation_id="submit_receipt",
        request=SubmitReceiptSerializer,
        responses={201: PaymentSerializer},
    )
    def post(self, request, payment_id):
        payment = own_payment(request, payment_id)
        data = validated(SubmitReceiptSerializer, request)
        payment = services.submit_receipt(payment, **data)
        return Response(PaymentSerializer(payment).data, status=status.HTTP_201_CREATED)


class ReceiptListView(APIView):
    permission_classes = [has_role(Role.ADMIN)]

    @extend_schema(
        operation_id="list_receipts",
        parameters=[ReceiptQuerySerializer],
        responses=page_of(AdminReceiptSerializer),
    )
    def get(self, request):
        query = validated_query(ReceiptQuerySerializer, request)
        receipts = Receipt.objects.select_related(
            "file", "payment__consultation__client"
        ).prefetch_related(*(f"payment__{part}" for part in PAYMENT_PARTS))
        if "status" in query:
            receipts = receipts.filter(status=query["status"])
        return paginated(receipts, query, AdminReceiptSerializer)


class ReceiptActionView(APIView):
    permission_classes = [has_role(Role.ADMIN)]

    def perform(self, action, receipt_id, **data):
        receipt = get_object_or_404(Receipt, id=receipt_id)
        receipt = action(receipt, actor=self.request.user, **data)
        return Response(AdminReceiptSerializer(receipt).data)


class ApproveReceiptView(ReceiptActionView):
    @extend_schema(
        operation_id="approve_receipt",
        request=ApproveReceiptSerializer,
        responses=AdminReceiptSerializer,
    )
    def post(self, request, receipt_id):
        data = validated(ApproveReceiptSerializer, request)
        return self.perform(
            services.approve_receipt,
            receipt_id,
            bank_reference=data["bank_reference"],
        )


class RejectReceiptView(ReceiptActionView):
    @extend_schema(
        operation_id="reject_receipt",
        request=ReasonSerializer,
        responses=AdminReceiptSerializer,
    )
    def post(self, request, receipt_id):
        data = validated(ReasonSerializer, request)
        return self.perform(services.reject_receipt, receipt_id, **data)


class PaymentSettingsView(APIView):
    permission_classes = [has_role(Role.ADMIN)]

    @extend_schema(
        operation_id="get_payment_settings", responses=PaymentSettingsSerializer
    )
    def get(self, request):
        settings = PaymentSettings.objects.get()
        return Response(PaymentSettingsSerializer(settings).data)

    @extend_schema(
        operation_id="update_payment_settings",
        request=PaymentSettingsSerializer,
        responses=PaymentSettingsSerializer,
    )
    def put(self, request):
        data = validated(PaymentSettingsSerializer, request)
        data.pop("gateway_configured", None)
        settings = services.update_settings(actor=request.user, **data)
        return Response(PaymentSettingsSerializer(settings).data)


class RefundListView(APIView):
    def get_throttles(self):
        return [RefundThrottle()] if self.request.method == "POST" else []

    @extend_schema(
        operation_id="list_refunds",
        parameters=[PageQuerySerializer],
        responses=page_of(RefundSerializer),
    )
    def get(self, request):
        query = validated_query(PageQuerySerializer, request)
        own = Refund.objects.filter(payment__consultation__client=request.user)
        return paginated(own.select_related("payment"), query, RefundSerializer)

    @extend_schema(
        operation_id="create_refund",
        request=CreateRefundSerializer,
        responses={201: RefundSerializer},
    )
    def post(self, request):
        data = validated(CreateRefundSerializer, request)
        refund = refunds.request_refund(request.user, **data)
        return Response(RefundSerializer(refund).data, status=status.HTTP_201_CREATED)


class RefundView(APIView):
    @extend_schema(operation_id="get_refund", responses=RefundSerializer)
    def get(self, request, refund_id):
        return Response(RefundSerializer(own_refund(request, refund_id)).data)


class RefundDestinationView(APIView):
    @extend_schema(
        operation_id="set_refund_destination",
        request=DestinationSerializer,
        responses=RefundSerializer,
    )
    def put(self, request, refund_id):
        refund = own_refund(request, refund_id)
        destination = validated(DestinationSerializer, request)
        refund = refunds.set_destination(refund, destination=destination)
        return Response(RefundSerializer(refund).data)


def own_refund(request, refund_id):
    return get_object_or_404(
        Refund, id=refund_id, payment__consultation__client=request.user
    )


class AdminRefundListView(APIView):
    permission_classes = [has_role(Role.ADMIN)]

    @extend_schema(
        operation_id="admin_list_refunds",
        parameters=[RefundQuerySerializer],
        responses=page_of(AdminRefundListSerializer),
    )
    def get(self, request):
        query = validated_query(RefundQuerySerializer, request)
        found = Refund.objects.select_related("payment__consultation__client")
        if "status" in query:
            found = found.filter(status=query["status"])
        return paginated(found, query, AdminRefundListSerializer)


class AdminRefundView(APIView):
    permission_classes = [has_role(Role.ADMIN)]

    @extend_schema(operation_id="admin_get_refund", responses=AdminRefundSerializer)
    def get(self, request, refund_id):
        refund = get_object_or_404(Refund, id=refund_id)
        if refund.encrypted_destination:
            audit.record(request.user, "refund.destination_viewed", refund)
        return Response(AdminRefundSerializer(refund).data)


class RefundActionView(APIView):
    permission_classes = [has_role(Role.ADMIN)]

    def perform(self, action, refund_id, **data):
        refund = get_object_or_404(Refund, id=refund_id)
        refund = action(refund, actor=self.request.user, **data)
        return Response(AdminRefundSerializer(refund).data)


class ApproveRefundView(RefundActionView):
    @extend_schema(
        operation_id="approve_refund",
        request=ApproveRefundSerializer,
        responses=AdminRefundSerializer,
    )
    def post(self, request, refund_id):
        data = validated(ApproveRefundSerializer, request)
        return self.perform(refunds.approve, refund_id, **data)


class RejectRefundView(RefundActionView):
    @extend_schema(
        operation_id="reject_refund",
        request=ReasonSerializer,
        responses=AdminRefundSerializer,
    )
    def post(self, request, refund_id):
        data = validated(ReasonSerializer, request)
        return self.perform(refunds.reject, refund_id, **data)


class MarkRefundPaidView(RefundActionView):
    @extend_schema(
        operation_id="mark_refund_paid",
        request=MarkRefundPaidSerializer,
        responses=AdminRefundSerializer,
    )
    def post(self, request, refund_id):
        data = validated(MarkRefundPaidSerializer, request)
        return self.perform(refunds.mark_paid, refund_id, **data)
