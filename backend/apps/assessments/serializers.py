from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from .models import Assessment, AssessmentResult, AssessmentStatus, AssessmentType, PoseMeasurement


class PoseMeasurementSerializer(serializers.ModelSerializer):
    class Meta:
        model = PoseMeasurement
        fields = [
            "id",
            "rep_number",
            "is_valid",
            "min_knee_angle_deg",
            "min_hip_angle_deg",
            "rep_duration_ms",
            "pose_confidence",
            "rejection_reason",
            "timestamp_ms",
        ]


class AssessmentResultSerializer(serializers.ModelSerializer):
    class Meta:
        model = AssessmentResult
        fields = [
            "valid_reps",
            "invalid_reps",
            "raw_measurement",
            "measurement_unit",
            "pose_confidence_avg",
            "movement_validity_ratio",
            "measurement_quality",
            "quality_warnings",
            "scoring_methodology",
            "benchmark_version",
            "is_provisional_benchmark",
            "score",
        ]


class AssessmentSerializer(serializers.ModelSerializer):
    result = AssessmentResultSerializer(read_only=True)
    measurements = PoseMeasurementSerializer(many=True, read_only=True)
    athlete_name = serializers.CharField(source="athlete.full_name", read_only=True)
    athlete_email = serializers.EmailField(source="athlete.email", read_only=True)

    class Meta:
        model = Assessment
        fields = [
            "id",
            "athlete",
            "athlete_name",
            "athlete_email",
            "assessment_type",
            "status",
            "duration_seconds",
            "camera_source",
            "notes",
            "started_at",
            "completed_at",
            "created_at",
            "result",
            "measurements",
        ]
        read_only_fields = ["id", "athlete", "created_at"]


class SquatRepInputSerializer(serializers.Serializer):
    rep_number = serializers.IntegerField(min_value=1)
    is_valid = serializers.BooleanField()
    min_knee_angle_deg = serializers.FloatField(min_value=0, max_value=180)
    min_hip_angle_deg = serializers.FloatField(min_value=0, max_value=180)
    rep_duration_ms = serializers.IntegerField(min_value=0)
    pose_confidence = serializers.FloatField(min_value=0.0, max_value=1.0)
    rejection_reason = serializers.CharField(max_length=200, required=False, allow_blank=True, default="")
    timestamp_ms = serializers.IntegerField(min_value=0, required=False, default=0)


class SquatAssessmentSubmitSerializer(serializers.Serializer):
    duration_seconds = serializers.FloatField(min_value=0.0)
    camera_source = serializers.CharField(max_length=64, required=False, default="webcam_mediapipe")
    notes = serializers.CharField(required=False, allow_blank=True, default="")
    started_at = serializers.DateTimeField()
    completed_at = serializers.DateTimeField(required=False, allow_null=True)
    pose_confidence_avg = serializers.FloatField(min_value=0.0, max_value=1.0)
    measurement_quality = serializers.CharField(max_length=32, default="GOOD")
    quality_warnings = serializers.ListField(
        child=serializers.CharField(max_length=200),
        required=False,
        default=list,
    )
    reps = SquatRepInputSerializer(many=True)

    @transaction.atomic
    def create(self, validated_data: dict) -> Assessment:
        user = self.context["request"].user
        reps_data = validated_data.pop("reps")
        completed_at = validated_data.pop("completed_at", None) or timezone.now()

        valid_reps = sum(1 for r in reps_data if r["is_valid"])
        invalid_reps = sum(1 for r in reps_data if not r["is_valid"])
        total_reps = len(reps_data)
        validity_ratio = round(valid_reps / total_reps, 3) if total_reps > 0 else 0.0

        assessment = Assessment.objects.create(
            athlete=user,
            assessment_type=AssessmentType.SQUAT,
            status=AssessmentStatus.COMPLETED,
            duration_seconds=validated_data["duration_seconds"],
            camera_source=validated_data["camera_source"],
            notes=validated_data["notes"],
            started_at=validated_data["started_at"],
            completed_at=completed_at,
        )

        PoseMeasurement.objects.bulk_create(
            [PoseMeasurement(assessment=assessment, **rep) for rep in reps_data]
        )

        avg_min_knee = (
            round(sum(r["min_knee_angle_deg"] for r in reps_data) / total_reps, 2)
            if total_reps > 0
            else None
        )

        AssessmentResult.objects.create(
            assessment=assessment,
            valid_reps=valid_reps,
            invalid_reps=invalid_reps,
            raw_measurement={
                "total_attempts": total_reps,
                "valid_reps": valid_reps,
                "invalid_reps": invalid_reps,
                "avg_min_knee_angle_deg": avg_min_knee,
                "duration_seconds": validated_data["duration_seconds"],
            },
            measurement_unit="reps",
            pose_confidence_avg=round(validated_data["pose_confidence_avg"], 3),
            movement_validity_ratio=validity_ratio,
            measurement_quality=validated_data["measurement_quality"],
            quality_warnings=validated_data["quality_warnings"],
            scoring_methodology="squat_rep_count_with_knee_depth_validation_v1",
            benchmark_version="provisional-v1.0",
            is_provisional_benchmark=True,
            score=None,
        )

        return assessment


class GenericAssessmentSubmitSerializer(serializers.Serializer):
    assessment_type = serializers.ChoiceField(choices=AssessmentType.choices)
    duration_seconds = serializers.FloatField(min_value=0.0)
    camera_source = serializers.CharField(max_length=64, required=False, default="webcam_mediapipe")
    notes = serializers.CharField(required=False, allow_blank=True, default="")
    started_at = serializers.DateTimeField()
    completed_at = serializers.DateTimeField(required=False, allow_null=True)
    pose_confidence_avg = serializers.FloatField(min_value=0.0, max_value=1.0, default=0.0)
    measurement_quality = serializers.CharField(max_length=32, default="GOOD")
    quality_warnings = serializers.ListField(
        child=serializers.CharField(max_length=200),
        required=False,
        default=list,
    )
    valid_reps = serializers.IntegerField(min_value=0, required=False, default=0)
    invalid_reps = serializers.IntegerField(min_value=0, required=False, default=0)
    measurement_unit = serializers.CharField(max_length=32, required=False, default="reps")
    raw_measurement = serializers.JSONField(required=False, default=dict)
    scoring_methodology = serializers.CharField(max_length=120, required=False, default="")
    reps = SquatRepInputSerializer(many=True, required=False, default=list)

    @transaction.atomic
    def create(self, validated_data: dict) -> Assessment:
        user = self.context["request"].user
        reps_data = validated_data.pop("reps", [])
        completed_at = validated_data.pop("completed_at", None) or timezone.now()
        assessment_type = validated_data["assessment_type"]

        valid_reps = (
            sum(1 for r in reps_data if r["is_valid"])
            if reps_data
            else validated_data["valid_reps"]
        )
        invalid_reps = (
            sum(1 for r in reps_data if not r["is_valid"])
            if reps_data
            else validated_data["invalid_reps"]
        )
        total_attempts = valid_reps + invalid_reps
        validity_ratio = (
            round(valid_reps / total_attempts, 3) if total_attempts > 0 else 1.0
        )

        assessment = Assessment.objects.create(
            athlete=user,
            assessment_type=assessment_type,
            status=AssessmentStatus.COMPLETED,
            duration_seconds=validated_data["duration_seconds"],
            camera_source=validated_data["camera_source"],
            notes=validated_data["notes"],
            started_at=validated_data["started_at"],
            completed_at=completed_at,
        )

        if reps_data:
            PoseMeasurement.objects.bulk_create(
                [PoseMeasurement(assessment=assessment, **rep) for rep in reps_data]
            )

        methodology = validated_data["scoring_methodology"] or (
            f"{assessment_type.lower()}_measurement_v1"
        )

        AssessmentResult.objects.create(
            assessment=assessment,
            valid_reps=valid_reps,
            invalid_reps=invalid_reps,
            raw_measurement=validated_data["raw_measurement"],
            measurement_unit=validated_data["measurement_unit"],
            pose_confidence_avg=round(validated_data["pose_confidence_avg"], 3),
            movement_validity_ratio=validity_ratio,
            measurement_quality=validated_data["measurement_quality"],
            quality_warnings=validated_data["quality_warnings"],
            scoring_methodology=methodology,
            benchmark_version="provisional-v1.0",
            is_provisional_benchmark=True,
            score=None,
        )
        return assessment
