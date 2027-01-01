from django.conf import settings
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.permissions import AllowAny
from rest_framework.renderers import TemplateHTMLRenderer

urlpatterns = [
    # Technical administration only; the product dashboard is part of Next.js.
    path("django-admin/", admin.site.urls),
    path("api/v1/", include("apps.core.urls")),
    path("api/v1/", include("apps.accounts.urls")),
    path("api/v1/", include("apps.content.urls")),
    path("api/v1/", include("apps.files.urls")),
    path("api/v1/", include("apps.consultations.urls")),
    path("api/v1/", include("apps.scheduling.urls")),
    path("api/v1/", include("apps.payments.urls")),
    path("api/v1/", include("apps.chat.urls")),
]
handler404 = "apps.core.views.not_found"
handler500 = "apps.core.views.server_error"

if settings.DEBUG:
    urlpatterns += [
        path(
            "api/v1/schema/",
            SpectacularAPIView.as_view(permission_classes=[AllowAny]),
            name="schema",
        ),
        path(
            "api/v1/docs/",
            SpectacularSwaggerView.as_view(
                url_name="schema",
                permission_classes=[AllowAny],
                renderer_classes=[TemplateHTMLRenderer],
            ),
            name="docs",
        ),
    ]
