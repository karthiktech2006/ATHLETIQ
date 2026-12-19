from django.urls import path
from .views import (
    AssessmentReviewDetailView,
    CoachAthleteDetailView,
    CoachAthletesListView,
    CoachFeedbackCreateView,
    CoachOverviewView,
    VerificationDecisionView,
    VerificationQueueView,
)

urlpatterns = [
    path("overview/", CoachOverviewView.as_view(), name="coach-overview"),
    path("athletes/", CoachAthletesListView.as_view(), name="coach-athletes-list"),
    path(
        "athletes/<int:athlete_id>/",
        CoachAthleteDetailView.as_view(),
        name="coach-athlete-detail",
    ),
    path(
        "assessments/<int:assessment_id>/review/",
        AssessmentReviewDetailView.as_view(),
        name="coach-assessment-review",
    ),
    path(
        "assessments/<int:assessment_id>/feedback/",
        CoachFeedbackCreateView.as_view(),
        name="coach-feedback-create",
    ),
    path(
        "verifications/queue/",
        VerificationQueueView.as_view(),
        name="coach-verification-queue",
    ),
    path(
        "verifications/<int:assessment_id>/decide/",
        VerificationDecisionView.as_view(),
        name="coach-verification-decide",
    ),
]
