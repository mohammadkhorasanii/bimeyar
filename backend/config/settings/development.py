from .base import *  # noqa: F403

DEBUG = True
ALLOWED_HOSTS = ["localhost", "127.0.0.1"]
CSRF_TRUSTED_ORIGINS = ["http://localhost:3000"]

# Emails, including verification codes, are printed in the runserver terminal.
EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"
