from django.urls import path
from .views import VerificationDecisionView, VerificationQueueView

urlpatterns = [
    path("verifications/queue/", VerificationQueueView.as_view(), name="coach-verification-queue"),
    path(
        "verifications/<int:assessment_id>/decide/",
        VerificationDecisionView.as_view(),
        name="coach-verification-decide",
    ),
]
