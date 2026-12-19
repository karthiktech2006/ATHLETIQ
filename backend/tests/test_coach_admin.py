from django.utils import timezone
import pytest
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

from apps.accounts.models import AuditLog, User, UserRole
from apps.assessments.models import Assessment, AssessmentResult, AssessmentStatus


@pytest.fixture
def api_client():
    return APIClient()


@pytest.mark.django_db
def test_coach_verification_approve_and_reject_workflow(api_client):
    athlete = User.objects.create_user(
        email="ath_v@example.com",
        full_name="Meera Joshi",
        password="Password123!",
        role=UserRole.ATHLETE,
    )
    coach = User.objects.create_user(
        email="coach_v@example.com",
        full_name="Coach Vikram",
        password="Password123!",
        role=UserRole.COACH,
    )

    assessment = Assessment.objects.create(
        athlete=athlete,
        started_at=timezone.now(),
        duration_seconds=30.0,
        status=AssessmentStatus.SUBMITTED_FOR_VERIFICATION,
    )
    AssessmentResult.objects.create(
        assessment=assessment,
        valid_reps=20,
        invalid_reps=0,
        score=75.0,
    )

    # Athlete cannot access coach verification queue
    api_client.force_authenticate(user=athlete)
    assert (
        api_client.get(reverse("coach-verification-queue")).status_code
        == status.HTTP_403_FORBIDDEN
    )

    # Coach sees pending item and approves it
    api_client.force_authenticate(user=coach)
    queue_resp = api_client.get(reverse("coach-verification-queue"))
    assert queue_resp.status_code == status.HTTP_200_OK
    assert queue_resp.data["count"] == 1

    decide_url = reverse(
        "coach-verification-decide", kwargs={"assessment_id": assessment.id}
    )
    approve_resp = api_client.post(
        decide_url,
        {"decision": "APPROVED", "feedback_comment": "Great depth and control."},
        format="json",
    )
    assert approve_resp.status_code == status.HTTP_200_OK
    assert approve_resp.data["assessment"]["status"] == AssessmentStatus.VERIFIED
    assert AuditLog.objects.filter(actor=coach, action="ASSESSMENT_APPROVED").exists()


@pytest.mark.django_db
def test_coach_rejection_requires_reason(api_client):
    athlete = User.objects.create_user(
        email="ath_r@example.com",
        full_name="Athlete R",
        password="Password123!",
        role=UserRole.ATHLETE,
    )
    coach = User.objects.create_user(
        email="coach_r@example.com",
        full_name="Coach R",
        password="Password123!",
        role=UserRole.COACH,
    )
    assessment = Assessment.objects.create(
        athlete=athlete,
        started_at=timezone.now(),
        duration_seconds=20.0,
        status=AssessmentStatus.SUBMITTED_FOR_VERIFICATION,
    )

    api_client.force_authenticate(user=coach)
    decide_url = reverse(
        "coach-verification-decide", kwargs={"assessment_id": assessment.id}
    )
    resp = api_client.post(decide_url, {"decision": "REJECTED", "reason": ""}, format="json")
    assert resp.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
def test_leaderboard_and_admin_analytics_endpoints(api_client):
    athlete = User.objects.create_user(
        email="ath_l@example.com",
        full_name="Asha Rani",
        password="Password123!",
        role=UserRole.ATHLETE,
    )
    admin = User.objects.create_user(
        email="admin_l@example.com",
        full_name="Officer Sen",
        password="Password123!",
        role=UserRole.ADMIN,
    )
    assessment = Assessment.objects.create(
        athlete=athlete,
        started_at=timezone.now(),
        duration_seconds=25.0,
        status=AssessmentStatus.VERIFIED,
    )
    AssessmentResult.objects.create(
        assessment=assessment,
        valid_reps=28,
        score=88.0,
    )

    api_client.force_authenticate(user=athlete)
    lb_resp = api_client.get(reverse("leaderboard-list"))
    assert lb_resp.status_code == status.HTTP_200_OK
    assert lb_resp.data["count"] == 1
    assert lb_resp.data["results"][0]["athlete_name"] == "Asha Rani"

    # Athlete blocked from admin analytics
    assert (
        api_client.get(reverse("analytics-overview")).status_code
        == status.HTTP_403_FORBIDDEN
    )

    api_client.force_authenticate(user=admin)
    analytics_resp = api_client.get(reverse("analytics-overview"))
    assert analytics_resp.status_code == status.HTTP_200_OK
    assert analytics_resp.data["total_athletes"] >= 1
    assert analytics_resp.data["completed_assessments"] >= 1
