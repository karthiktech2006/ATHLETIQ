"""Pose landmark visibility, presence, and side-selection validation."""
from dataclasses import dataclass
from enum import Enum
import math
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
    presence: float = 1.0


@dataclass(frozen=True)
class ValidationResult:
    is_valid: bool
    quality: MeasurementQuality
    confidence: float
    warnings: tuple[str, ...]
    pose_visibility_quality: str = "GOOD"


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

SIDE_CHAINS = {
    "left": ("left_shoulder", "left_hip", "left_knee", "left_ankle"),
    "right": ("right_shoulder", "right_hip", "right_knee", "right_ankle"),
}


def _are_valid_coords(lm: Landmark2D) -> bool:
    return (
        math.isfinite(lm.x)
        and math.isfinite(lm.y)
        and math.isfinite(lm.visibility)
        and math.isfinite(lm.presence)
    )


def select_best_visible_side(
    landmarks: Mapping[str, Landmark2D],
    min_visibility: float = 0.55,
) -> str | None:
    """
    For side-profile exercises, choose the most visible side ("left" or "right")
    so an occluded far side does not corrupt joint angle calculations.
    Returns None if neither side meets `min_visibility`.
    """
    scores: dict[str, float] = {}
    for side, names in SIDE_CHAINS.items():
        if all(
            name in landmarks
            and _are_valid_coords(landmarks[name])
            and landmarks[name].visibility >= min_visibility
            and landmarks[name].presence >= min_visibility
            for name in names
        ):
            scores[side] = sum(landmarks[n].visibility for n in names) / len(names)

    if not scores:
        return None
    return max(scores, key=lambda s: scores[s])


def validate_squat_landmarks(
    landmarks: Mapping[str, Landmark2D],
    min_visibility: float = 0.55,
    min_presence: float = 0.5,
) -> ValidationResult:
    """
    Validate that required lower- and upper-body landmarks are present,
    finite, within frame bounds, and meet minimum visibility & presence confidence.
    Never silently treats missing landmarks as valid.
    """
    missing = [name for name in REQUIRED_SQUAT_LANDMARKS if name not in landmarks]
    if missing:
        return ValidationResult(
            is_valid=False,
            quality=MeasurementQuality.OCCLUDED,
            confidence=0.0,
            warnings=(f"Missing landmarks: {', '.join(missing[:3])}",),
            pose_visibility_quality="POOR",
        )

    invalid_coords = [
        name
        for name in REQUIRED_SQUAT_LANDMARKS
        if not _are_valid_coords(landmarks[name])
    ]
    if invalid_coords:
        return ValidationResult(
            is_valid=False,
            quality=MeasurementQuality.OCCLUDED,
            confidence=0.0,
            warnings=("Invalid non-finite landmark coordinates detected.",),
            pose_visibility_quality="POOR",
        )

    visibilities = [landmarks[name].visibility for name in REQUIRED_SQUAT_LANDMARKS]
    avg_conf = sum(visibilities) / len(visibilities)
    low_vis = [
        name
        for name in REQUIRED_SQUAT_LANDMARKS
        if landmarks[name].visibility < min_visibility
        or landmarks[name].presence < min_presence
    ]
    if low_vis:
        return ValidationResult(
            is_valid=False,
            quality=MeasurementQuality.LOW_VISIBILITY,
            confidence=round(avg_conf, 3),
            warnings=("Low landmark visibility. Step into better lighting.",),
            pose_visibility_quality="LOW",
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
            pose_visibility_quality="PARTIAL",
        )

    return ValidationResult(
        is_valid=True,
        quality=MeasurementQuality.GOOD,
        confidence=round(avg_conf, 3),
        warnings=(),
        pose_visibility_quality="GOOD",
    )
