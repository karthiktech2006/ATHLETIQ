from rest_framework import generics
from rest_framework.permissions import IsAuthenticated

from apps.accounts.permissions import IsAdminOrSuperAdmin, IsAthlete, IsCoach
from .models import AthleteProfile
from .serializers import AthleteProfileSerializer


class MyAthleteProfileView(generics.RetrieveUpdateAPIView):
    permission_classes = [IsAuthenticated, IsAthlete]
    serializer_class = AthleteProfileSerializer

    def get_object(self):
        profile, _ = AthleteProfile.objects.get_or_create(user=self.request.user)
        return profile


class AthleteDirectoryView(generics.ListAPIView):
    permission_classes = [IsAuthenticated, IsCoach | IsAdminOrSuperAdmin]
    serializer_class = AthleteProfileSerializer
    queryset = AthleteProfile.objects.select_related("user").all()
    filterset_fields = ["state", "district", "gender", "primary_sport_interest"]
    search_fields = ["user__full_name", "user__email", "district", "state"]
