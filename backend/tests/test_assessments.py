from django.utils import timezone
import pytest
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

from apps.accounts.models import AuditLog, User, UserRole
from apps.assessments.models import Assessment, AssessmentStatus, PoseMeasurement


@pytest.fixture
def api_client():
    return APIClient()


@pytest.mark.django_db
def test_athlete_can_submit_squat_assessment_and_request_verification(api_client):
    athlete = User.objects.create_user(
        email="squatter@example.com",
        full_name="Rohan Verma",
        password="Password123!",
        role=UserRole.ATHLETE,
    )
    api_client.force_authenticate(user=athlete)

    submit_url = reverse("assessment-squat-submit")
    payload = {
        "duration_seconds": 32.5,
        "camera_source": "webcam_mediapipe",
        "started_at": timezone.now().isoformat(),
        "pose_confidence_avg": 0.91,
        "measurement_quality": "GOOD",
        "quality_warnings": [],
        "reps": [
            {
                "rep_number": 1,
                "is_valid": True,
                "min_knee_angle_deg": 88.4,
                "min_hip_angle_deg": 76.2,
                "rep_duration_ms": 1850,
                "pose_confidence": 0.93,
                "rejection_reason": "",
                "timestamp_ms": 2100,
            },
            {
                "rep_number": 2,
                "is_valid": False,
                "min_knee_angle_deg": 124.0,
                "min_hip_angle_deg": 112.0,
                "rep_duration_ms": 1100,
                "pose_confidence": 0.89,
                "rejection_reason": "Insufficient squat depth",
                "timestamp_ms": 4200,
            },
        ],
    }

    resp = api_client.post(submit_url, payload, format="json")
    assert resp.status_code == status.HTTP_201_CREATED
    assert resp.data["result"]["valid_reps"] == 1
    assert resp.data["result"]["invalid_reps"] == 1
    assert resp.data["result"]["is_provisional_benchmark"] is True
    assert len(resp.data["measurements"]) == 2

    assessment_id = resp.data["id"]
    assert Assessment.objects.filter(id=assessment_id, athlete=athlete).exists()
    assert PoseMeasurement.objects.filter(assessment_id=assessment_id).count() == 2
    assert AuditLog.objects.filter(actor=athlete, action="ASSESSMENT_COMPLETED").exists()

    verify_url = reverse("assessment-request-verification", kwargs={"pk": assessment_id})
    verify_resp = api_client.post(verify_url)
    assert verify_resp.status_code == status.HTTP_200_OK
    assert verify_resp.data["status"] == AssessmentStatus.SUBMITTED_FOR_VERIFICATION


@pytest.mark.django_db
def test_athlete_cannot_access_other_athlete_assessment(api_client):
    athlete1 = User.objects.create_user(
        email="a1@example.com",
        full_name="Athlete One",
        password="Password123!",
        role=UserRole.ATHLETE,
    )
    athlete2 = User.objects.create_user(
        email="a2@example.com",
        full_name="Athlete Two",
        password="Password123!",
        role=UserRole.ATHLETE,
    )
    assessment = Assessment.objects.create(
        athlete=athlete1,
        started_at=timezone.now(),
        duration_seconds=10.0,
    )

    api_client.force_authenticate(user=athlete2)
    detail_url = reverse("assessment-detail", kwargs={"pk": assessment.id})
    resp = api_client.get(detail_url)
    assert resp.status_code == status.HTTP_404_NOT_FOUND


@pytest.mark.django_db
def test_generic_submit_supports_situp_jump_and_sprint(api_client):
    athlete = User.objects.create_user(
        email="multi@example.com",
        full_name="Kiran Patel",
        password="Password123!",
        role=UserRole.ATHLETE,
    )
    api_client.force_authenticate(user=athlete)
    submit_url = reverse("assessment-submit")

    situp_resp = api_client.post(
        submit_url,
        {
            "assessment_type": "SIT_UP",
            "duration_seconds": 40.0,
            "started_at": timezone.now().isoformat(),
            "pose_confidence_avg": 0.9,
            "valid_reps": 24,
            "invalid_reps": 1,
            "measurement_unit": "reps",
            "raw_measurement": {"valid_reps": 24},
        },
        format="json",
    )
    assert situp_resp.status_code == status.HTTP_201_CREATED
    assert situp_resp.data["result"]["score"] is not None

    jump_resp = api_client.post(
        submit_url,
        {
            "assessment_type": "VERTICAL_JUMP",
            "duration_seconds": 15.0,
            "started_at": timezone.now().isoformat(),
            "pose_confidence_avg": 0.88,
            "valid_reps": 3,
            "measurement_unit": "cm (approx)",
            "raw_measurement": {
                "best_estimated_cm": 42.5,
                "is_monocular_approximation": True,
            },
        },
        format="json",
    )
    assert jump_resp.status_code == status.HTTP_201_CREATED
    assert jump_resp.data["result"]["score"] > 75.0

    sprint_resp = api_client.post(
        submit_url,
        {
            "assessment_type": "SPRINT",
            "duration_seconds": 4.6,
            "camera_source": "calibrated_sprint_timer",
            "started_at": timezone.now().isoformat(),
            "pose_confidence_avg": 1.0,
            "valid_reps": 1,
            "measurement_unit": "m/s",
            "raw_measurement": {
                "distance_meters": 30,
                "elapsed_seconds": 4.6,
                "avg_speed_mps": 6.52,
            },
        },
        format="json",
    )
    assert sprint_resp.status_code == status.HTTP_201_CREATED
    assert sprint_resp.data["result"]["score"] is not None

