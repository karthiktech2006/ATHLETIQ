from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from rest_framework import serializers
from rest_framework_simplejwt.tokens import RefreshToken

from apps.athletes.models import AthleteProfile
from apps.coaches.models import CoachProfile
from .models import AuditLog, User, UserRole

PUBLIC_REGISTRATION_ROLES = {UserRole.ATHLETE, UserRole.COACH}


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "full_name",
            "role",
            "phone_number",
            "preferred_language",
            "is_verified",
            "consent_accepted",
            "consent_accepted_at",
            "date_joined",
        ]
        read_only_fields = [
            "id",
            "email",
            "role",
            "is_verified",
            "consent_accepted",
            "consent_accepted_at",
            "date_joined",
        ]


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=8)
    role = serializers.ChoiceField(
        choices=[(UserRole.ATHLETE, "Athlete"), (UserRole.COACH, "Coach")],
        default=UserRole.ATHLETE,
    )
    consent_accepted = serializers.BooleanField()

    class Meta:
        model = User
        fields = [
            "email",
            "full_name",
            "password",
            "role",
            "phone_number",
            "preferred_language",
            "consent_accepted",
        ]

    def validate_password(self, value: str) -> str:
        validate_password(value)
        return value

    def validate_role(self, value: str) -> str:
        if value not in PUBLIC_REGISTRATION_ROLES:
            raise serializers.ValidationError("Invalid role for public registration.")
        return value

    def validate_consent_accepted(self, value: bool) -> bool:
        if not value:
            raise serializers.ValidationError(
                "You must accept the privacy and data processing consent to register."
            )
        return value

    @transaction.atomic
    def create(self, validated_data: dict) -> User:
        password = validated_data.pop("password")
        consent = validated_data.pop("consent_accepted")
        user = User.objects.create_user(password=password, **validated_data)
        if consent:
            user.accept_consent()
            user.save(update_fields=["consent_accepted", "consent_accepted_at"])

        if user.role == UserRole.ATHLETE:
            AthleteProfile.objects.create(user=user)
        elif user.role == UserRole.COACH:
            CoachProfile.objects.create(user=user)

        return user


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs: dict) -> dict:
        email = attrs.get("email", "").strip().lower()
        password = attrs.get("password", "")
        user = authenticate(
            request=self.context.get("request"),
            username=email,
            password=password,
        )
        if not user:
            raise serializers.ValidationError("Invalid email or password.")
        if not user.is_active:
            raise serializers.ValidationError("This account is disabled.")

        refresh = RefreshToken.for_user(user)
        return {
            "user": user,
            "access": str(refresh.access_token),
            "refresh": str(refresh),
        }


class AuditLogSerializer(serializers.ModelSerializer):
    actor_email = serializers.EmailField(source="actor.email", read_only=True, default=None)

    class Meta:
        model = AuditLog
        fields = [
            "id",
            "actor",
            "actor_email",
            "action",
            "target_type",
            "target_id",
            "metadata",
            "ip_address",
            "created_at",
        ]
