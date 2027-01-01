import pytest

from apps.accounts.tests.helpers import error_code
from apps.content.html import sanitize
from apps.core.models import AuditLog

ARTICLE = {
    "slug": "contract-clearance",
    "title": "مفاصاحساب",
    "summary": "خلاصه",
    "body_html": "<p>متن</p>",
    "legal_source": {"title": "ماده ۳۸", "url": "https://example.com/38"},
    "is_published": True,
}
SITE = {
    "brand_name": "نام",
    "consultant_bio": "معرفی",
    "contact": {"phone": "021", "email": None, "address": "", "hours": None},
}
SERVICE = {"title": "عنوان", "description": "شرح", "position": 0}
FAQ = {"question": "پرسش", "answer": "پاسخ", "position": 0}


def test_initial_content_has_no_invented_contact_details(api, db):
    assert set(api.get("/api/v1/site/").json()["contact"].values()) == {None}
    assert len(api.get("/api/v1/services/").json()) == 6
    assert len(api.get("/api/v1/faqs/").json()) == 5
    assert api.get("/api/v1/articles/").json()["count"] == 0


def test_update_site(api, admin_api):
    response = admin_api.put("/api/v1/admin/site/", SITE)

    assert response.status_code == 200
    site = api.get("/api/v1/site/").json()
    assert site == response.json()
    assert site["contact"] == {
        "phone": "021",
        "email": None,
        "address": None,
        "hours": None,
    }


@pytest.mark.parametrize(
    "change", [{"brand_name": ""}, {"contact": {"phone": "1"}}, {"contact": None}]
)
def test_site_validation(admin_api, change):
    response = admin_api.put("/api/v1/admin/site/", {**SITE, **change})
    assert response.status_code == 400


@pytest.mark.parametrize(("kind", "data"), [("services", SERVICE), ("faqs", FAQ)])
def test_manage_items(api, admin_api, kind, data):
    path = f"/api/v1/admin/{kind}/"
    item = admin_api.post(path, data)
    assert item.status_code == 201
    item_path = f"{path}{item.json()['id']}/"
    # The lowest position comes first; ties keep the order of creation.
    assert api.get(f"/api/v1/{kind}/").json()[1]["id"] == item.json()["id"]
    assert admin_api.get(path).json()[1] == item.json()

    assert admin_api.put(item_path, {**data, "position": 99}).status_code == 200
    assert api.get(f"/api/v1/{kind}/").json()[-1]["id"] == item.json()["id"]
    assert admin_api.put(item_path, {"position": 1}).status_code == 400
    assert admin_api.put(item_path, {**data, "position": -1}).status_code == 400

    assert admin_api.delete(item_path).status_code == 204
    assert admin_api.delete(item_path).status_code == 404
    verbs = [log.action.split(".")[1] for log in AuditLog.objects.all()]
    assert verbs == ["deleted", "updated", "created"]


def test_only_admins_manage_content(api, client_api, consultant_api):
    for kind in ("services", "faqs", "articles"):
        path = f"/api/v1/admin/{kind}/"
        assert api.get(path).status_code == 401
        for client in (client_api, consultant_api):
            assert client.get(path).status_code == 403
            assert client.post(path, {}).status_code == 403
            assert client.put(f"{path}1/", {}).status_code == 403
            assert client.delete(f"{path}1/").status_code == 403
    assert consultant_api.put("/api/v1/admin/site/", SITE).status_code == 403


def test_publish_article(api, admin_api):
    draft = {**ARTICLE, "is_published": False, "legal_source": None}
    article = admin_api.post("/api/v1/admin/articles/", draft).json()
    public = f"/api/v1/articles/{ARTICLE['slug']}/"
    assert article["legal_source"] is None
    assert api.get(public).status_code == 404
    assert api.get("/api/v1/articles/").json()["count"] == 0
    assert admin_api.get("/api/v1/admin/articles/").json()["count"] == 1

    path = f"/api/v1/admin/articles/{article['id']}/"
    assert admin_api.put(path, ARTICLE).status_code == 200

    assert api.get(public).json()["legal_source"] == ARTICLE["legal_source"]
    assert api.get("/api/v1/articles/").json()["count"] == 1
    assert admin_api.delete(path).status_code == 204
    assert api.get(public).status_code == 404


@pytest.mark.parametrize(
    ("change", "field"),
    [
        ({"legal_source": None}, "legal_source"),
        ({"legal_source": {"title": "x", "url": "javascript:x"}}, "legal_source.url"),
        ({"slug": "Bad Slug"}, "slug"),
        ({"body_html": "<script>alert(1)</script>"}, "body_html"),
        ({"body_html": "<p>&nbsp;</p>"}, "body_html"),
    ],
)
def test_article_validation(admin_api, change, field):
    response = admin_api.post("/api/v1/admin/articles/", {**ARTICLE, **change})

    assert response.status_code == 400
    assert field in response.json()["error"]["fields"]


def test_slug_is_unique(admin_api):
    path = "/api/v1/admin/articles/"
    admin_api.post(path, ARTICLE)
    other = admin_api.post(path, {**ARTICLE, "slug": "other"}).json()

    for response in (
        admin_api.post(path, ARTICLE),
        admin_api.put(f"{path}{other['id']}/", ARTICLE),
    ):
        assert response.status_code == 409
        assert error_code(response) == "slug_taken"


@pytest.mark.parametrize(
    ("dirty", "clean"),
    [
        ("<p onclick='x()'>a</p>", "<p>a</p>"),
        ("<p>a<script>x()</script></p>", "<p>a</p>"),
        ("<img src=x onerror=x()>a", "a"),
        ("<iframe src='https://x'></iframe>a", "a"),
        ("<p style='position:fixed'>a</p>", "<p>a</p>"),
        (
            "<a href='javascript:x()'>a</a>",
            '<a rel="noopener noreferrer">a</a>',
        ),
        (
            "<a href='https://x.ir'>a</a>",
            '<a href="https://x.ir" rel="noopener noreferrer">a</a>',
        ),
    ],
)
def test_sanitize(dirty, clean):
    assert sanitize(dirty) == clean
