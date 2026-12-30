from .models import AuditLog


def record(actor, action, target, **details):
    """Log an action. Call it in the transaction that performs the action.

    ``action`` is ``<target>.<verb>``, as in ``consultation.accepted``.
    ``details`` must not hold secrets or the text of a consultation.
    """
    AuditLog.objects.create(
        actor=actor,
        action=action,
        target_type=action.split(".")[0],
        target_id=str(target.pk),
        details=details,
    )
