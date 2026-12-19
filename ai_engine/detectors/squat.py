"""Squat movement state machine and repetition validator."""
from dataclasses import dataclass, field
from enum import Enum
from typing import Mapping

from ai_engine.metrics.angles import calculate_angle_2d
from ai_engine.validators.pose_validator import (
    Landmark2D,
    MeasurementQuality,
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


@dataclass
class SquatDetectorConfig:
    standing_knee_angle_min: float = 158.0
    descending_knee_angle_max: float = 145.0
    bottom_knee_angle_max: float = 105.0
    min_visibility: float = 0.55


@dataclass
class SquatDetector:
    """
    Stateful squat assessment detector.
    Prevents duplicate rep counting and flags partial squats as invalid reps.
    """

    config: SquatDetectorConfig = field(default_factory=SquatDetectorConfig)
    state: SquatState = SquatState.WAITING
    valid_reps: int = 0
    invalid_reps: int = 0
    records: list[SquatRepRecord] = field(default_factory=list)

    _rep_start_ms: int | None = None
    _min_knee_angle: float = 180.0
    _min_hip_angle: float = 180.0
    _reached_bottom: bool = False
    _confidence_samples: list[float] = field(default_factory=list)

    def process_landmarks(
        self,
        landmarks: Mapping[str, Landmark2D],
        timestamp_ms: int,
    ) -> SquatFrameOutput:
        validation = validate_squat_landmarks(
            landmarks, min_visibility=self.config.min_visibility
        )
        if not validation.is_valid:
            # Pause progression on invalid landmarks; never treat missing landmarks as reps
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
            )

        left_knee = calculate_angle_2d(
            (landmarks["left_hip"].x, landmarks["left_hip"].y),
            (landmarks["left_knee"].x, landmarks["left_knee"].y),
            (landmarks["left_ankle"].x, landmarks["left_ankle"].y),
        )
        right_knee = calculate_angle_2d(
            (landmarks["right_hip"].x, landmarks["right_hip"].y),
            (landmarks["right_knee"].x, landmarks["right_knee"].y),
            (landmarks["right_ankle"].x, landmarks["right_ankle"].y),
        )
        knee_angle = round((left_knee + right_knee) / 2.0, 2)

        left_hip = calculate_angle_2d(
            (landmarks["left_shoulder"].x, landmarks["left_shoulder"].y),
            (landmarks["left_hip"].x, landmarks["left_hip"].y),
            (landmarks["left_knee"].x, landmarks["left_knee"].y),
        )
        right_hip = calculate_angle_2d(
            (landmarks["right_shoulder"].x, landmarks["right_shoulder"].y),
            (landmarks["right_hip"].x, landmarks["right_hip"].y),
            (landmarks["right_knee"].x, landmarks["right_knee"].y),
        )
        hip_angle = round((left_hip + right_hip) / 2.0, 2)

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
                self._reached_bottom = False
                self._confidence_samples = [validation.confidence]
                feedback = "Descending — keep chest up."
            else:
                feedback = "Stand tall, then lower into a squat."

        elif self.state == SquatState.DESCENDING:
            self._min_knee_angle = min(self._min_knee_angle, knee_angle)
            self._min_hip_angle = min(self._min_hip_angle, hip_angle)
            self._confidence_samples.append(validation.confidence)

            if knee_angle <= self.config.bottom_knee_angle_max:
                self.state = SquatState.BOTTOM_POSITION
                self._reached_bottom = True
                feedback = "Good depth! Push back up."
            elif knee_angle >= self.config.standing_knee_angle_min:
                # Returned to standing without hitting bottom depth -> invalid rep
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
            self._confidence_samples.append(validation.confidence)

            if knee_angle > self.config.bottom_knee_angle_max + 8.0:
                self.state = SquatState.ASCENDING
                feedback = "Ascending — drive through your heels."
            else:
                feedback = "Hold briefly, then stand up."

        elif self.state == SquatState.ASCENDING:
            self._min_knee_angle = min(self._min_knee_angle, knee_angle)
            self._min_hip_angle = min(self._min_hip_angle, hip_angle)
            self._confidence_samples.append(validation.confidence)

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
            pose_confidence=validation.confidence,
            quality=validation.quality,
            feedback=feedback,
            rep_completed_this_frame=rep_record,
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
        )
        self.records.append(record)
        self._rep_start_ms = None
        self._min_knee_angle = 180.0
        self._min_hip_angle = 180.0
        self._reached_bottom = False
        self._confidence_samples = []
        return record
