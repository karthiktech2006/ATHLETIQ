from django.conf import settings
from django.db import models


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
