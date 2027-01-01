from django.urls import path

from . import views

urlpatterns = [
    path(
        "consultations/<uuid:consultation_id>/payment-options/",
        views.PaymentOptionsView.as_view(),
    ),
    path(
        "consultations/<uuid:consultation_id>/payments/",
        views.CreatePaymentView.as_view(),
    ),
    path("payments/", views.PaymentListView.as_view()),
    path("payments/<uuid:payment_id>/", views.PaymentView.as_view()),
    path("payments/<uuid:payment_id>/receipts/", views.SubmitReceiptView.as_view()),
    path("refunds/", views.RefundListView.as_view()),
    path("refunds/<uuid:refund_id>/", views.RefundView.as_view()),
    path(
        "refunds/<uuid:refund_id>/destination/", views.RefundDestinationView.as_view()
    ),
    path("admin/payments/", views.AdminPaymentListView.as_view()),
    path("admin/payment-settings/", views.PaymentSettingsView.as_view()),
    path("admin/receipts/", views.ReceiptListView.as_view()),
    path(
        "admin/receipts/<uuid:receipt_id>/approve/",
        views.ApproveReceiptView.as_view(),
    ),
    path("admin/receipts/<uuid:receipt_id>/reject/", views.RejectReceiptView.as_view()),
    path("admin/refunds/", views.AdminRefundListView.as_view()),
    path("admin/refunds/<uuid:refund_id>/", views.AdminRefundView.as_view()),
    path("admin/refunds/<uuid:refund_id>/approve/", views.ApproveRefundView.as_view()),
    path("admin/refunds/<uuid:refund_id>/reject/", views.RejectRefundView.as_view()),
    path(
        "admin/refunds/<uuid:refund_id>/mark-paid/", views.MarkRefundPaidView.as_view()
    ),
]
