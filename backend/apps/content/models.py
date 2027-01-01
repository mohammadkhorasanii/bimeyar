from django.db import models


class Site(models.Model):
    """The single row of public information about the business."""

    brand_name = models.CharField(max_length=100)
    consultant_bio = models.TextField(max_length=3000)
    # Empty contact details are not known yet.
    phone = models.CharField(max_length=30, blank=True)
    email = models.EmailField(blank=True)
    address = models.CharField(max_length=500, blank=True)
    hours = models.CharField(max_length=200, blank=True)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=models.Q(id=1), name="site_single_row")
        ]

    def __str__(self):
        return self.brand_name


class Service(models.Model):
    title = models.CharField(max_length=150)
    description = models.CharField(max_length=500)
    position = models.PositiveIntegerField()

    class Meta:
        ordering = ["position", "id"]

    def __str__(self):
        return self.title


class Faq(models.Model):
    question = models.CharField(max_length=300)
    answer = models.TextField(max_length=3000)
    position = models.PositiveIntegerField()

    class Meta:
        ordering = ["position", "id"]

    def __str__(self):
        return self.question


class Article(models.Model):
    slug = models.CharField(max_length=100, unique=True)
    title = models.CharField(max_length=200)
    summary = models.CharField(max_length=500)
    body_html = models.TextField()
    # The law, circular or regulation the article relies on.
    legal_source_title = models.CharField(max_length=300, blank=True)
    legal_source_url = models.URLField(max_length=500, blank=True)
    is_published = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at", "-id"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(is_published=False)
                | ~models.Q(legal_source_title=""),
                name="article_published_with_source",
            )
        ]

    def __str__(self):
        return self.title

    @property
    def legal_source(self):
        if not self.legal_source_title:
            return None
        return {"title": self.legal_source_title, "url": self.legal_source_url or None}
