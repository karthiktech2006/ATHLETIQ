"""Pose landmark visibility and positioning validation."""
from dataclasses import dataclass
from enum import Enum
from typing import Mapping


class MeasurementQuality(str, Enum):
    GOOD = "GOOD"
    LOW_VISIBILITY = "LOW_VISIBILITY"
    OCCLUDED = "OCCLUDED"
    POOR_POSITIONING = "POOR_POSITIONING"


@dataclass(frozen=True)
class Landmark2D:
    x: float
    y: float
    visibility: float = 1.0


@dataclass(frozen=True)
class ValidationResult:
    is_valid: bool
    quality: MeasurementQuality
    confidence: float
    warnings: tuple[str, ...]


REQUIRED_SQUAT_LANDMARKS = (
    "left_shoulder",
    "left_hip",
    "left_knee",
    "left_ankle",
    "right_shoulder",
    "right_hip",
    "right_knee",
    "right_ankle",
)


def validate_squat_landmarks(
    landmarks: Mapping[str, Landmark2D],
    min_visibility: float = 0.55,
) -> ValidationResult:
    """
    Validate that required lower- and upper-body landmarks are present,
    within frame bounds, and meet minimum visibility confidence.
    Never silently treats missing landmarks as valid.
    """
    missing = [name for name in REQUIRED_SQUAT_LANDMARKS if name not in landmarks]
    if missing:
        return ValidationResult(
            is_valid=False,
            quality=MeasurementQuality.OCCLUDED,
            confidence=0.0,
            warnings=(f"Missing landmarks: {', '.join(missing[:3])}",),
        )

    visibilities = [landmarks[name].visibility for name in REQUIRED_SQUAT_LANDMARKS]
    avg_conf = sum(visibilities) / len(visibilities)
    low_vis = [
        name
        for name in REQUIRED_SQUAT_LANDMARKS
        if landmarks[name].visibility < min_visibility
    ]
    if low_vis:
        return ValidationResult(
            is_valid=False,
            quality=MeasurementQuality.LOW_VISIBILITY,
            confidence=round(avg_conf, 3),
            warnings=("Low landmark visibility. Step into better lighting.",),
        )

    out_of_frame = [
        name
        for name in REQUIRED_SQUAT_LANDMARKS
        if not (0.02 <= landmarks[name].x <= 0.98 and 0.02 <= landmarks[name].y <= 0.98)
    ]
    if out_of_frame:
        return ValidationResult(
            is_valid=False,
            quality=MeasurementQuality.POOR_POSITIONING,
            confidence=round(avg_conf, 3),
            warnings=("Step back so your full body from shoulders to ankles is in frame.",),
        )

    return ValidationResult(
        is_valid=True,
        quality=MeasurementQuality.GOOD,
        confidence=round(avg_conf, 3),
        warnings=(),
    )
