from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsAdminOrSuperAdmin, IsCoach
from apps.accounts.views import record_audit_event
from apps.assessments.models import Assessment, AssessmentStatus
from apps.assessments.serializers import AssessmentSerializer
from .models import CoachFeedback, CoachVerification, VerificationDecision
from .serializers import CoachVerificationSerializer, VerificationDecisionInputSerializer


class VerificationQueueView(generics.ListAPIView):
    permission_classes = [IsAuthenticated, IsCoach | IsAdminOrSuperAdmin]
    serializer_class = AssessmentSerializer

    def get_queryset(self):
        return (
            Assessment.objects.filter(
                status=AssessmentStatus.SUBMITTED_FOR_VERIFICATION
            )
            .select_related("athlete", "result")
            .prefetch_related("measurements")
        )


class VerificationDecisionView(APIView):
    permission_classes = [IsAuthenticated, IsCoach | IsAdminOrSuperAdmin]

    @transaction.atomic
    def post(self, request, assessment_id: int):
        assessment = get_object_or_404(Assessment, pk=assessment_id)
        if assessment.status != AssessmentStatus.SUBMITTED_FOR_VERIFICATION:
            return Response(
                {"detail": "Assessment is not awaiting verification."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = VerificationDecisionInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        decision = serializer.validated_data["decision"]
        reason = serializer.validated_data["reason"]
        feedback_comment = serializer.validated_data["feedback_comment"]

        verification = CoachVerification.objects.create(
            assessment=assessment,
            coach=request.user,
            decision=decision,
            reason=reason,
        )

        assessment.status = (
            AssessmentStatus.VERIFIED
            if decision == VerificationDecision.APPROVED
            else AssessmentStatus.REJECTED
        )
        assessment.save(update_fields=["status"])

        if feedback_comment.strip():
            CoachFeedback.objects.create(
                assessment=assessment,
                coach=request.user,
                comment=feedback_comment.strip(),
            )

        record_audit_event(
            request=request,
            actor=request.user,
            action=f"ASSESSMENT_{decision}",
            target_type="Assessment",
            target_id=str(assessment.id),
            metadata={"reason": reason},
        )

        return Response(
            {
                "verification": CoachVerificationSerializer(verification).data,
                "assessment": AssessmentSerializer(assessment).data,
            },
            status=status.HTTP_200_OK,
        )
