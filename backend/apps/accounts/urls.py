from django.urls import path

from . import views

urlpatterns = [
    path("auth/csrf/", views.CSRFView.as_view()),
    path("auth/register/", views.RegisterView.as_view()),
    path("auth/register/verify/", views.RegisterVerifyView.as_view()),
    path("auth/register/password/", views.RegisterPasswordView.as_view()),
    path("auth/otp/resend/", views.OTPResendView.as_view()),
    path("auth/login/", views.LoginView.as_view()),
    path("auth/logout/", views.LogoutView.as_view()),
    path("auth/password-reset/", views.PasswordResetView.as_view()),
    path("auth/password-reset/verify/", views.PasswordResetVerifyView.as_view()),
    path("auth/password-reset/confirm/", views.PasswordResetConfirmView.as_view()),
    path("me/", views.CurrentUserView.as_view()),
    path("me/password/", views.ChangePasswordView.as_view()),
    path("admin/users/", views.AdminUserListView.as_view()),
    path("admin/users/<int:user_id>/", views.AdminUserView.as_view()),
]
