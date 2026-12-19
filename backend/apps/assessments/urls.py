from django.urls import path
from .views import (
    AssessmentDetailView,
    AssessmentListView,
    RequestVerificationView,
    SquatAssessmentSubmitView,
)

urlpatterns = [
    path("", AssessmentListView.as_view(), name="assessment-list"),
    path("squat/submit/", SquatAssessmentSubmitView.as_view(), name="assessment-squat-submit"),
    path("<int:pk>/", AssessmentDetailView.as_view(), name="assessment-detail"),
    path(
        "<int:pk>/request-verification/",
        RequestVerificationView.as_view(),
        name="assessment-request-verification",
    ),
]
