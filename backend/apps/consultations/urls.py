from django.urls import include, path

from . import views

admin_consultation_urls = [
    path("", views.AdminConsultationView.as_view()),
    path("review/", views.StartReviewView.as_view()),
    path("accept/", views.AcceptConsultationView.as_view()),
    path("reject/", views.RejectConsultationView.as_view()),
    path("price/", views.SetPriceView.as_view()),
    path("complete/", views.CompleteConsultationView.as_view()),
    path("cancel/", views.AdminCancelConsultationView.as_view()),
]

urlpatterns = [
    path("methods/", views.MethodListView.as_view()),
    path("consultations/", views.ConsultationListView.as_view()),
    path("consultations/<uuid:consultation_id>/", views.ConsultationView.as_view()),
    path(
        "consultations/<uuid:consultation_id>/cancel/",
        views.CancelConsultationView.as_view(),
    ),
    path("admin/methods/<str:method_id>/", views.AdminMethodView.as_view()),
    path("admin/consultations/", views.AdminConsultationListView.as_view()),
    path(
        "admin/consultations/<uuid:consultation_id>/",
        include(admin_consultation_urls),
    ),
]
