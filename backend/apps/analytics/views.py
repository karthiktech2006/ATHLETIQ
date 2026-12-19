from django.db.models import Count
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User, UserRole
from apps.accounts.permissions import IsAdminOrSuperAdmin
from apps.assessments.models import Assessment, AssessmentStatus
from apps.athletes.models import AthleteProfile
from apps.coaches.models import CoachProfile


class AnalyticsOverviewView(APIView):
    permission_classes = [IsAuthenticated, IsAdminOrSuperAdmin]

    def get(self, _request):
        total_athletes = User.objects.filter(role=UserRole.ATHLETE).count()
        total_coaches = User.objects.filter(role=UserRole.COACH).count()
        verified_coaches = CoachProfile.objects.filter(is_verified_coach=True).count()
        completed_assessments = Assessment.objects.filter(
            status__in=[
                AssessmentStatus.COMPLETED,
                AssessmentStatus.SUBMITTED_FOR_VERIFICATION,
                AssessmentStatus.VERIFIED,
            ]
        ).count()
        pending_verifications = Assessment.objects.filter(
            status=AssessmentStatus.SUBMITTED_FOR_VERIFICATION
        ).count()

        state_distribution = list(
            AthleteProfile.objects.exclude(state="")
            .values("state")
            .annotate(count=Count("id"))
            .order_by("-count")[:15]
        )

        assessment_type_distribution = list(
            Assessment.objects.values("assessment_type")
            .annotate(count=Count("id"))
            .order_by("-count")
        )

        return Response(
            {
                "total_athletes": total_athletes,
                "total_coaches": total_coaches,
                "verified_coaches": verified_coaches,
                "completed_assessments": completed_assessments,
                "pending_verifications": pending_verifications,
                "state_distribution": state_distribution,
                "assessment_type_distribution": assessment_type_distribution,
            }
        )
