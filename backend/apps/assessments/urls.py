from django.urls import path
from .views import (
    AssessmentDetailView,
    AssessmentListView,
    AssessmentSubmitView,
    RequestVerificationView,
    SquatAssessmentSubmitView,
)

urlpatterns = [
    path("", AssessmentListView.as_view(), name="assessment-list"),
    path("submit/", AssessmentSubmitView.as_view(), name="assessment-submit"),
    path("squat/submit/", SquatAssessmentSubmitView.as_view(), name="assessment-squat-submit"),
    path("<int:pk>/", AssessmentDetailView.as_view(), name="assessment-detail"),
    path(
        "<int:pk>/request-verification/",
        RequestVerificationView.as_view(),
        name="assessment-request-verification",
    ),
]
