from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import UserRole
from apps.accounts.permissions import IsAthlete
from apps.accounts.views import record_audit_event
from apps.scoring.services import evaluate_assessment, evaluate_squat_assessment
from .models import Assessment, AssessmentStatus
from .serializers import (
    AssessmentSerializer,
    GenericAssessmentSubmitSerializer,
    SquatAssessmentSubmitSerializer,
)


class AssessmentListView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = AssessmentSerializer
    filterset_fields = ["assessment_type", "status"]

    def get_queryset(self):
        qs = Assessment.objects.select_related("athlete", "result").prefetch_related(
            "measurements"
        )
        if self.request.user.role == UserRole.ATHLETE:
            return qs.filter(athlete=self.request.user)
        return qs


class AssessmentDetailView(generics.RetrieveAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = AssessmentSerializer

    def get_queryset(self):
        qs = Assessment.objects.select_related("athlete", "result").prefetch_related(
            "measurements"
        )
        if self.request.user.role == UserRole.ATHLETE:
            return qs.filter(athlete=self.request.user)
        return qs


class SquatAssessmentSubmitView(APIView):
    permission_classes = [IsAuthenticated, IsAthlete]

    def post(self, request):
        serializer = SquatAssessmentSubmitSerializer(
            data=request.data,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        assessment = serializer.save()
        evaluate_squat_assessment(assessment)

        record_audit_event(
            request=request,
            actor=request.user,
            action="ASSESSMENT_COMPLETED",
            target_type="Assessment",
            target_id=str(assessment.id),
            metadata={
                "type": assessment.assessment_type,
                "valid_reps": assessment.result.valid_reps,
                "invalid_reps": assessment.result.invalid_reps,
            },
        )

        return Response(
            AssessmentSerializer(assessment).data,
            status=status.HTTP_201_CREATED,
        )


class AssessmentSubmitView(APIView):
    permission_classes = [IsAuthenticated, IsAthlete]

    def post(self, request):
        serializer = GenericAssessmentSubmitSerializer(
            data=request.data,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        assessment = serializer.save()
        evaluate_assessment(assessment)

        record_audit_event(
            request=request,
            actor=request.user,
            action="ASSESSMENT_COMPLETED",
            target_type="Assessment",
            target_id=str(assessment.id),
            metadata={
                "type": assessment.assessment_type,
                "valid_reps": assessment.result.valid_reps,
                "unit": assessment.result.measurement_unit,
            },
        )

        return Response(
            AssessmentSerializer(assessment).data,
            status=status.HTTP_201_CREATED,
        )


class RequestVerificationView(APIView):
    permission_classes = [IsAuthenticated, IsAthlete]

    def post(self, request, pk: int):
        assessment = get_object_or_404(Assessment, pk=pk, athlete=request.user)
        if assessment.status != AssessmentStatus.COMPLETED:
            return Response(
                {"detail": "Only completed assessments can be submitted for verification."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        assessment.status = AssessmentStatus.SUBMITTED_FOR_VERIFICATION
        assessment.save(update_fields=["status"])

        record_audit_event(
            request=request,
            actor=request.user,
            action="ASSESSMENT_VERIFICATION_REQUESTED",
            target_type="Assessment",
            target_id=str(assessment.id),
        )
        return Response(AssessmentSerializer(assessment).data, status=status.HTTP_200_OK)
