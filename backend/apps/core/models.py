from django.conf import settings
from django.db import models


class AuditLog(models.Model):
    """What a consultant or an admin did. Rows are only ever added."""

    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )
    action = models.CharField(max_length=50, db_index=True)
    target_type = models.CharField(max_length=30)
    target_id = models.CharField(max_length=40)
    details = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]

    def __str__(self):
        return f"{self.action} {self.target_type} {self.target_id}"
