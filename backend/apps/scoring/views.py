from rest_framework import generics
from rest_framework.permissions import IsAuthenticated

from apps.accounts.permissions import IsAdminOrSuperAdmin
from .models import PerformanceBenchmark, SportRecommendation
from .serializers import PerformanceBenchmarkSerializer, SportRecommendationSerializer


class BenchmarkListCreateView(generics.ListCreateAPIView):
    serializer_class = PerformanceBenchmarkSerializer
    queryset = PerformanceBenchmark.objects.all()
    filterset_fields = ["assessment_type", "is_active", "is_provisional"]

    def get_permissions(self):
        if self.request.method == "GET":
            return [IsAuthenticated()]
        return [IsAuthenticated(), IsAdminOrSuperAdmin()]


class BenchmarkDetailView(generics.RetrieveUpdateAPIView):
    serializer_class = PerformanceBenchmarkSerializer
    queryset = PerformanceBenchmark.objects.all()

    def get_permissions(self):
        if self.request.method == "GET":
            return [IsAuthenticated()]
        return [IsAuthenticated(), IsAdminOrSuperAdmin()]


class MySportRecommendationsView(generics.ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = SportRecommendationSerializer

    def get_queryset(self):
        return SportRecommendation.objects.filter(athlete=self.request.user)
