from django.urls import path

from .views import AuditLogListView, HealthView

urlpatterns = [
    path("health/", HealthView.as_view(), name="health"),
    path("admin/audit-logs/", AuditLogListView.as_view()),
]
