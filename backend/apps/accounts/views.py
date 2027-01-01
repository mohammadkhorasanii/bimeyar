from django.contrib.auth import authenticate, login, logout, update_session_auth_hash
from django.middleware.csrf import get_token
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.api import (
    PublicView,
    page_of,
    paginated,
    validated,
    validated_query,
)

from . import services
from .models import Role
from .permissions import has_role
from .serializers import (
    AdminUpdateUserSerializer,
    AdminUserSerializer,
    ChangePasswordSerializer,
    CurrentUserSerializer,
    LoginSerializer,
    OTPChallengeSerializer,
    OTPVerifiedSerializer,
    OTPVerifySerializer,
    PasswordResetSerializer,
    RegisterSerializer,
    SetPasswordSerializer,
    UpdateProfileSerializer,
    UserQuerySerializer,
)
from .throttles import (
    LoginAccountThrottle,
    LoginIPThrottle,
    OTPSendIPThrottle,
    PasswordChangeThrottle,
)


class CSRFView(PublicView):
    @extend_schema(operation_id="get_csrf_cookie", responses={204: None})
    def get(self, request):
        get_token(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class RegisterView(PublicView):
    throttle_classes = [OTPSendIPThrottle]

    @extend_schema(
        operation_id="start_registration",
        request=RegisterSerializer,
        responses={202: OTPChallengeSerializer},
    )
    def post(self, request):
        data = validated(RegisterSerializer, request)
        challenge = services.start_registration(request, **data)
        return Response(
            OTPChallengeSerializer(challenge).data, status=status.HTTP_202_ACCEPTED
        )


class RegisterVerifyView(PublicView):
    @extend_schema(
        operation_id="verify_registration",
        request=OTPVerifySerializer,
        responses=OTPVerifiedSerializer,
    )
    def post(self, request):
        data = validated(OTPVerifySerializer, request)
        challenge = services.verify_registration(request, **data)
        return Response(OTPVerifiedSerializer(challenge).data)


class RegisterPasswordView(PublicView):
    @extend_schema(
        operation_id="complete_registration",
        request=SetPasswordSerializer,
        responses={201: CurrentUserSerializer},
    )
    def post(self, request):
        data = validated(SetPasswordSerializer, request)
        user = services.complete_registration(request, password=data["password"])
        login(request, user)
        return Response(
            CurrentUserSerializer(user).data, status=status.HTTP_201_CREATED
        )


class OTPResendView(PublicView):
    throttle_classes = [OTPSendIPThrottle]

    @extend_schema(
        operation_id="resend_otp",
        request=None,
        responses={202: OTPChallengeSerializer},
    )
    def post(self, request):
        challenge = services.resend_code(request)
        return Response(
            OTPChallengeSerializer(challenge).data, status=status.HTTP_202_ACCEPTED
        )


class LoginView(PublicView):
    throttle_classes = [LoginIPThrottle, LoginAccountThrottle]

    @extend_schema(
        operation_id="login", request=LoginSerializer, responses=CurrentUserSerializer
    )
    def post(self, request):
        data = validated(LoginSerializer, request)
        user = authenticate(
            request, username=data["identifier"], password=data["password"]
        )
        if user is None:
            raise AuthenticationFailed(
                "ایمیل، شماره موبایل یا رمز عبور درست نیست.",
                code="invalid_credentials",
            )
        login(request, user)
        return Response(CurrentUserSerializer(user).data)


class LogoutView(APIView):
    @extend_schema(operation_id="logout", request=None, responses={204: None})
    def post(self, request):
        logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class PasswordResetView(PublicView):
    throttle_classes = [OTPSendIPThrottle]

    @extend_schema(
        operation_id="start_password_reset",
        request=PasswordResetSerializer,
        responses={202: OTPChallengeSerializer},
    )
    def post(self, request):
        data = validated(PasswordResetSerializer, request)
        challenge = services.start_password_reset(request, **data)
        return Response(
            OTPChallengeSerializer(challenge).data, status=status.HTTP_202_ACCEPTED
        )


class PasswordResetVerifyView(PublicView):
    @extend_schema(
        operation_id="verify_password_reset",
        request=OTPVerifySerializer,
        responses=OTPVerifiedSerializer,
    )
    def post(self, request):
        data = validated(OTPVerifySerializer, request)
        challenge = services.verify_password_reset(request, **data)
        return Response(OTPVerifiedSerializer(challenge).data)


class PasswordResetConfirmView(PublicView):
    @extend_schema(
        operation_id="complete_password_reset",
        request=SetPasswordSerializer,
        responses={204: None},
    )
    def post(self, request):
        data = validated(SetPasswordSerializer, request)
        services.complete_password_reset(request, password=data["password"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class CurrentUserView(APIView):
    @extend_schema(operation_id="get_current_user", responses=CurrentUserSerializer)
    def get(self, request):
        return Response(CurrentUserSerializer(request.user).data)

    @extend_schema(
        operation_id="update_current_user",
        request=UpdateProfileSerializer,
        responses=CurrentUserSerializer,
    )
    def patch(self, request):
        data = validated(UpdateProfileSerializer, request)
        request.user.full_name = data["full_name"]
        request.user.save(update_fields=["full_name"])
        return Response(CurrentUserSerializer(request.user).data)


class ChangePasswordView(APIView):
    throttle_classes = [PasswordChangeThrottle]

    @extend_schema(
        operation_id="change_password",
        request=ChangePasswordSerializer,
        responses={204: None},
    )
    def post(self, request):
        data = validated(ChangePasswordSerializer, request)
        services.set_password(request.user, data["password"])
        # Keep this session; the others no longer match the password.
        update_session_auth_hash(request, request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminUserListView(APIView):
    permission_classes = [has_role(Role.ADMIN)]

    @extend_schema(
        operation_id="admin_list_users",
        parameters=[UserQuerySerializer],
        responses=page_of(AdminUserSerializer),
    )
    def get(self, request):
        query = validated_query(UserQuerySerializer, request)
        users = services.find_users(search=query["search"], role=query.get("role"))
        return paginated(users, query, AdminUserSerializer)


class AdminUserView(APIView):
    permission_classes = [has_role(Role.ADMIN)]

    @extend_schema(operation_id="admin_get_user", responses=AdminUserSerializer)
    def get(self, request, user_id):
        return Response(AdminUserSerializer(services.get_user(user_id)).data)

    @extend_schema(
        operation_id="admin_update_user",
        request=AdminUpdateUserSerializer,
        responses=AdminUserSerializer,
    )
    def patch(self, request, user_id):
        user = services.get_user(user_id)
        changes = validated(AdminUpdateUserSerializer, request)
        user = services.update_user(user, actor=request.user, **changes)
        if user == request.user:
            # The change ended every session of this account except this one.
            update_session_auth_hash(request, user)
        return Response(AdminUserSerializer(user).data)
