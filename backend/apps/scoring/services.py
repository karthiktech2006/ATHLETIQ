from apps.assessments.models import Assessment, AssessmentType
from .models import PerformanceBenchmark, SportRecommendation, SuitabilityBand


def get_or_create_default_squat_benchmark() -> PerformanceBenchmark:
    benchmark = PerformanceBenchmark.objects.filter(
        assessment_type=AssessmentType.SQUAT,
        is_active=True,
    ).first()
    if benchmark:
        return benchmark

    return PerformanceBenchmark.objects.create(
        assessment_type=AssessmentType.SQUAT,
        age_group="OPEN",
        gender="ALL",
        metric_name="valid_reps",
        unit="reps",
        min_value=5.0,
        target_value=20.0,
        excellent_value=35.0,
        version="provisional-v1.0",
        is_provisional=True,
        is_active=True,
        notes=(
            "Provisional sample benchmark for squat repetitions. "
            "Replace with validated federation standards in Admin settings."
        ),
    )


def compute_linear_score(
    value: float,
    min_value: float,
    target_value: float,
    excellent_value: float,
) -> float:
    """
    Transparent piecewise-linear scoring formula (0 to 100):
    - <= 0 -> 0
    - 0..min_value -> 0..40
    - min_value..target_value -> 40..75
    - target_value..excellent_value -> 75..100
    """
    if value <= 0:
        return 0.0
    if value < min_value:
        return round((value / max(min_value, 1e-6)) * 40.0, 1)
    if value < target_value:
        span = max(target_value - min_value, 1e-6)
        return round(40.0 + ((value - min_value) / span) * 35.0, 1)
    if value < excellent_value:
        span = max(excellent_value - target_value, 1e-6)
        return round(75.0 + ((value - target_value) / span) * 25.0, 1)
    return 100.0


def evaluate_squat_assessment(assessment: Assessment) -> None:
    """Score a completed squat assessment and generate explainable sport recommendations."""
    result = getattr(assessment, "result", None)
    if result is None:
        return

    benchmark = get_or_create_default_squat_benchmark()
    score = compute_linear_score(
        value=float(result.valid_reps),
        min_value=benchmark.min_value,
        target_value=benchmark.target_value,
        excellent_value=benchmark.excellent_value,
    )

    result.score = score
    result.benchmark_version = benchmark.version
    result.is_provisional_benchmark = benchmark.is_provisional
    result.scoring_methodology = (
        f"piecewise_linear_valid_reps(min={benchmark.min_value}, "
        f"target={benchmark.target_value}, excellent={benchmark.excellent_value})"
    )
    result.save(
        update_fields=[
            "score",
            "benchmark_version",
            "is_provisional_benchmark",
            "scoring_methodology",
        ]
    )

    # Clear any prior recommendations for this assessment before regenerating
    SportRecommendation.objects.filter(assessment=assessment).delete()

    valid_reps = result.valid_reps
    avg_knee = result.raw_measurement.get("avg_min_knee_angle_deg")
    depth_note = (
        f" with an average minimum knee angle of {avg_knee}°"
        if avg_knee is not None
        else ""
    )

    if valid_reps >= benchmark.target_value:
        recommendations = [
            (
                "Weightlifting",
                SuitabilityBand.HIGH_ALIGNMENT,
                f"Your measured lower-body output ({valid_reps} valid squats{depth_note}) "
                "shows strong lower-body strength endurance suited for strength-focused disciplines.",
            ),
            (
                "Kabaddi",
                SuitabilityBand.HIGH_ALIGNMENT,
                f"Completing {valid_reps} controlled squats{depth_note} indicates solid lower-body stability "
                "and leg drive useful in contact and agility sports like Kabaddi.",
            ),
            (
                "Sprinting",
                SuitabilityBand.MODERATE_ALIGNMENT,
                f"Your lower-body movement profile ({valid_reps} valid squats) provides a foundation "
                "for explosive acceleration sports; sprint timing assessments will refine this further.",
            ),
        ]
    elif valid_reps >= benchmark.min_value:
        recommendations = [
            (
                "Football",
                SuitabilityBand.MODERATE_ALIGNMENT,
                f"Your measured {valid_reps} valid squats{depth_note} show developing lower-body endurance "
                "that aligns with field sports such as Football.",
            ),
            (
                "Athletics",
                SuitabilityBand.MODERATE_ALIGNMENT,
                f"With {valid_reps} valid repetitions recorded, general Athletics training can help build "
                "foundational lower-body power and movement consistency.",
            ),
        ]
    else:
        recommendations = [
            (
                "Badminton",
                SuitabilityBand.EXPLORATORY,
                f"You recorded {valid_reps} valid squats{depth_note}. Introductory court and agility sports "
                "alongside foundational strength conditioning are recommended as a starting point.",
            ),
        ]

    SportRecommendation.objects.bulk_create(
        [
            SportRecommendation(
                athlete=assessment.athlete,
                assessment=assessment,
                sport_name=sport_name,
                suitability_band=band,
                explanation=explanation,
            )
            for sport_name, band, explanation in recommendations
        ]
    )


def evaluate_assessment(assessment: Assessment) -> None:
    """Dispatch scoring and recommendations based on assessment type."""
    if assessment.assessment_type == AssessmentType.SQUAT:
        evaluate_squat_assessment(assessment)
        return

    result = getattr(assessment, "result", None)
    if result is None:
        return

    if assessment.assessment_type == AssessmentType.SIT_UP:
        score = compute_linear_score(float(result.valid_reps), 8.0, 22.0, 38.0)
        result.score = score
        result.scoring_methodology = "piecewise_linear_situp_reps(min=8, target=22, excellent=38)"
        result.save(update_fields=["score", "scoring_methodology"])

        SportRecommendation.objects.filter(assessment=assessment).delete()
        SportRecommendation.objects.create(
            athlete=assessment.athlete,
            assessment=assessment,
            sport_name="Wrestling" if result.valid_reps >= 22 else "Volleyball",
            suitability_band=(
                SuitabilityBand.HIGH_ALIGNMENT
                if result.valid_reps >= 22
                else SuitabilityBand.MODERATE_ALIGNMENT
            ),
            explanation=(
                f"Your measured core endurance ({result.valid_reps} valid sit-ups) "
                "supports trunk stability needed for court and grappling sports."
            ),
        )
    elif assessment.assessment_type == AssessmentType.VERTICAL_JUMP:
        est_cm = float(result.raw_measurement.get("best_estimated_cm") or 0.0)
        if est_cm > 0:
            result.score = compute_linear_score(est_cm, 20.0, 40.0, 60.0)
            result.scoring_methodology = "piecewise_linear_estimated_jump_cm(min=20, target=40, excellent=60)"
            result.save(update_fields=["score", "scoring_methodology"])
            SportRecommendation.objects.filter(assessment=assessment).delete()
            SportRecommendation.objects.create(
                athlete=assessment.athlete,
                assessment=assessment,
                sport_name="Basketball" if est_cm >= 40 else "Badminton",
                suitability_band=(
                    SuitabilityBand.HIGH_ALIGNMENT
                    if est_cm >= 40
                    else SuitabilityBand.MODERATE_ALIGNMENT
                ),
                explanation=(
                    f"Your estimated vertical jump displacement (~{est_cm} cm, monocular approximation) "
                    "indicates explosive lower-body power useful in jumping and court sports."
                ),
            )
    elif assessment.assessment_type == AssessmentType.SPRINT:
        avg_speed = float(result.raw_measurement.get("avg_speed_mps") or 0.0)
        if avg_speed > 0:
            result.score = compute_linear_score(avg_speed, 4.0, 6.5, 8.5)
            result.scoring_methodology = "piecewise_linear_sprint_speed_mps(min=4.0, target=6.5, excellent=8.5)"
            result.save(update_fields=["score", "scoring_methodology"])
            SportRecommendation.objects.filter(assessment=assessment).delete()
            SportRecommendation.objects.create(
                athlete=assessment.athlete,
                assessment=assessment,
                sport_name="Sprinting" if avg_speed >= 6.5 else "Football",
                suitability_band=(
                    SuitabilityBand.HIGH_ALIGNMENT
                    if avg_speed >= 6.5
                    else SuitabilityBand.MODERATE_ALIGNMENT
                ),
                explanation=(
                    f"Your timed sprint average speed ({avg_speed} m/s) "
                    "aligns with speed-dominant track and field disciplines."
                ),
            )
