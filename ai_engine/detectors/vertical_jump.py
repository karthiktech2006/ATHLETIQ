"""
Vertical Jump displacement estimator.

Note: Monocular camera video without an external physical calibration target
cannot guarantee exact physical centimeters. This estimator uses standing
body-segment proportion (shoulder-to-ankle pixel/normalized height) as an
approximate scale factor when athlete height is provided, and clearly marks
all outputs as approximations.
"""
from dataclasses import dataclass, field
from typing import Mapping

from ai_engine.validators.pose_validator import (
    Landmark2D,
    MeasurementQuality,
    validate_squat_landmarks,
)


@dataclass(frozen=True)
class JumpAttemptRecord:
    attempt_number: int
    normalized_displacement: float
    estimated_height_cm: float | None
    is_calibrated_approximation: bool
    pose_confidence: float
    timestamp_ms: int


@dataclass
class VerticalJumpEstimator:
    athlete_height_cm: float | None = None
    baseline_hip_y: float | None = None
    baseline_body_span: float | None = None
    min_hip_y_during_jump: float | None = None
    in_air: bool = False
    attempts: list[JumpAttemptRecord] = field(default_factory=list)

    def calibrate_standing(self, landmarks: Mapping[str, Landmark2D]) -> bool:
        validation = validate_squat_landmarks(landmarks)
        if not validation.is_valid:
            return False

        hip_y = (landmarks["left_hip"].y + landmarks["right_hip"].y) / 2.0
        shoulder_y = (landmarks["left_shoulder"].y + landmarks["right_shoulder"].y) / 2.0
        ankle_y = (landmarks["left_ankle"].y + landmarks["right_ankle"].y) / 2.0
        span = max(0.05, ankle_y - shoulder_y)

        self.baseline_hip_y = hip_y
        self.baseline_body_span = span
        return True

    def process_landmarks(
        self,
        landmarks: Mapping[str, Landmark2D],
        timestamp_ms: int,
    ) -> tuple[MeasurementQuality, float, JumpAttemptRecord | None]:
        validation = validate_squat_landmarks(landmarks)
        if not validation.is_valid:
            return validation.quality, validation.confidence, None

        if self.baseline_hip_y is None:
            self.calibrate_standing(landmarks)
            return MeasurementQuality.GOOD, validation.confidence, None

        hip_y = (landmarks["left_hip"].y + landmarks["right_hip"].y) / 2.0
        # In normalized image coordinates, smaller y = higher in frame
        lift = self.baseline_hip_y - hip_y

        completed: JumpAttemptRecord | None = None
        if not self.in_air and lift > 0.04:
            self.in_air = True
            self.min_hip_y_during_jump = hip_y
        elif self.in_air:
            self.min_hip_y_during_jump = min(
                self.min_hip_y_during_jump if self.min_hip_y_during_jump is not None else hip_y,
                hip_y,
            )
            if lift < 0.015:
                peak_lift = max(
                    0.0,
                    self.baseline_hip_y - (self.min_hip_y_during_jump or self.baseline_hip_y),
                )
                est_cm: float | None = None
                if self.athlete_height_cm and self.baseline_body_span:
                    # Shoulder-to-ankle is roughly 82% of standing height
                    approx_cm_per_unit = (self.athlete_height_cm * 0.82) / self.baseline_body_span
                    est_cm = round(peak_lift * approx_cm_per_unit, 1)

                completed = JumpAttemptRecord(
                    attempt_number=len(self.attempts) + 1,
                    normalized_displacement=round(peak_lift, 4),
                    estimated_height_cm=est_cm,
                    is_calibrated_approximation=est_cm is not None,
                    pose_confidence=validation.confidence,
                    timestamp_ms=timestamp_ms,
                )
                self.attempts.append(completed)
                self.in_air = False
                self.min_hip_y_during_jump = None

        return MeasurementQuality.GOOD, validation.confidence, completed
