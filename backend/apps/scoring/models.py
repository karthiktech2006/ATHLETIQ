from django.conf import settings
from django.db import models

from apps.assessments.models import Assessment, AssessmentType


class PerformanceBenchmark(models.Model):
    """Configurable performance benchmark with explicit provisional labeling."""

    assessment_type = models.CharField(
        max_length=24,
        choices=AssessmentType.choices,
        db_index=True,
    )
    age_group = models.CharField(max_length=24, default="OPEN")
    gender = models.CharField(max_length=24, default="ALL")
    metric_name = models.CharField(max_length=64, default="valid_reps")
    unit = models.CharField(max_length=32, default="reps")
    min_value = models.FloatField(default=5.0)
    target_value = models.FloatField(default=20.0)
    excellent_value = models.FloatField(default=35.0)
    version = models.CharField(max_length=64, default="provisional-v1.0")
    is_provisional = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True, db_index=True)
    notes = models.TextField(
        blank=True,
        default="Provisional sample benchmark for development; not an official federation standard.",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self) -> str:
        label = "Provisional" if self.is_provisional else "Official"
        return f"{self.assessment_type} ({self.age_group}/{self.gender}) [{label} {self.version}]"


class SuitabilityBand(models.TextChoices):
    HIGH_ALIGNMENT = "HIGH_ALIGNMENT", "High Alignment"
    MODERATE_ALIGNMENT = "MODERATE_ALIGNMENT", "Moderate Alignment"
    EXPLORATORY = "EXPLORATORY", "Exploratory"


class SportRecommendation(models.Model):
    """Explainable sport recommendation derived from measured assessment data."""

    athlete = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="sport_recommendations",
    )
    assessment = models.ForeignKey(
        Assessment,
        on_delete=models.CASCADE,
        related_name="recommendations",
        null=True,
        blank=True,
    )
    sport_name = models.CharField(max_length=80)
    suitability_band = models.CharField(
        max_length=24,
        choices=SuitabilityBand.choices,
        default=SuitabilityBand.EXPLORATORY,
    )
    explanation = models.TextField()
    disclaimer = models.TextField(
        default=(
            "This recommendation is based solely on measured fitness assessment metrics "
            "and is not a guarantee of competitive success or formal talent selection."
        )
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at", "sport_name"]

    def __str__(self) -> str:
        return f"{self.athlete.email} -> {self.sport_name} ({self.suitability_band})"
