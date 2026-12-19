from rest_framework import serializers
from .models import AthleteProfile


class AthleteProfileSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source="user.email", read_only=True)
    full_name = serializers.CharField(source="user.full_name", read_only=True)
    profile_completion_percent = serializers.IntegerField(read_only=True)

    class Meta:
        model = AthleteProfile
        fields = [
            "id",
            "email",
            "full_name",
            "date_of_birth",
            "gender",
            "height_cm",
            "weight_kg",
            "state",
            "district",
            "village_or_city",
            "primary_sport_interest",
            "secondary_sports",
            "is_minor",
            "guardian_name",
            "guardian_contact",
            "guardian_consent",
            "profile_completion_percent",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def validate(self, attrs: dict) -> dict:
        is_minor = attrs.get("is_minor", getattr(self.instance, "is_minor", False))
        if is_minor:
            guardian_name = attrs.get("guardian_name", getattr(self.instance, "guardian_name", ""))
            guardian_consent = attrs.get("guardian_consent", getattr(self.instance, "guardian_consent", False))
            if not guardian_name or not guardian_consent:
                raise serializers.ValidationError(
                    "Guardian name and guardian consent are required for minor athletes."
                )
        return attrs
