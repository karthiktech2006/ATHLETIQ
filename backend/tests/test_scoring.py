from django.utils import timezone
import pytest
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

from apps.accounts.models import User, UserRole
from apps.scoring.models import PerformanceBenchmark, SportRecommendation
from apps.scoring.services import compute_linear_score


@pytest.fixture
def api_client():
    return APIClient()


def test_linear_score_formula_bounds():
    assert compute_linear_score(0, 5, 20, 35) == 0.0
    assert compute_linear_score(5, 5, 20, 35) == 40.0
    assert compute_linear_score(20, 5, 20, 35) == 75.0
    assert compute_linear_score(35, 5, 20, 35) == 100.0
    assert compute_linear_score(50, 5, 20, 35) == 100.0


@pytest.mark.django_db
def test_squat_submission_computes_score_and_recommendations(api_client):
    athlete = User.objects.create_user(
        email="scorer@example.com",
        full_name="Ananya Das",
        password="Password123!",
        role=UserRole.ATHLETE,
    )
    api_client.force_authenticate(user=athlete)

    reps = [
        {
            "rep_number": i + 1,
            "is_valid": True,
            "min_knee_angle_deg": 90.0,
            "min_hip_angle_deg": 80.0,
            "rep_duration_ms": 1500,
            "pose_confidence": 0.92,
            "rejection_reason": "",
            "timestamp_ms": (i + 1) * 1500,
        }
        for i in range(22)
    ]

    resp = api_client.post(
        reverse("assessment-squat-submit"),
        {
            "duration_seconds": 35.0,
            "started_at": timezone.now().isoformat(),
            "pose_confidence_avg": 0.92,
            "measurement_quality": "GOOD",
            "reps": reps,
        },
        format="json",
    )
    assert resp.status_code == status.HTTP_201_CREATED
    assert resp.data["result"]["score"] is not None
    assert resp.data["result"]["score"] > 75.0
    assert resp.data["result"]["is_provisional_benchmark"] is True

    recs_resp = api_client.get(reverse("scoring-recommendations"))
    assert recs_resp.status_code == status.HTTP_200_OK
    assert recs_resp.data["count"] >= 2
    assert SportRecommendation.objects.filter(athlete=athlete).exists()


@pytest.mark.django_db
def test_only_admin_can_create_benchmarks(api_client):
    athlete = User.objects.create_user(
        email="ath_bench@example.com",
        full_name="Athlete Bench",
        password="Password123!",
        role=UserRole.ATHLETE,
    )
    admin = User.objects.create_user(
        email="admin_bench@example.com",
        full_name="Admin Bench",
        password="Password123!",
        role=UserRole.ADMIN,
    )

    payload = {
        "assessment_type": "SQUAT",
        "age_group": "U17",
        "gender": "ALL",
        "min_value": 8,
        "target_value": 22,
        "excellent_value": 38,
        "version": "provisional-v1.1",
        "is_provisional": True,
    }

    api_client.force_authenticate(user=athlete)
    assert (
        api_client.post(reverse("scoring-benchmarks"), payload, format="json").status_code
        == status.HTTP_403_FORBIDDEN
    )

    api_client.force_authenticate(user=admin)
    resp = api_client.post(reverse("scoring-benchmarks"), payload, format="json")
    assert resp.status_code == status.HTTP_201_CREATED
    assert PerformanceBenchmark.objects.filter(version="provisional-v1.1").exists()
