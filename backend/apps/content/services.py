from django.db import IntegrityError, transaction

from apps.core import audit
from apps.core.exceptions import Conflict

from .models import Article, Site


def get_site():
    return Site.objects.get()


@transaction.atomic
def save_item(item, *, actor, **values):
    """Create or update a service, question or article."""
    verb = "created" if item.pk is None else "updated"
    for name, value in values.items():
        setattr(item, name, value)
    try:
        with transaction.atomic():
            item.save()
    except IntegrityError:
        same_slug = Article.objects.exclude(pk=item.pk).filter(slug=values.get("slug"))
        if not same_slug.exists():
            raise
        raise Conflict(
            "slug_taken", "مقاله دیگری با این نشانی وجود دارد."
        ) from None
    _record(actor, verb, item)
    return item


@transaction.atomic
def delete_item(item, *, actor):
    _record(actor, "deleted", item)
    item.delete()


def _record(actor, verb, item):
    audit.record(actor, f"{item._meta.model_name}.{verb}", item, title=str(item))
