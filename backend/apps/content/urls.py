from django.urls import path

from . import views

urlpatterns = [
    path("site/", views.SiteView.as_view()),
    path("services/", views.ServiceListView.as_view()),
    path("faqs/", views.FaqListView.as_view()),
    path("articles/", views.ArticleListView.as_view()),
    path("articles/<str:slug>/", views.ArticleView.as_view()),
    path("admin/site/", views.AdminSiteView.as_view()),
    path("admin/services/", views.AdminServiceListView.as_view()),
    path("admin/services/<int:service_id>/", views.AdminServiceView.as_view()),
    path("admin/faqs/", views.AdminFaqListView.as_view()),
    path("admin/faqs/<int:faq_id>/", views.AdminFaqView.as_view()),
    path("admin/articles/", views.AdminArticleListView.as_view()),
    path("admin/articles/<int:article_id>/", views.AdminArticleView.as_view()),
]
