"""Squat movement state machine, smoothing, and biomechanical form validator."""
from dataclasses import dataclass, field
from enum import Enum
import math
from typing import Mapping

from ai_engine.metrics.angles import calculate_angle_2d
from ai_engine.pose.smoothing import LandmarkSmoother
from ai_engine.validators.pose_validator import (
    Landmark2D,
    MeasurementQuality,
    select_best_visible_side,
    validate_squat_landmarks,
)


class SquatState(str, Enum):
    WAITING = "WAITING"
    STANDING = "STANDING"
    DESCENDING = "DESCENDING"
    BOTTOM_POSITION = "BOTTOM_POSITION"
    ASCENDING = "ASCENDING"
    REP_COMPLETED = "REP_COMPLETED"


@dataclass(frozen=True)
class SquatRepRecord:
    rep_number: int
    is_valid: bool
    min_knee_angle_deg: float
    min_hip_angle_deg: float
    rep_duration_ms: int
    pose_confidence: float
    rejection_reason: str = ""
    timestamp_ms: int = 0
    hip_below_knee_achieved: bool = False
    max_trunk_lean_deg: float = 0.0
    tracked_side: str = "both"


@dataclass(frozen=True)
class SquatFrameOutput:
    state: SquatState
    valid_reps: int
    invalid_reps: int
    knee_angle_deg: float | None
    hip_angle_deg: float | None
    pose_confidence: float
    quality: MeasurementQuality
    feedback: str
    rep_completed_this_frame: SquatRepRecord | None = None
    tracked_side: str = "both"
    trunk_lean_deg: float | None = None
    form_warnings: tuple[str, ...] = ()


@dataclass
class SquatDetectorConfig:
    standing_knee_angle_min: float = 158.0
    descending_knee_angle_max: float = 145.0
    bottom_knee_angle_max: float = 105.0
    max_forward_trunk_lean_deg: float = 48.0
    min_visibility: float = 0.55
    smoothing_mode: str = "ema"
    smoothing_alpha: float = 0.85


@dataclass
class SquatDetector:
    """
    Stateful squat assessment detector with timestamp-aware smoothing,
    unoccluded side selection, and biomechanical form validation.
    """

    config: SquatDetectorConfig = field(default_factory=SquatDetectorConfig)
    state: SquatState = SquatState.WAITING
    valid_reps: int = 0
    invalid_reps: int = 0
    records: list[SquatRepRecord] = field(default_factory=list)

    _smoother: LandmarkSmoother = field(init=False)
    _rep_start_ms: int | None = None
    _min_knee_angle: float = 180.0
    _min_hip_angle: float = 180.0
    _max_trunk_lean: float = 0.0
    _hip_below_knee: bool = False
    _reached_bottom: bool = False
    _tracked_side: str = "both"
    _confidence_samples: list[float] = field(default_factory=list)

    def __post_init__(self) -> None:
        self._smoother = LandmarkSmoother(
            mode=self.config.smoothing_mode,
            alpha=self.config.smoothing_alpha,
        )

    def process_landmarks(
        self,
        landmarks: Mapping[str, Landmark2D],
        timestamp_ms: int,
    ) -> SquatFrameOutput:
        validation = validate_squat_landmarks(
            landmarks, min_visibility=self.config.min_visibility
        )

        # Fallback: in side-profile, allow tracking when all 8 landmarks exist
        # and at least one full side is clearly visible (far side occluded)
        tracked_side = "both"
        if not validation.is_valid:
            best_side = (
                select_best_visible_side(landmarks, min_visibility=self.config.min_visibility)
                if validation.quality == MeasurementQuality.LOW_VISIBILITY
                else None
            )
            if best_side is None:
                if self.state == SquatState.REP_COMPLETED:
                    self.state = SquatState.WAITING
                return SquatFrameOutput(
                    state=self.state,
                    valid_reps=self.valid_reps,
                    invalid_reps=self.invalid_reps,
                    knee_angle_deg=None,
                    hip_angle_deg=None,
                    pose_confidence=validation.confidence,
                    quality=validation.quality,
                    feedback=validation.warnings[0] if validation.warnings else "Adjust position.",
                    tracked_side="none",
                )
            side_keys = (
                f"{best_side}_shoulder",
                f"{best_side}_hip",
                f"{best_side}_knee",
                f"{best_side}_ankle",
            )
            if any(
                not (0.02 <= landmarks[k].x <= 0.98 and 0.02 <= landmarks[k].y <= 0.98)
                for k in side_keys
            ):
                return SquatFrameOutput(
                    state=self.state,
                    valid_reps=self.valid_reps,
                    invalid_reps=self.invalid_reps,
                    knee_angle_deg=None,
                    hip_angle_deg=None,
                    pose_confidence=validation.confidence,
                    quality=MeasurementQuality.POOR_POSITIONING,
                    feedback="Step back so your full body stays inside the camera frame.",
                    tracked_side=best_side,
                )
            tracked_side = best_side
            pose_conf = round(
                sum(landmarks[k].visibility for k in side_keys) / len(side_keys),
                3,
            )
        else:
            pose_conf = validation.confidence

        smoothed, jump_warnings = self._smoother.smooth(landmarks, timestamp_ms)
        self._tracked_side = tracked_side

        if tracked_side in ("left", "right"):
            s = tracked_side
            knee_angle = round(
                calculate_angle_2d(
                    (smoothed[f"{s}_hip"].x, smoothed[f"{s}_hip"].y),
                    (smoothed[f"{s}_knee"].x, smoothed[f"{s}_knee"].y),
                    (smoothed[f"{s}_ankle"].x, smoothed[f"{s}_ankle"].y),
                ),
                2,
            )
            hip_angle = round(
                calculate_angle_2d(
                    (smoothed[f"{s}_shoulder"].x, smoothed[f"{s}_shoulder"].y),
                    (smoothed[f"{s}_hip"].x, smoothed[f"{s}_hip"].y),
                    (smoothed[f"{s}_knee"].x, smoothed[f"{s}_knee"].y),
                ),
                2,
            )
            hip_y = smoothed[f"{s}_hip"].y
            knee_y = smoothed[f"{s}_knee"].y
            shoulder_pt = smoothed[f"{s}_shoulder"]
            hip_pt = smoothed[f"{s}_hip"]
        else:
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
            knee_angle = round((left_knee + right_knee) / 2.0, 2)

            left_hip = calculate_angle_2d(
                (smoothed["left_shoulder"].x, smoothed["left_shoulder"].y),
                (smoothed["left_hip"].x, smoothed["left_hip"].y),
                (smoothed["left_knee"].x, smoothed["left_knee"].y),
            )
            right_hip = calculate_angle_2d(
                (smoothed["right_shoulder"].x, smoothed["right_shoulder"].y),
                (smoothed["right_hip"].x, smoothed["right_hip"].y),
                (smoothed["right_knee"].x, smoothed["right_knee"].y),
            )
            hip_angle = round((left_hip + right_hip) / 2.0, 2)
            hip_y = (smoothed["left_hip"].y + smoothed["right_hip"].y) / 2.0
            knee_y = (smoothed["left_knee"].y + smoothed["right_knee"].y) / 2.0
            shoulder_pt = Landmark2D(
                x=(smoothed["left_shoulder"].x + smoothed["right_shoulder"].x) / 2.0,
                y=(smoothed["left_shoulder"].y + smoothed["right_shoulder"].y) / 2.0,
            )
            hip_pt = Landmark2D(
                x=(smoothed["left_hip"].x + smoothed["right_hip"].x) / 2.0,
                y=hip_y,
            )

        # Forward trunk inclination relative to vertical (0 deg = upright)
        torso_dx = abs(shoulder_pt.x - hip_pt.x)
        torso_dy = max(1e-6, hip_pt.y - shoulder_pt.y)
        trunk_lean = round(math.degrees(math.atan2(torso_dx, torso_dy)), 2)

        form_warnings: list[str] = list(jump_warnings)
        if trunk_lean > self.config.max_forward_trunk_lean_deg:
            form_warnings.append("Excessive forward trunk lean; keep chest upright.")

        rep_record: SquatRepRecord | None = None
        feedback = "Good posture."

        if self.state in (SquatState.WAITING, SquatState.REP_COMPLETED):
            if knee_angle >= self.config.standing_knee_angle_min:
                self.state = SquatState.STANDING
                feedback = "Ready. Begin your squat."
            else:
                self.state = SquatState.WAITING
                feedback = "Stand upright to begin."

        elif self.state == SquatState.STANDING:
            if knee_angle <= self.config.descending_knee_angle_max:
                self.state = SquatState.DESCENDING
                self._rep_start_ms = timestamp_ms
                self._min_knee_angle = knee_angle
                self._min_hip_angle = hip_angle
                self._max_trunk_lean = trunk_lean
                self._hip_below_knee = hip_y >= knee_y
                self._reached_bottom = False
                self._confidence_samples = [pose_conf]
                feedback = "Descending — keep chest up."
            else:
                feedback = "Stand tall, then lower into a squat."

        elif self.state == SquatState.DESCENDING:
            self._min_knee_angle = min(self._min_knee_angle, knee_angle)
            self._min_hip_angle = min(self._min_hip_angle, hip_angle)
            self._max_trunk_lean = max(self._max_trunk_lean, trunk_lean)
            if hip_y >= knee_y:
                self._hip_below_knee = True
            self._confidence_samples.append(pose_conf)

            if knee_angle <= self.config.bottom_knee_angle_max:
                self.state = SquatState.BOTTOM_POSITION
                self._reached_bottom = True
                feedback = "Good depth! Push back up."
            elif knee_angle >= self.config.standing_knee_angle_min:
                rep_record = self._finalize_rep(
                    timestamp_ms=timestamp_ms,
                    is_valid=False,
                    rejection_reason="Insufficient squat depth",
                )
                self.state = SquatState.STANDING
                feedback = "Rep not counted: squat deeper."
            else:
                feedback = "Lower hips until thighs are parallel."

        elif self.state == SquatState.BOTTOM_POSITION:
            self._min_knee_angle = min(self._min_knee_angle, knee_angle)
            self._min_hip_angle = min(self._min_hip_angle, hip_angle)
            self._max_trunk_lean = max(self._max_trunk_lean, trunk_lean)
            if hip_y >= knee_y:
                self._hip_below_knee = True
            self._confidence_samples.append(pose_conf)

            if knee_angle > self.config.bottom_knee_angle_max + 8.0:
                self.state = SquatState.ASCENDING
                feedback = "Ascending — drive through your heels."
            else:
                feedback = "Hold briefly, then stand up."

        elif self.state == SquatState.ASCENDING:
            self._min_knee_angle = min(self._min_knee_angle, knee_angle)
            self._min_hip_angle = min(self._min_hip_angle, hip_angle)
            self._max_trunk_lean = max(self._max_trunk_lean, trunk_lean)
            if hip_y >= knee_y:
                self._hip_below_knee = True
            self._confidence_samples.append(pose_conf)

            if knee_angle >= self.config.standing_knee_angle_min:
                rep_record = self._finalize_rep(
                    timestamp_ms=timestamp_ms,
                    is_valid=self._reached_bottom,
                    rejection_reason="" if self._reached_bottom else "Insufficient depth",
                )
                self.state = SquatState.REP_COMPLETED
                feedback = "Valid repetition completed!"
            elif knee_angle <= self.config.bottom_knee_angle_max:
                self.state = SquatState.BOTTOM_POSITION
                feedback = "Push back up to standing."
            else:
                feedback = "Keep rising to full standing position."

        return SquatFrameOutput(
            state=self.state,
            valid_reps=self.valid_reps,
            invalid_reps=self.invalid_reps,
            knee_angle_deg=knee_angle,
            hip_angle_deg=hip_angle,
            pose_confidence=pose_conf,
            quality=MeasurementQuality.GOOD,
            feedback=feedback,
            rep_completed_this_frame=rep_record,
            tracked_side=tracked_side,
            trunk_lean_deg=trunk_lean,
            form_warnings=tuple(form_warnings),
        )

    def _finalize_rep(
        self,
        *,
        timestamp_ms: int,
        is_valid: bool,
        rejection_reason: str,
    ) -> SquatRepRecord:
        if is_valid:
            self.valid_reps += 1
        else:
            self.invalid_reps += 1

        total_attempt = self.valid_reps + self.invalid_reps
        duration = max(0, timestamp_ms - (self._rep_start_ms or timestamp_ms))
        avg_conf = (
            sum(self._confidence_samples) / len(self._confidence_samples)
            if self._confidence_samples
            else 0.0
        )
        record = SquatRepRecord(
            rep_number=total_attempt,
            is_valid=is_valid,
            min_knee_angle_deg=round(self._min_knee_angle, 2),
            min_hip_angle_deg=round(self._min_hip_angle, 2),
            rep_duration_ms=duration,
            pose_confidence=round(avg_conf, 3),
            rejection_reason=rejection_reason,
            timestamp_ms=timestamp_ms,
            hip_below_knee_achieved=self._hip_below_knee,
            max_trunk_lean_deg=round(self._max_trunk_lean, 2),
            tracked_side=self._tracked_side,
        )
        self.records.append(record)
        self._rep_start_ms = None
        self._min_knee_angle = 180.0
        self._min_hip_angle = 180.0
        self._max_trunk_lean = 0.0
        self._hip_below_knee = False
        self._reached_bottom = False
        self._confidence_samples = []
        return record
