from django.urls import path
from .views import (
    BenchmarkDetailView,
    BenchmarkListCreateView,
    MySportRecommendationsView,
)

urlpatterns = [
    path("benchmarks/", BenchmarkListCreateView.as_view(), name="scoring-benchmarks"),
    path("benchmarks/<int:pk>/", BenchmarkDetailView.as_view(), name="scoring-benchmark-detail"),
    path("recommendations/", MySportRecommendationsView.as_view(), name="scoring-recommendations"),
]
