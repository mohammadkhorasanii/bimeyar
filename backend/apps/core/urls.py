from django.urls import path

from .views import (
    AuditLogListView,
    HealthView,
    NotificationListView,
    ReadAllNotificationsView,
    ReadNotificationView,
)

urlpatterns = [
    path("health/", HealthView.as_view(), name="health"),
    path("notifications/", NotificationListView.as_view()),
    path("notifications/read-all/", ReadAllNotificationsView.as_view()),
    path(
        "notifications/<uuid:notification_id>/read/", ReadNotificationView.as_view()
    ),
    path("admin/audit-logs/", AuditLogListView.as_view()),
]
