from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.assessments.models import Assessment, AssessmentStatus


class LeaderboardView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        assessment_type = request.query_params.get("assessment_type")
        state = request.query_params.get("state")
        district = request.query_params.get("district")

        qs = (
            Assessment.objects.filter(
                status__in=[
                    AssessmentStatus.COMPLETED,
                    AssessmentStatus.SUBMITTED_FOR_VERIFICATION,
                    AssessmentStatus.VERIFIED,
                ],
                result__isnull=False,
            )
            .select_related("athlete", "athlete__athlete_profile", "result")
            .order_by("-result__score", "-result__valid_reps", "-created_at")
        )

        if assessment_type:
            qs = qs.filter(assessment_type=assessment_type)
        if state:
            qs = qs.filter(athlete__athlete_profile__state__iexact=state)
        if district:
            qs = qs.filter(athlete__athlete_profile__district__iexact=district)

        entries = []
        for idx, assessment in enumerate(qs[:50], start=1):
            profile = getattr(assessment.athlete, "athlete_profile", None)
            entries.append(
                {
                    "rank": idx,
                    "assessment_id": assessment.id,
                    "athlete_name": assessment.athlete.full_name,
                    "state": profile.state if profile else "",
                    "district": profile.district if profile else "",
                    "assessment_type": assessment.assessment_type,
                    "valid_reps": assessment.result.valid_reps,
                    "measurement_unit": assessment.result.measurement_unit,
                    "score": assessment.result.score,
                    "status": assessment.status,
                    "is_provisional_benchmark": assessment.result.is_provisional_benchmark,
                }
            )

        return Response({"count": len(entries), "results": entries})
