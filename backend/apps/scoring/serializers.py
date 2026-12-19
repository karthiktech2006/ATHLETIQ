from rest_framework import serializers
from .models import PerformanceBenchmark, SportRecommendation


class PerformanceBenchmarkSerializer(serializers.ModelSerializer):
    class Meta:
        model = PerformanceBenchmark
        fields = [
            "id",
            "assessment_type",
            "age_group",
            "gender",
            "metric_name",
            "unit",
            "min_value",
            "target_value",
            "excellent_value",
            "version",
            "is_provisional",
            "is_active",
            "notes",
            "updated_at",
        ]
        read_only_fields = ["id", "updated_at"]


class SportRecommendationSerializer(serializers.ModelSerializer):
    class Meta:
        model = SportRecommendation
        fields = [
            "id",
            "assessment",
            "sport_name",
            "suitability_band",
            "explanation",
            "disclaimer",
            "created_at",
        ]
