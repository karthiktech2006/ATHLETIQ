from django.conf import settings
from django.db import models


class AssessmentType(models.TextChoices):
    SQUAT = "SQUAT", "Squat Test"
    SIT_UP = "SIT_UP", "Sit-up Test"
    VERTICAL_JUMP = "VERTICAL_JUMP", "Vertical Jump Test"
    SPRINT = "SPRINT", "Short-distance Sprint Test"


class AssessmentStatus(models.TextChoices):
    IN_PROGRESS = "IN_PROGRESS", "In Progress"
    COMPLETED = "COMPLETED", "Completed"
    SUBMITTED_FOR_VERIFICATION = "SUBMITTED_FOR_VERIFICATION", "Submitted for Verification"
    VERIFIED = "VERIFIED", "Verified"
    REJECTED = "REJECTED", "Rejected"


class Assessment(models.Model):
    """A single fitness assessment session performed by an athlete."""

    athlete = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="assessments",
    )
    assessment_type = models.CharField(
        max_length=24,
        choices=AssessmentType.choices,
        default=AssessmentType.SQUAT,
        db_index=True,
    )
    status = models.CharField(
        max_length=32,
        choices=AssessmentStatus.choices,
        default=AssessmentStatus.COMPLETED,
        db_index=True,
    )
    duration_seconds = models.FloatField(default=0.0)
    camera_source = models.CharField(max_length=64, default="webcam_mediapipe")
    notes = models.TextField(blank=True)
    started_at = models.DateTimeField()
    completed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"Assessment({self.id}, {self.assessment_type}, {self.athlete.email})"


class AssessmentResult(models.Model):
    """Explainable measurement summary for an assessment."""

    assessment = models.OneToOneField(
        Assessment,
        on_delete=models.CASCADE,
        related_name="result",
    )
    valid_reps = models.PositiveIntegerField(default=0)
    invalid_reps = models.PositiveIntegerField(default=0)
    raw_measurement = models.JSONField(default=dict)
    measurement_unit = models.CharField(max_length=32, default="reps")
    pose_confidence_avg = models.FloatField(default=0.0)
    movement_validity_ratio = models.FloatField(default=0.0)
    measurement_quality = models.CharField(max_length=32, default="GOOD")
    quality_warnings = models.JSONField(default=list, blank=True)
    scoring_methodology = models.CharField(
        max_length=120,
        default="squat_rep_count_with_knee_depth_validation_v1",
    )
    benchmark_version = models.CharField(
        max_length=64,
        default="provisional-v1.0",
    )
    is_provisional_benchmark = models.BooleanField(default=True)
    score = models.FloatField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return f"Result({self.assessment_id}: {self.valid_reps} valid {self.measurement_unit})"


class PoseMeasurement(models.Model):
    """Per-repetition pose metrics captured during an assessment."""

    assessment = models.ForeignKey(
        Assessment,
        on_delete=models.CASCADE,
        related_name="measurements",
    )
    rep_number = models.PositiveIntegerField()
    is_valid = models.BooleanField(default=True)
    min_knee_angle_deg = models.FloatField(null=True, blank=True)
    min_hip_angle_deg = models.FloatField(null=True, blank=True)
    rep_duration_ms = models.PositiveIntegerField(default=0)
    pose_confidence = models.FloatField(default=0.0)
    rejection_reason = models.CharField(max_length=200, blank=True)
    timestamp_ms = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["rep_number"]

    def __str__(self) -> str:
        return f"Rep {self.rep_number} ({'valid' if self.is_valid else 'invalid'})"
