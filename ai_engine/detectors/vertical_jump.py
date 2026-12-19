"""
Vertical Jump displacement estimator.

Note: Monocular camera video without an external physical calibration target
cannot guarantee exact physical centimeters. This estimator uses standing
body-segment proportion (shoulder-to-ankle normalized span) as an approximate
scale factor when athlete height is provided, evaluates both hip and ankle lift
to prevent knee-tucking inflation, and clearly marks all outputs as estimates.
"""
from dataclasses import dataclass, field
from enum import Enum
from typing import Mapping

from ai_engine.metrics.angles import calculate_angle_2d
from ai_engine.pose.smoothing import LandmarkSmoother
from ai_engine.validators.pose_validator import (
    Landmark2D,
    MeasurementQuality,
    validate_squat_landmarks,
)


class JumpState(str, Enum):
    IDLE = "IDLE"
    BASELINE = "BASELINE"
    DIP = "DIP"
    TAKEOFF = "TAKEOFF"
    AIRBORNE = "AIRBORNE"
    LANDING = "LANDING"
    COMPLETED = "COMPLETED"


@dataclass(frozen=True)
class JumpAttemptRecord:
    attempt_number: int
    normalized_displacement: float
    ankle_lift_normalized: float
    estimated_height_cm: float | None
    is_calibrated_approximation: bool
    is_valid: bool
    pose_confidence: float
    timestamp_ms: int
    rejection_reason: str = ""


@dataclass(frozen=True)
class JumpFrameOutput:
    state: JumpState
    calibrated: bool
    attempts_count: int
    max_attempts: int
    pose_confidence: float
    quality: MeasurementQuality
    feedback: str
    latest_attempt: JumpAttemptRecord | None = None


@dataclass
class VerticalJumpEstimator:
    athlete_height_cm: float | None = None
    max_attempts: int = 3
    min_visibility: float = 0.55
    takeoff_hip_lift: float = 0.035
    min_ankle_lift: float = 0.02
    landing_threshold: float = 0.022
    cooldown_ms: int = 600

    state: JumpState = JumpState.IDLE
    baseline_hip_y: float | None = None
    baseline_ankle_y: float | None = None
    baseline_body_span: float | None = None
    attempts: list[JumpAttemptRecord] = field(default_factory=list)

    _smoother: LandmarkSmoother = field(init=False)
    _baseline_hips: list[float] = field(default_factory=list)
    _baseline_ankles: list[float] = field(default_factory=list)
    _baseline_shoulders: list[float] = field(default_factory=list)
    _min_hip_y: float | None = None
    _min_ankle_y: float | None = None
    _last_landing_ms: int = -10_000
    _conf_samples: list[float] = field(default_factory=list)

    def __post_init__(self) -> None:
        self._smoother = LandmarkSmoother(mode="ema", alpha=0.85)

    def calibrate_standing(self, landmarks: Mapping[str, Landmark2D]) -> bool:
        validation = validate_squat_landmarks(landmarks, min_visibility=self.min_visibility)
        if not validation.is_valid:
            return False

        hip_y = (landmarks["left_hip"].y + landmarks["right_hip"].y) / 2.0
        shoulder_y = (landmarks["left_shoulder"].y + landmarks["right_shoulder"].y) / 2.0
        ankle_y = (landmarks["left_ankle"].y + landmarks["right_ankle"].y) / 2.0
        span = max(0.05, ankle_y - shoulder_y)

        self.baseline_hip_y = hip_y
        self.baseline_ankle_y = ankle_y
        self.baseline_body_span = span
        self.state = JumpState.IDLE
        return True

    def process_landmarks(
        self,
        landmarks: Mapping[str, Landmark2D],
        timestamp_ms: int,
    ) -> JumpFrameOutput:
        if len(self.attempts) >= self.max_attempts:
            self.state = JumpState.COMPLETED
            return JumpFrameOutput(
                state=self.state,
                calibrated=True,
                attempts_count=len(self.attempts),
                max_attempts=self.max_attempts,
                pose_confidence=1.0,
                quality=MeasurementQuality.GOOD,
                feedback="All 3 jump attempts completed.",
            )

        validation = validate_squat_landmarks(landmarks, min_visibility=self.min_visibility)
        if not validation.is_valid:
            return JumpFrameOutput(
                state=self.state,
                calibrated=self.baseline_hip_y is not None,
                attempts_count=len(self.attempts),
                max_attempts=self.max_attempts,
                pose_confidence=validation.confidence,
                quality=validation.quality,
                feedback=validation.warnings[0] if validation.warnings else "Adjust full-body framing.",
            )

        smoothed, _ = self._smoother.smooth(landmarks, timestamp_ms)
        shoulder_y = (smoothed["left_shoulder"].y + smoothed["right_shoulder"].y) / 2.0
        hip_y = (smoothed["left_hip"].y + smoothed["right_hip"].y) / 2.0
        ankle_y = (smoothed["left_ankle"].y + smoothed["right_ankle"].y) / 2.0

        left_knee = calculate_angle_2d(
            (smoothed["left_hip"].x, smoothed["left_hip"].y),
            (smoothed["left_knee"].x, smoothed["left_knee"].y),
            (smoothed["left_ankle"].x, smoothed["left_ankle"].y),
        )
        right_knee = calculate_angle_2d(
            (smoothed["right_hip"].x, smoothed["right_hip"].y),
            (smoothed["right_knee"].x, smoothed["right_knee"].y),
            (smoothed["right_ankle"].x, smoothed["right_ankle"].y),
        )
        knee_angle = (left_knee + right_knee) / 2.0

        if self.baseline_hip_y is None or self.baseline_ankle_y is None:
            self.state = JumpState.BASELINE
            self._baseline_shoulders.append(shoulder_y)
            self._baseline_hips.append(hip_y)
            self._baseline_ankles.append(ankle_y)
            if len(self._baseline_hips) >= 5:
                if max(self._baseline_hips) - min(self._baseline_hips) <= 0.03 and knee_angle >= 155.0:
                    self.baseline_hip_y = sum(self._baseline_hips) / len(self._baseline_hips)
                    self.baseline_ankle_y = sum(self._baseline_ankles) / len(self._baseline_ankles)
                    avg_sh = sum(self._baseline_shoulders) / len(self._baseline_shoulders)
                    self.baseline_body_span = max(0.05, self.baseline_ankle_y - avg_sh)
                    self.state = JumpState.IDLE
                    return JumpFrameOutput(
                        state=self.state,
                        calibrated=True,
                        attempts_count=len(self.attempts),
                        max_attempts=self.max_attempts,
                        pose_confidence=validation.confidence,
                        quality=MeasurementQuality.GOOD,
                        feedback="Baseline calibrated! Jump when ready.",
                    )
                self._baseline_shoulders.pop(0)
                self._baseline_hips.pop(0)
                self._baseline_ankles.pop(0)
            return JumpFrameOutput(
                state=self.state,
                calibrated=False,
                attempts_count=len(self.attempts),
                max_attempts=self.max_attempts,
                pose_confidence=validation.confidence,
                quality=MeasurementQuality.GOOD,
                feedback="Stand still upright for baseline calibration...",
            )

        hip_lift = self.baseline_hip_y - hip_y
        ankle_lift = self.baseline_ankle_y - ankle_y
        completed: JumpAttemptRecord | None = None
        feedback = "Ready for jump."

        if self.state == JumpState.LANDING:
            if (
                timestamp_ms - self._last_landing_ms >= self.cooldown_ms
                and abs(hip_lift) < self.landing_threshold
            ):
                self.state = (
                    JumpState.COMPLETED
                    if len(self.attempts) >= self.max_attempts
                    else JumpState.IDLE
                )
            else:
                feedback = "Stabilizing landing..."

        elif self.state == JumpState.IDLE:
            if knee_angle < 150.0 and hip_lift < -0.01:
                self.state = JumpState.DIP
                feedback = "Countermovement dip detected."
            elif hip_lift > self.takeoff_hip_lift:
                self.state = JumpState.TAKEOFF
                self._min_hip_y = hip_y
                self._min_ankle_y = ankle_y
                self._conf_samples = [validation.confidence]
                feedback = "Takeoff!"

        elif self.state == JumpState.DIP:
            if hip_lift > self.takeoff_hip_lift:
                self.state = JumpState.TAKEOFF
                self._min_hip_y = hip_y
                self._min_ankle_y = ankle_y
                self._conf_samples = [validation.confidence]
                feedback = "Takeoff!"
            elif knee_angle >= 165.0 and abs(hip_lift) < self.landing_threshold:
                self.state = JumpState.IDLE

        elif self.state == JumpState.TAKEOFF:
            self._min_hip_y = min(self._min_hip_y or hip_y, hip_y)
            self._min_ankle_y = min(self._min_ankle_y or ankle_y, ankle_y)
            self._conf_samples.append(validation.confidence)
            self.state = JumpState.AIRBORNE
            feedback = "Airborne..."

        elif self.state == JumpState.AIRBORNE:
            self._min_hip_y = min(self._min_hip_y or hip_y, hip_y)
            self._min_ankle_y = min(self._min_ankle_y or ankle_y, ankle_y)
            self._conf_samples.append(validation.confidence)

            if hip_lift < self.landing_threshold and ankle_lift < self.landing_threshold:
                peak_hip_lift = max(
                    0.0, self.baseline_hip_y - (self._min_hip_y or self.baseline_hip_y)
                )
                peak_ankle_lift = max(
                    0.0, self.baseline_ankle_y - (self._min_ankle_y or self.baseline_ankle_y)
                )
                both_feet_lifted = peak_ankle_lift >= self.min_ankle_lift
                is_valid = peak_hip_lift >= self.takeoff_hip_lift and both_feet_lifted

                est_cm: float | None = None
                if is_valid and self.athlete_height_cm and self.baseline_body_span:
                    approx_cm_per_unit = (self.athlete_height_cm * 0.82) / self.baseline_body_span
                    est_cm = round(peak_hip_lift * approx_cm_per_unit, 1)

                avg_conf = (
                    sum(self._conf_samples) / len(self._conf_samples)
                    if self._conf_samples
                    else validation.confidence
                )
                completed = JumpAttemptRecord(
                    attempt_number=len(self.attempts) + 1,
                    normalized_displacement=round(peak_hip_lift, 4),
                    ankle_lift_normalized=round(peak_ankle_lift, 4),
                    estimated_height_cm=est_cm,
                    is_calibrated_approximation=est_cm is not None,
                    is_valid=is_valid,
                    pose_confidence=round(avg_conf, 3),
                    timestamp_ms=timestamp_ms,
                    rejection_reason="" if both_feet_lifted else "Insufficient ankle ground clearance",
                )
                self.attempts.append(completed)
                self._min_hip_y = None
                self._min_ankle_y = None
                self._conf_samples = []
                self._last_landing_ms = timestamp_ms
                self.state = JumpState.LANDING
                feedback = (
                    f"Attempt #{completed.attempt_number} recorded (~{est_cm} cm)."
                    if is_valid
                    else "Attempt invalid: ankles did not clear ground."
                )

        return JumpFrameOutput(
            state=self.state,
            calibrated=True,
            attempts_count=len(self.attempts),
            max_attempts=self.max_attempts,
            pose_confidence=validation.confidence,
            quality=MeasurementQuality.GOOD,
            feedback=feedback,
            latest_attempt=completed,
        )
