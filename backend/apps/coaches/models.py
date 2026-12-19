from django.conf import settings
from django.db import models

from apps.assessments.models import Assessment


class CoachProfile(models.Model):
    """Profile for verified and pending coaches."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="coach_profile",
    )
    specialization = models.CharField(max_length=120, blank=True)
    certification_id = models.CharField(max_length=120, blank=True)
    organization = models.CharField(max_length=150, blank=True)
    state = models.CharField(max_length=100, blank=True, db_index=True)
    district = models.CharField(max_length=100, blank=True, db_index=True)
    years_of_experience = models.PositiveIntegerField(default=0)
    is_verified_coach = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self) -> str:
        return f"CoachProfile({self.user.email})"


class VerificationDecision(models.TextChoices):
    APPROVED = "APPROVED", "Approved"
    REJECTED = "REJECTED", "Rejected"


class CoachVerification(models.Model):
    """Coach review decision on a submitted athlete assessment."""

    assessment = models.OneToOneField(
        Assessment,
        on_delete=models.CASCADE,
        related_name="verification",
    )
    coach = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="coach_verifications",
    )
    decision = models.CharField(max_length=16, choices=VerificationDecision.choices)
    reason = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"Verification({self.assessment_id}: {self.decision})"


class CoachFeedback(models.Model):
    """Structured coaching feedback attached to an assessment."""

    assessment = models.ForeignKey(
        Assessment,
        on_delete=models.CASCADE,
        related_name="coach_feedback",
    )
    coach = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="given_feedback",
    )
    comment = models.TextField()
    strengths = models.TextField(blank=True)
    areas_for_improvement = models.TextField(blank=True)
    suggested_training = models.TextField(blank=True)
    followup_recommendation = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
