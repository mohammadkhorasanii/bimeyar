from django.db import transaction
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import Role
from apps.accounts.permissions import has_role
from apps.core import audit
from apps.core.api import (
    PageQuerySerializer,
    PublicView,
    page_of,
    paginated,
    validated,
    validated_query,
)

from . import services
from .models import Article, Faq, Service
from .serializers import (
    AdminArticleSerializer,
    AdminFaqSerializer,
    AdminServiceSerializer,
    ArticleInputSerializer,
    ArticleSerializer,
    ArticleSummarySerializer,
    FaqInputSerializer,
    FaqSerializer,
    ServiceInputSerializer,
    ServiceSerializer,
    SiteSerializer,
)


class SiteView(PublicView):
    @extend_schema(operation_id="get_site", responses=SiteSerializer)
    def get(self, request):
        return Response(SiteSerializer(services.get_site()).data)


class ServiceListView(PublicView):
    @extend_schema(
        operation_id="list_services", responses=ServiceSerializer(many=True)
    )
    def get(self, request):
        return Response(ServiceSerializer(Service.objects.all(), many=True).data)


class FaqListView(PublicView):
    @extend_schema(operation_id="list_faqs", responses=FaqSerializer(many=True))
    def get(self, request):
        return Response(FaqSerializer(Faq.objects.all(), many=True).data)


class ArticleListView(PublicView):
    @extend_schema(
        operation_id="list_articles",
        parameters=[PageQuerySerializer],
        responses=page_of(ArticleSummarySerializer),
    )
    def get(self, request):
        query = validated_query(PageQuerySerializer, request)
        articles = Article.objects.filter(is_published=True)
        return paginated(articles, query, ArticleSummarySerializer)


class ArticleView(PublicView):
    @extend_schema(operation_id="get_article", responses=ArticleSerializer)
    def get(self, request, slug):
        article = get_object_or_404(Article, slug=slug, is_published=True)
        return Response(ArticleSerializer(article).data)


class AdminView(APIView):
    permission_classes = [has_role(Role.ADMIN)]


class AdminSiteView(AdminView):
    @extend_schema(
        operation_id="update_site", request=SiteSerializer, responses=SiteSerializer
    )
    @transaction.atomic
    def put(self, request):
        serializer = SiteSerializer(services.get_site(), data=request.data)
        serializer.is_valid(raise_exception=True)
        audit.record(request.user, "site.updated", serializer.save())
        return Response(serializer.data)


class AdminItemListView(AdminView):
    """The items of one kind of content. Subclasses name the model."""

    model = None
    serializer_class = None
    input_serializer_class = None

    def get(self, request):
        return Response(self.serializer_class(self.model.objects.all(), many=True).data)

    def post(self, request):
        values = validated(self.input_serializer_class, request)
        item = services.save_item(self.model(), actor=request.user, **values)
        return Response(
            self.serializer_class(item).data, status=status.HTTP_201_CREATED
        )


class AdminItemView(AdminView):
    model = None
    serializer_class = None
    input_serializer_class = None

    def get_item(self):
        # The only URL parameter is the id, named after the kind of content.
        (item_id,) = self.kwargs.values()
        return get_object_or_404(self.model, pk=item_id)

    def put(self, request, **kwargs):
        item = self.get_item()
        values = validated(self.input_serializer_class, request)
        item = services.save_item(item, actor=request.user, **values)
        return Response(self.serializer_class(item).data)

    def delete(self, request, **kwargs):
        services.delete_item(self.get_item(), actor=request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


@extend_schema_view(
    get=extend_schema(
        operation_id="admin_list_services",
        responses=AdminServiceSerializer(many=True),
    ),
    post=extend_schema(
        operation_id="create_service",
        request=ServiceInputSerializer,
        responses={201: AdminServiceSerializer},
    ),
)
class AdminServiceListView(AdminItemListView):
    model = Service
    serializer_class = AdminServiceSerializer
    input_serializer_class = ServiceInputSerializer


@extend_schema_view(
    put=extend_schema(
        operation_id="update_service",
        request=ServiceInputSerializer,
        responses=AdminServiceSerializer,
    ),
    delete=extend_schema(operation_id="delete_service", responses={204: None}),
)
class AdminServiceView(AdminItemView):
    model = Service
    serializer_class = AdminServiceSerializer
    input_serializer_class = ServiceInputSerializer


@extend_schema_view(
    get=extend_schema(
        operation_id="admin_list_faqs", responses=AdminFaqSerializer(many=True)
    ),
    post=extend_schema(
        operation_id="create_faq",
        request=FaqInputSerializer,
        responses={201: AdminFaqSerializer},
    ),
)
class AdminFaqListView(AdminItemListView):
    model = Faq
    serializer_class = AdminFaqSerializer
    input_serializer_class = FaqInputSerializer


@extend_schema_view(
    put=extend_schema(
        operation_id="update_faq",
        request=FaqInputSerializer,
        responses=AdminFaqSerializer,
    ),
    delete=extend_schema(operation_id="delete_faq", responses={204: None}),
)
class AdminFaqView(AdminItemView):
    model = Faq
    serializer_class = AdminFaqSerializer
    input_serializer_class = FaqInputSerializer


@extend_schema_view(
    post=extend_schema(
        operation_id="create_article",
        request=ArticleInputSerializer,
        responses={201: AdminArticleSerializer},
    ),
)
class AdminArticleListView(AdminItemListView):
    model = Article
    serializer_class = AdminArticleSerializer
    input_serializer_class = ArticleInputSerializer

    @extend_schema(
        operation_id="admin_list_articles",
        parameters=[PageQuerySerializer],
        responses=page_of(AdminArticleSerializer),
    )
    def get(self, request):
        query = validated_query(PageQuerySerializer, request)
        return paginated(Article.objects.all(), query, AdminArticleSerializer)


@extend_schema_view(
    put=extend_schema(
        operation_id="update_article",
        request=ArticleInputSerializer,
        responses=AdminArticleSerializer,
    ),
    delete=extend_schema(operation_id="delete_article", responses={204: None}),
)
class AdminArticleView(AdminItemView):
    model = Article
    serializer_class = AdminArticleSerializer
    input_serializer_class = ArticleInputSerializer
