import pytest
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

from apps.accounts.models import AuditLog, User, UserRole
from apps.athletes.models import AthleteProfile
from apps.coaches.models import CoachProfile


@pytest.fixture
def api_client():
    return APIClient()


@pytest.mark.django_db
def test_athlete_registration_creates_profile_and_audit_log(api_client):
    url = reverse("auth-register")
    payload = {
        "email": "athlete1@example.com",
        "full_name": "Aarav Sharma",
        "password": "StrongPassword123!",
        "role": UserRole.ATHLETE,
        "preferred_language": "hi",
        "consent_accepted": True,
    }
    response = api_client.post(url, payload, format="json")
    assert response.status_code == status.HTTP_201_CREATED
    assert "access" in response.data
    assert "refresh" in response.data
    assert response.data["user"]["role"] == UserRole.ATHLETE

    user = User.objects.get(email="athlete1@example.com")
    assert user.consent_accepted is True
    assert AthleteProfile.objects.filter(user=user).exists()
    assert AuditLog.objects.filter(actor=user, action="USER_REGISTERED").exists()


@pytest.mark.django_db
def test_public_registration_rejects_admin_role(api_client):
    url = reverse("auth-register")
    payload = {
        "email": "hacker@example.com",
        "full_name": "Unauthorized Admin",
        "password": "StrongPassword123!",
        "role": UserRole.ADMIN,
        "consent_accepted": True,
    }
    response = api_client.post(url, payload, format="json")
    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert not User.objects.filter(email="hacker@example.com").exists()


@pytest.mark.django_db
def test_registration_requires_consent(api_client):
    url = reverse("auth-register")
    payload = {
        "email": "noconsent@example.com",
        "full_name": "No Consent",
        "password": "StrongPassword123!",
        "role": UserRole.ATHLETE,
        "consent_accepted": False,
    }
    response = api_client.post(url, payload, format="json")
    assert response.status_code == status.HTTP_400_BAD_REQUEST


@pytest.mark.django_db
def test_coach_registration_and_login_flow(api_client):
    register_url = reverse("auth-register")
    api_client.post(
        register_url,
        {
            "email": "coach1@example.com",
            "full_name": "Coach Meera",
            "password": "CoachPassword123!",
            "role": UserRole.COACH,
            "consent_accepted": True,
        },
        format="json",
    )
    user = User.objects.get(email="coach1@example.com")
    assert CoachProfile.objects.filter(user=user).exists()

    login_url = reverse("auth-login")
    login_resp = api_client.post(
        login_url,
        {"email": "coach1@example.com", "password": "CoachPassword123!"},
        format="json",
    )
    assert login_resp.status_code == status.HTTP_200_OK
    assert "access" in login_resp.data
    assert AuditLog.objects.filter(actor=user, action="USER_LOGIN").exists()


@pytest.mark.django_db
def test_rbac_blocks_athlete_from_audit_logs_and_directory(api_client):
    athlete = User.objects.create_user(
        email="ath@example.com",
        full_name="Athlete One",
        password="Password123!",
        role=UserRole.ATHLETE,
    )
    api_client.force_authenticate(user=athlete)

    audit_resp = api_client.get(reverse("auth-audit-logs"))
    assert audit_resp.status_code == status.HTTP_403_FORBIDDEN

    dir_resp = api_client.get(reverse("athlete-directory"))
    assert dir_resp.status_code == status.HTTP_403_FORBIDDEN


@pytest.mark.django_db
def test_admin_can_view_audit_logs(api_client):
    admin_user = User.objects.create_user(
        email="admin@example.com",
        full_name="Officer Rao",
        password="Password123!",
        role=UserRole.ADMIN,
    )
    api_client.force_authenticate(user=admin_user)
    resp = api_client.get(reverse("auth-audit-logs"))
    assert resp.status_code == status.HTTP_200_OK
