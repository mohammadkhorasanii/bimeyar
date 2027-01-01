from django.core.exceptions import ImproperlyConfigured

from .base import *  # noqa: F403
from .base import REST_FRAMEWORK, STORAGES, env

ALLOWED_HOSTS = env.list("DJANGO_ALLOWED_HOSTS")
CSRF_TRUSTED_ORIGINS = env.list("CSRF_TRUSTED_ORIGINS")

# Nginx terminates TLS and must always overwrite this header.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = True
SECURE_HSTS_SECONDS = 60 * 60 * 24 * 30

SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True

# Nginx must append the client address to X-Forwarded-For.
REST_FRAMEWORK["NUM_PROXIES"] = 1

# Rate limits must be shared between processes, so this cannot be the default
# in-memory cache.
CACHES = {"default": env.cache_url("CACHE_URL")}
CHANNEL_LAYERS = {
    "default": {
        "BACKEND": "channels_redis.core.RedisChannelLayer",
        "CONFIG": {"hosts": [env("CHANNEL_LAYER_URL")]},
    }
}

DATA_ENCRYPTION_KEYS = env.list("DATA_ENCRYPTION_KEYS")
if not DATA_ENCRYPTION_KEYS:
    raise ImproperlyConfigured("Set DATA_ENCRYPTION_KEYS")

# Both have a default for development only.
SITE_URL = env("SITE_URL").rstrip("/")
STORAGES["private"]["OPTIONS"]["location"] = env("PRIVATE_FILES_ROOT")

vars().update(env.email_url("EMAIL_URL"))
DEFAULT_FROM_EMAIL = env("DEFAULT_FROM_EMAIL")
