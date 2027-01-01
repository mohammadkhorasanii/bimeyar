from django.conf import settings
from django.contrib.auth.signals import user_logged_in
from django.dispatch import receiver

from .models import Role


@receiver(user_logged_in)
def set_session_lifetime(sender, request, user, **kwargs):
    """Covers both the API and the technical admin login."""
    privileged = user.is_staff or user.roles != [Role.USER]
    request.session.set_expiry(
        settings.PRIVILEGED_SESSION_AGE if privileged else settings.SESSION_COOKIE_AGE
    )
