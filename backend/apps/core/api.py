"""Building blocks shared by the views of every app."""

from drf_spectacular.utils import inline_serializer
from rest_framework import serializers
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView


class PublicView(APIView):
    permission_classes = [AllowAny]


class PageQuerySerializer(serializers.Serializer):
    """Query parameters of a paginated list. Subclasses add their filters."""

    page = serializers.IntegerField(min_value=1, default=1)
    page_size = serializers.IntegerField(min_value=1, max_value=100, default=20)


def validated(serializer_class, request):
    return _validate(serializer_class, request, request.data)


def validated_query(serializer_class, request):
    return _validate(serializer_class, request, request.query_params)


def _validate(serializer_class, request, data):
    serializer = serializer_class(data=data, context={"request": request})
    serializer.is_valid(raise_exception=True)
    return serializer.validated_data


def paginated(queryset, query, serializer_class, **extra):
    """``extra`` holds more fields of the response, next to the list."""
    count = queryset.count()
    start = (query["page"] - 1) * query["page_size"]
    # A page past the end is empty and never reaches the database, which
    # rejects very large offsets.
    items = queryset[start : start + query["page_size"]] if start < count else []
    return Response(
        {
            "count": count,
            "page": query["page"],
            "page_size": query["page_size"],
            **extra,
            "results": serializer_class(items, many=True).data,
        }
    )


def page_of(serializer_class, **extra):
    """The schema of a `paginated` response, with the fields it adds."""
    return inline_serializer(
        serializer_class.__name__.removesuffix("Serializer") + "Page",
        {
            "count": serializers.IntegerField(min_value=0),
            "page": serializers.IntegerField(min_value=1),
            "page_size": serializers.IntegerField(min_value=1),
            **extra,
            "results": serializer_class(many=True),
        },
    )
