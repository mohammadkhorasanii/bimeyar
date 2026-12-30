from drf_spectacular.utils import extend_schema_field
from rest_framework import serializers

from apps.core.api import PageQuerySerializer

from . import otp
from .identifiers import normalize_email, normalize_mobile
from .models import OTPChallenge, Role, User


class PasswordField(serializers.CharField):
    def __init__(self, **kwargs):
        super().__init__(
            write_only=True,
            trim_whitespace=False,
            style={"input_type": "password"},
            **kwargs,
        )


class RegisterSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150)
    mobile = serializers.CharField()
    email = serializers.EmailField(max_length=254)

    def validate_mobile(self, value):
        return normalize_mobile(value)

    def validate_email(self, value):
        return normalize_email(value)


class PasswordResetSerializer(serializers.Serializer):
    email = serializers.EmailField()

    def validate_email(self, value):
        return normalize_email(value)


class OTPVerifySerializer(serializers.Serializer):
    code = serializers.RegexField(r"^[0-9]{6}$")


class SetPasswordSerializer(serializers.Serializer):
    password = PasswordField(min_length=8, max_length=128)
    password_confirm = PasswordField(min_length=8, max_length=128)

    def validate(self, attrs):
        if attrs["password"] != attrs["password_confirm"]:
            raise serializers.ValidationError(
                {"password_confirm": "رمز عبور و تکرار آن یکسان نیستند."}
            )
        return attrs


class ChangePasswordSerializer(SetPasswordSerializer):
    current_password = PasswordField()

    def validate_current_password(self, value):
        if not self.context["request"].user.check_password(value):
            raise serializers.ValidationError("رمز عبور فعلی درست نیست.")
        return value


class LoginSerializer(serializers.Serializer):
    identifier = serializers.CharField()
    password = PasswordField()


class OTPChallengeSerializer(serializers.Serializer):
    expires_at = serializers.DateTimeField()
    resend_available_at = serializers.SerializerMethodField()

    @extend_schema_field(serializers.DateTimeField)
    def get_resend_available_at(self, challenge: OTPChallenge):
        return serializers.DateTimeField().to_representation(
            challenge.created_at + otp.RESEND_DELAY
        )


class OTPVerifiedSerializer(serializers.Serializer):
    password_deadline = serializers.SerializerMethodField()

    @extend_schema_field(serializers.DateTimeField)
    def get_password_deadline(self, challenge: OTPChallenge):
        return serializers.DateTimeField().to_representation(
            otp.password_deadline(challenge)
        )


class CurrentUserSerializer(serializers.ModelSerializer):
    mobile_verified = serializers.SerializerMethodField()
    roles = serializers.ListField(child=serializers.ChoiceField(choices=Role.choices))

    class Meta:
        model = User
        fields = [
            "full_name",
            "email",
            "mobile",
            "mobile_verified",
            "roles",
            "date_joined",
        ]
        read_only_fields = fields

    def get_mobile_verified(self, user) -> bool:
        # Only the email is verified for now.
        return False


class UpdateProfileSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150)


class AdminUserSerializer(serializers.ModelSerializer):
    roles = serializers.ListField(child=serializers.ChoiceField(choices=Role.choices))

    class Meta:
        model = User
        fields = [
            "id",
            "full_name",
            "email",
            "mobile",
            "is_active",
            "roles",
            "date_joined",
        ]
        read_only_fields = fields


class AdminUpdateUserSerializer(serializers.Serializer):
    is_active = serializers.BooleanField(required=False)
    roles = serializers.ListField(
        child=serializers.ChoiceField(choices=Role.choices), required=False
    )

    def validate(self, attrs):
        if not attrs:
            raise serializers.ValidationError("هیچ تغییری ارسال نشده است.")
        return attrs


class UserQuerySerializer(PageQuerySerializer):
    search = serializers.CharField(allow_blank=True, default="")
    role = serializers.ChoiceField(choices=Role.choices, required=False)
