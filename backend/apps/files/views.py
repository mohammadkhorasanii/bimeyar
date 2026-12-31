import logging

from django.conf import settings
from django.http import FileResponse, Http404
from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.api import validated

from . import services
from .models import File
from .serializers import FileSerializer, FileUploadSerializer
from .throttles import FileUploadThrottle

logger = logging.getLogger(__name__)

# What a multipart body adds to the file.
_BODY_OVERHEAD = 64 * 1024


class FileUploadView(APIView):
    parser_classes = [MultiPartParser]
    throttle_classes = [FileUploadThrottle]

    def initial(self, request, *args, **kwargs):
        # Comes first because the CSRF check already reads the whole body.
        length = int(request.META.get("CONTENT_LENGTH") or 0)
        if length > settings.MAX_FILE_BYTES + _BODY_OVERHEAD:
            raise services.FileTooLarge
        super().initial(request, *args, **kwargs)

    @extend_schema(
        operation_id="upload_file",
        request={"multipart/form-data": FileUploadSerializer},
        responses={201: FileSerializer},
    )
    def post(self, request):
        data = validated(FileUploadSerializer, request)
        file = services.upload(
            request.user, purpose=data["purpose"], content=data["file"]
        )
        return Response(FileSerializer(file).data, status=status.HTTP_201_CREATED)


class FileDownloadView(APIView):
    @extend_schema(
        operation_id="download_file",
        responses={(200, "application/octet-stream"): OpenApiTypes.BINARY},
    )
    def get(self, request, file_id):
        file = get_object_or_404(File, id=file_id)
        if not services.can_download(request.user, file):
            raise Http404
        try:
            content = file.content.open()
        except FileNotFoundError:
            logger.error("The content of file %s is missing", file.id)
            raise Http404 from None
        response = FileResponse(
            content,
            as_attachment=True,
            filename=file.name,
            content_type="application/octet-stream",
        )
        response["Cache-Control"] = "private, no-store"
        # Also set for the whole site, but a file must never go without it.
        response["X-Content-Type-Options"] = "nosniff"
        return response
