from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.accounts.permissions import HasNoStaffRole, has_role
from apps.core.api import (
    PublicView,
    page_of,
    paginated,
    validated,
    validated_query,
)
from apps.scheduling import booking

from . import services
from .models import Consultation, ConsultationMethod
from .serializers import (
    AdminConsultationQuerySerializer,
    AdminConsultationSerializer,
    AdminConsultationSummarySerializer,
    ConsultationQuerySerializer,
    ConsultationSerializer,
    ConsultationSummarySerializer,
    CreateConsultationSerializer,
    MethodSerializer,
    OptionalReasonSerializer,
    ReasonSerializer,
    SetPriceSerializer,
    UpdateMethodSerializer,
)
from .throttles import CreateConsultationThrottle


class MethodListView(PublicView):
    @extend_schema(operation_id="list_methods", responses=MethodSerializer(many=True))
    def get(self, request):
        methods = ConsultationMethod.objects.all()
        return Response(MethodSerializer(methods, many=True).data)


class AdminMethodView(APIView):
    permission_classes = [has_role(Role.ADMIN)]

    @extend_schema(
        operation_id="update_method",
        request=UpdateMethodSerializer,
        responses=MethodSerializer,
    )
    def patch(self, request, method_id):
        method = get_object_or_404(ConsultationMethod, id=method_id)
        changes = validated(UpdateMethodSerializer, request)
        services.update_method(method, actor=request.user, **changes)
        return Response(MethodSerializer(method).data)


class ConsultationListView(APIView):
    def get_permissions(self):
        permissions = super().get_permissions()
        if self.request.method == "POST":
            permissions.append(HasNoStaffRole())
        return permissions

    def get_throttles(self):
        return [CreateConsultationThrottle()] if self.request.method == "POST" else []

    @extend_schema(
        operation_id="list_consultations",
        parameters=[ConsultationQuerySerializer],
        responses=page_of(ConsultationSummarySerializer),
    )
    def get(self, request):
        query = validated_query(ConsultationQuerySerializer, request)
        consultations = services.find_consultations(
            client=request.user,
            status=query.get("status"),
            method=query.get("method"),
        )
        return paginated(consultations, query, ConsultationSummarySerializer)

    @extend_schema(
        operation_id="create_consultation",
        request=CreateConsultationSerializer,
        responses={201: ConsultationSerializer},
    )
    def post(self, request):
        details = validated(CreateConsultationSerializer, request)
        consultation = services.create_consultation(request.user, **details)
        return Response(
            ConsultationSerializer(consultation).data, status=status.HTTP_201_CREATED
        )


class ConsultationView(APIView):
    @extend_schema(operation_id="get_consultation", responses=ConsultationSerializer)
    def get(self, request, consultation_id):
        return Response(
            ConsultationSerializer(own_consultation(request, consultation_id)).data
        )


class CancelConsultationView(APIView):
    @extend_schema(
        operation_id="cancel_consultation",
        request=OptionalReasonSerializer,
        responses=ConsultationSerializer,
    )
    def post(self, request, consultation_id):
        consultation = own_consultation(request, consultation_id)
        data = validated(OptionalReasonSerializer, request)
        consultation = services.cancel_by_client(consultation, **data)
        return Response(ConsultationSerializer(consultation).data)


def own_consultation(request, consultation_id):
    booking.expire_holds()
    # Someone else's request looks the same as one that does not exist.
    return get_object_or_404(Consultation, id=consultation_id, client=request.user)


class AdminConsultationListView(APIView):
    permission_classes = [has_role(Role.CONSULTANT, Role.ADMIN)]

    @extend_schema(
        operation_id="admin_list_consultations",
        parameters=[AdminConsultationQuerySerializer],
        responses=page_of(AdminConsultationSummarySerializer),
    )
    def get(self, request):
        query = validated_query(AdminConsultationQuerySerializer, request)
        consultations = services.find_consultations(
            status=query.get("status"),
            method=query.get("method"),
            search=query["search"],
        )
        return paginated(consultations, query, AdminConsultationSummarySerializer)


class AdminConsultationView(APIView):
    permission_classes = [has_role(Role.CONSULTANT, Role.ADMIN)]

    @extend_schema(
        operation_id="admin_get_consultation", responses=AdminConsultationSerializer
    )
    def get(self, request, consultation_id):
        booking.expire_holds()
        consultation = get_object_or_404(Consultation, id=consultation_id)
        return Response(AdminConsultationSerializer(consultation).data)


class ConsultantActionView(APIView):
    """One step of the workflow. Subclasses document and call the service."""

    permission_classes = [has_role(Role.CONSULTANT)]

    def perform(self, action, consultation_id, **data):
        consultation = get_object_or_404(Consultation, id=consultation_id)
        consultation = action(consultation, actor=self.request.user, **data)
        return Response(AdminConsultationSerializer(consultation).data)


class StartReviewView(ConsultantActionView):
    @extend_schema(
        operation_id="start_review",
        request=None,
        responses=AdminConsultationSerializer,
    )
    def post(self, request, consultation_id):
        return self.perform(services.start_review, consultation_id)


class AcceptConsultationView(ConsultantActionView):
    @extend_schema(
        operation_id="accept_consultation",
        request=None,
        responses=AdminConsultationSerializer,
    )
    def post(self, request, consultation_id):
        return self.perform(services.accept, consultation_id)


class RejectConsultationView(ConsultantActionView):
    @extend_schema(
        operation_id="reject_consultation",
        request=ReasonSerializer,
        responses=AdminConsultationSerializer,
    )
    def post(self, request, consultation_id):
        data = validated(ReasonSerializer, request)
        return self.perform(services.reject, consultation_id, **data)


class SetPriceView(ConsultantActionView):
    @extend_schema(
        operation_id="set_consultation_price",
        request=SetPriceSerializer,
        responses=AdminConsultationSerializer,
    )
    def put(self, request, consultation_id):
        data = validated(SetPriceSerializer, request)
        return self.perform(services.set_price, consultation_id, **data)


class CompleteConsultationView(ConsultantActionView):
    @extend_schema(
        operation_id="complete_consultation",
        request=None,
        responses=AdminConsultationSerializer,
    )
    def post(self, request, consultation_id):
        return self.perform(services.complete, consultation_id)


class AdminCancelConsultationView(ConsultantActionView):
    permission_classes = [has_role(Role.CONSULTANT, Role.ADMIN)]

    @extend_schema(
        operation_id="admin_cancel_consultation",
        request=ReasonSerializer,
        responses=AdminConsultationSerializer,
    )
    def post(self, request, consultation_id):
        data = validated(ReasonSerializer, request)
        return self.perform(services.cancel_by_staff, consultation_id, **data)
