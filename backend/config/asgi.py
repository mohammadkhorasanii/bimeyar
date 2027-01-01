import os

from django.conf import settings
from django.core.asgi import get_asgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.production")

# Loads the apps, which the imports below need.
http_application = get_asgi_application()

from channels.routing import ProtocolTypeRouter, URLRouter
from channels.security.websocket import OriginValidator
from channels.sessions import CookieMiddleware

from apps.chat.routing import websocket_urlpatterns

application = ProtocolTypeRouter(
    {
        "http": http_application,
        # Exactly the sites that may also send forms to the API.
        "websocket": OriginValidator(
            CookieMiddleware(URLRouter(websocket_urlpatterns)),
            settings.CSRF_TRUSTED_ORIGINS,
        ),
    }
)
