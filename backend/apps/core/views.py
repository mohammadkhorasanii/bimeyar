import logging

from django.db import DatabaseError, connection
from django.db.models import BigIntegerField
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from django.views import defaults
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.accounts.permissions import has_role

from . import notifications
from .api import PageQuerySerializer, page_of, paginated, validated_query
from .exceptions import error_body
from .models import AuditLog
from .serializers import AuditLogSerializer, HealthSerializer, NotificationSerializer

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


class NotificationListView(APIView):
    @extend_schema(
        operation_id="list_notifications",
        parameters=[PageQuerySerializer],
        responses=page_of(
            NotificationSerializer,
            unread_count=serializers.IntegerField(min_value=0),
        ),
    )
    def get(self, request):
        query = validated_query(PageQuerySerializer, request)
        received = request.user.notifications.all()
        return paginated(
            received,
            query,
            NotificationSerializer,
            unread_count=received.filter(read_at=None).count(),
        )


class ReadNotificationView(APIView):
    @extend_schema(
        operation_id="read_notification", request=None, responses={204: None}
    )
    def post(self, request, notification_id):
        received = request.user.notifications.filter(id=notification_id)
        get_object_or_404(received)
        notifications.mark_read(received)
        return Response(status=status.HTTP_204_NO_CONTENT)


class ReadAllNotificationsView(APIView):
    @extend_schema(
        operation_id="read_all_notifications", request=None, responses={204: None}
    )
    def post(self, request):
        notifications.mark_read(request.user.notifications.all())
        return Response(status=status.HTTP_204_NO_CONTENT)


def not_found(request, exception):
    if request.path.startswith("/api/"):
        return JsonResponse(error_body("not_found"), status=404)
    return defaults.page_not_found(request, exception)


def server_error(request):
    if request.path.startswith("/api/"):
        return JsonResponse(error_body("server_error"), status=500)
    return defaults.server_error(request)
