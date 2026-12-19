from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User, UserRole
from apps.accounts.permissions import IsAdminOrSuperAdmin, IsCoach
from apps.accounts.views import record_audit_event
from apps.assessments.models import Assessment, AssessmentStatus
from apps.assessments.serializers import AssessmentSerializer
from apps.athletes.models import AthleteProfile
from apps.athletes.serializers import AthleteProfileSerializer
from .models import CoachFeedback, CoachVerification, VerificationDecision
from .serializers import (
    CoachFeedbackSerializer,
    CoachVerificationSerializer,
    StructuredFeedbackInputSerializer,
    VerificationDecisionInputSerializer,
)


class CoachOverviewView(APIView):
    permission_classes = [IsAuthenticated, IsCoach | IsAdminOrSuperAdmin]

    def get(self, _request):
        total_athletes = User.objects.filter(role=UserRole.ATHLETE).count()
        pending_reviews = Assessment.objects.filter(
            status=AssessmentStatus.SUBMITTED_FOR_VERIFICATION
        ).count()
        verified_assessments = Assessment.objects.filter(
            status=AssessmentStatus.VERIFIED
        ).count()
        rejected_assessments = Assessment.objects.filter(
            status=AssessmentStatus.REJECTED
        ).count()

        recent_submissions = (
            Assessment.objects.select_related("athlete", "result")
            .prefetch_related("measurements")
            .order_by("-created_at")[:8]
        )

        return Response(
            {
                "total_athletes": total_athletes,
                "pending_reviews": pending_reviews,
                "verified_assessments": verified_assessments,
                "rejected_assessments": rejected_assessments,
                "recent_submissions": AssessmentSerializer(
                    recent_submissions, many=True
                ).data,
            }
        )


class CoachAthletesListView(APIView):
    """Searchable, filterable athlete directory & discovery endpoint for coaches."""

    permission_classes = [IsAuthenticated, IsCoach | IsAdminOrSuperAdmin]

    def get(self, request):
        search = request.query_params.get("search", "").strip()
        state = request.query_params.get("state", "").strip()
        district = request.query_params.get("district", "").strip()
        sport = request.query_params.get("sport", "").strip()
        assessment_type = request.query_params.get("assessment_type", "").strip()
        verified_only = request.query_params.get("verified_only", "").lower() == "true"

        athletes = (
            User.objects.filter(role=UserRole.ATHLETE)
            .select_related("athlete_profile")
            .order_by("-date_joined")
        )
        if search:
            athletes = athletes.filter(
                Q(full_name__icontains=search)
                | Q(email__icontains=search)
                | Q(athlete_profile__district__icontains=search)
                | Q(athlete_profile__state__icontains=search)
            )
        if state:
            athletes = athletes.filter(athlete_profile__state__iexact=state)
        if district:
            athletes = athletes.filter(athlete_profile__district__iexact=district)
        if sport:
            athletes = athletes.filter(
                athlete_profile__primary_sport_interest__iexact=sport
            )

        results = []
        for user_obj in athletes[:100]:
            profile = getattr(user_obj, "athlete_profile", None)
            assessments = Assessment.objects.filter(athlete=user_obj).select_related(
                "result"
            )
            if assessment_type:
                assessments = assessments.filter(assessment_type=assessment_type)
            if verified_only:
                assessments = assessments.filter(status=AssessmentStatus.VERIFIED)

            assessments_list = list(assessments.order_by("-created_at"))
            if (assessment_type or verified_only) and not assessments_list:
                continue

            latest = assessments_list[0] if assessments_list else None
            verified_count = sum(
                1 for a in assessments_list if a.status == AssessmentStatus.VERIFIED
            )

            results.append(
                {
                    "athlete_id": user_obj.id,
                    "full_name": user_obj.full_name,
                    "email": user_obj.email,
                    "state": profile.state if profile else "",
                    "district": profile.district if profile else "",
                    "gender": profile.gender if profile else "",
                    "date_of_birth": profile.date_of_birth if profile else None,
                    "primary_sport_interest": (
                        profile.primary_sport_interest if profile else ""
                    ),
                    "total_assessments": len(assessments_list),
                    "verified_assessments": verified_count,
                    "latest_assessment": (
                        {
                            "id": latest.id,
                            "assessment_type": latest.assessment_type,
                            "status": latest.status,
                            "valid_reps": latest.result.valid_reps if getattr(latest, "result", None) else 0,
                            "measurement_unit": latest.result.measurement_unit if getattr(latest, "result", None) else "reps",
                            "score": latest.result.score if getattr(latest, "result", None) else None,
                            "created_at": latest.created_at,
                        }
                        if latest
                        else None
                    ),
                }
            )

        return Response({"count": len(results), "results": results})


class CoachAthleteDetailView(APIView):
    """Comprehensive athlete detail view for authorized coaches and admins."""

    permission_classes = [IsAuthenticated, IsCoach | IsAdminOrSuperAdmin]

    def get(self, _request, athlete_id: int):
        athlete = get_object_or_404(User, pk=athlete_id, role=UserRole.ATHLETE)
        profile, _ = AthleteProfile.objects.get_or_create(user=athlete)
        assessments = (
            Assessment.objects.filter(athlete=athlete)
            .select_related("result")
            .prefetch_related("measurements")
            .order_by("-created_at")
        )
        verifications = CoachVerification.objects.filter(
            assessment__athlete=athlete
        ).select_related("coach", "assessment")
        feedback_items = CoachFeedback.objects.filter(
            assessment__athlete=athlete
        ).select_related("coach", "assessment")

        personal_bests: dict[str, dict] = {}
        for a in assessments:
            res = getattr(a, "result", None)
            if not res:
                continue
            current = personal_bests.get(a.assessment_type)
            if current is None or res.valid_reps > current["valid_reps"]:
                personal_bests[a.assessment_type] = {
                    "assessment_id": a.id,
                    "assessment_type": a.assessment_type,
                    "valid_reps": res.valid_reps,
                    "measurement_unit": res.measurement_unit,
                    "score": res.score,
                    "recorded_at": a.created_at,
                }

        return Response(
            {
                "profile": AthleteProfileSerializer(profile).data,
                "assessments": AssessmentSerializer(assessments, many=True).data,
                "personal_bests": list(personal_bests.values()),
                "verifications": CoachVerificationSerializer(verifications, many=True).data,
                "feedback": CoachFeedbackSerializer(feedback_items, many=True).data,
            }
        )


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


class AssessmentReviewDetailView(APIView):
    """Detailed assessment evidence & verification review endpoint for coaches."""

    permission_classes = [IsAuthenticated, IsCoach | IsAdminOrSuperAdmin]

    def get(self, _request, assessment_id: int):
        assessment = get_object_or_404(
            Assessment.objects.select_related("athlete", "result").prefetch_related(
                "measurements"
            ),
            pk=assessment_id,
        )
        feedback = CoachFeedback.objects.filter(assessment=assessment).select_related(
            "coach"
        )
        verification = getattr(assessment, "verification", None)
        return Response(
            {
                "assessment": AssessmentSerializer(assessment).data,
                "feedback": CoachFeedbackSerializer(feedback, many=True).data,
                "verification": (
                    CoachVerificationSerializer(verification).data
                    if verification
                    else None
                ),
            }
        )


class CoachFeedbackCreateView(APIView):
    permission_classes = [IsAuthenticated, IsCoach | IsAdminOrSuperAdmin]

    def post(self, request, assessment_id: int):
        assessment = get_object_or_404(Assessment, pk=assessment_id)
        serializer = StructuredFeedbackInputSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        fb = CoachFeedback.objects.create(
            assessment=assessment,
            coach=request.user,
            **serializer.validated_data,
        )
        record_audit_event(
            request=request,
            actor=request.user,
            action="COACH_FEEDBACK_SUBMITTED",
            target_type="Assessment",
            target_id=str(assessment.id),
        )
        return Response(
            CoachFeedbackSerializer(fb).data, status=status.HTTP_201_CREATED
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

        result = getattr(assessment, "result", None)
        if decision == VerificationDecision.APPROVED and (
            result is None or (result.valid_reps == 0 and not result.raw_measurement)
        ):
            return Response(
                {
                    "detail": (
                        "Cannot approve assessment: essential measurements or "
                        "valid repetitions are missing."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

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
