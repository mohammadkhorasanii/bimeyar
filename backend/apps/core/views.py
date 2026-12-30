import logging

from django.db import DatabaseError, connection
from django.db.models import BigIntegerField
from django.http import JsonResponse
from django.views import defaults
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.accounts.permissions import has_role

from .api import PageQuerySerializer, page_of, paginated, validated_query
from .exceptions import error_body
from .models import AuditLog
from .serializers import AuditLogSerializer, HealthSerializer

logger = logging.getLogger(__name__)


class HealthView(APIView):
    """Report whether the service can reach its database."""

    # No authentication: reading the session would itself need the database.
    authentication_classes = []
    permission_classes = [AllowAny]

    @extend_schema(
        operation_id="health_check",
        responses={200: HealthSerializer, 503: HealthSerializer},
    )
    def get(self, request):
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
        except DatabaseError:
            logger.exception("Health check could not reach the database")
            return Response(
                {"status": "unavailable"},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        return Response({"status": "ok"})


class AuditLogQuerySerializer(PageQuerySerializer):
    action = serializers.CharField(required=False)
    actor_id = serializers.IntegerField(
        min_value=1, max_value=BigIntegerField.MAX_BIGINT, required=False
    )


class AuditLogListView(APIView):
    permission_classes = [has_role(Role.ADMIN)]

    @extend_schema(
        operation_id="list_audit_logs",
        parameters=[AuditLogQuerySerializer],
        responses=page_of(AuditLogSerializer),
    )
    def get(self, request):
        query = validated_query(AuditLogQuerySerializer, request)
        filters = {name: query[name] for name in ("action", "actor_id") if name in query}
        logs = AuditLog.objects.select_related("actor").filter(**filters)
        return paginated(logs, query, AuditLogSerializer)


def not_found(request, exception):
    if request.path.startswith("/api/"):
        return JsonResponse(error_body("not_found"), status=404)
    return defaults.page_not_found(request, exception)


def server_error(request):
    if request.path.startswith("/api/"):
        return JsonResponse(error_body("server_error"), status=500)
    return defaults.server_error(request)
