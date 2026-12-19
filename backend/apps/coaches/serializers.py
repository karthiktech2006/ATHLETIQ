from rest_framework import serializers
from .models import CoachFeedback, CoachVerification, VerificationDecision


class VerificationDecisionInputSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=VerificationDecision.choices)
    reason = serializers.CharField(required=False, allow_blank=True, default="")
    feedback_comment = serializers.CharField(required=False, allow_blank=True, default="")

    def validate(self, attrs: dict) -> dict:
        if attrs["decision"] == VerificationDecision.REJECTED and not attrs["reason"].strip():
            raise serializers.ValidationError(
                "A rejection reason is required when rejecting an assessment."
            )
        return attrs


class CoachVerificationSerializer(serializers.ModelSerializer):
    coach_name = serializers.CharField(source="coach.full_name", read_only=True)

    class Meta:
        model = CoachVerification
        fields = ["id", "assessment", "coach", "coach_name", "decision", "reason", "created_at"]


class CoachFeedbackSerializer(serializers.ModelSerializer):
    coach_name = serializers.CharField(source="coach.full_name", read_only=True)

    class Meta:
        model = CoachFeedback
        fields = ["id", "assessment", "coach", "coach_name", "comment", "created_at"]
