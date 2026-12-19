from django.conf import settings
from django.db import models


class GenderChoices(models.TextChoices):
    MALE = "MALE", "Male"
    FEMALE = "FEMALE", "Female"
    OTHER = "OTHER", "Other"
    PREFER_NOT_TO_SAY = "PREFER_NOT_TO_SAY", "Prefer not to say"


class AthleteProfile(models.Model):
    """Profile for athletes including demographics, sports interests, and minor consent."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="athlete_profile",
    )
    date_of_birth = models.DateField(null=True, blank=True)
    gender = models.CharField(
        max_length=24,
        choices=GenderChoices.choices,
        blank=True,
    )
    height_cm = models.FloatField(null=True, blank=True)
    weight_kg = models.FloatField(null=True, blank=True)
    state = models.CharField(max_length=100, blank=True, db_index=True)
    district = models.CharField(max_length=100, blank=True, db_index=True)
    village_or_city = models.CharField(max_length=120, blank=True)
    primary_sport_interest = models.CharField(max_length=80, blank=True)
    secondary_sports = models.JSONField(default=list, blank=True)

    # Minor / Guardian consent
    is_minor = models.BooleanField(default=False)
    guardian_name = models.CharField(max_length=150, blank=True)
    guardian_contact = models.CharField(max_length=20, blank=True)
    guardian_consent = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self) -> str:
        return f"AthleteProfile({self.user.email})"

    @property
    def profile_completion_percent(self) -> int:
        fields = [
            self.date_of_birth,
            self.gender,
            self.height_cm,
            self.weight_kg,
            self.state,
            self.district,
            self.primary_sport_interest,
        ]
        completed = sum(1 for value in fields if value not in (None, ""))
        return int(round((completed / len(fields)) * 100))
