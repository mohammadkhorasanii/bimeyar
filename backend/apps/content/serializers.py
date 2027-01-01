from rest_framework import serializers

from .html import has_text, sanitize
from .models import Article, Faq, Service, Site


class ContactInfoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Site
        fields = ["phone", "email", "address", "hours"]
        extra_kwargs = {
            name: {"required": True, "allow_null": True, "allow_blank": True}
            for name in fields
        }

    def validate(self, attrs):
        return {name: value or "" for name, value in attrs.items()}

    def to_representation(self, site):
        data = super().to_representation(site)
        return {name: value or None for name, value in data.items()}


class SiteSerializer(serializers.ModelSerializer):
    contact = ContactInfoSerializer(source="*")

    class Meta:
        model = Site
        fields = ["brand_name", "consultant_bio", "contact"]

    def update(self, site, validated_data):
        for name, value in validated_data.items():
            setattr(site, name, value)
        site.save()
        return site


class ServiceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Service
        fields = ["id", "title", "description"]


class ServiceInputSerializer(serializers.ModelSerializer):
    class Meta:
        model = Service
        fields = ["title", "description", "position"]


class AdminServiceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Service
        fields = ["id", "title", "description", "position"]


class FaqSerializer(serializers.ModelSerializer):
    class Meta:
        model = Faq
        fields = ["id", "question", "answer"]


class FaqInputSerializer(serializers.ModelSerializer):
    class Meta:
        model = Faq
        fields = ["question", "answer", "position"]


class AdminFaqSerializer(serializers.ModelSerializer):
    class Meta:
        model = Faq
        fields = ["id", "question", "answer", "position"]


class LegalSourceSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=300)
    url = serializers.URLField(max_length=500, allow_null=True)


class ArticleSummarySerializer(serializers.ModelSerializer):
    legal_source = LegalSourceSerializer(allow_null=True)

    class Meta:
        model = Article
        fields = ["slug", "title", "summary", "updated_at", "legal_source"]


class ArticleSerializer(ArticleSummarySerializer):
    class Meta(ArticleSummarySerializer.Meta):
        fields = [*ArticleSummarySerializer.Meta.fields, "body_html"]


class ArticleInputSerializer(serializers.Serializer):
    slug = serializers.RegexField(r"^[a-z0-9]+(-[a-z0-9]+)*\Z", max_length=100)
    title = serializers.CharField(max_length=200)
    summary = serializers.CharField(max_length=500)
    body_html = serializers.CharField(max_length=100_000)
    legal_source = LegalSourceSerializer(allow_null=True)
    is_published = serializers.BooleanField()

    def validate_body_html(self, value):
        clean = sanitize(value)
        if not has_text(clean):
            raise serializers.ValidationError("متن مقاله خالی است.")
        return clean

    def validate(self, attrs):
        if attrs["is_published"] and attrs["legal_source"] is None:
            raise serializers.ValidationError(
                {"legal_source": "برای انتشار، منبع قانونی را وارد کنید."}
            )
        source = attrs.pop("legal_source") or {"title": "", "url": ""}
        return {
            **attrs,
            "legal_source_title": source["title"],
            "legal_source_url": source["url"] or "",
        }


class AdminArticleSerializer(serializers.ModelSerializer):
    legal_source = LegalSourceSerializer(allow_null=True)

    class Meta:
        model = Article
        fields = [
            "id",
            "slug",
            "title",
            "summary",
            "body_html",
            "legal_source",
            "is_published",
            "updated_at",
        ]
        read_only_fields = fields
