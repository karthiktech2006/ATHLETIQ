"""Sit-up movement state machine and repetition validator."""
from dataclasses import dataclass, field
from enum import Enum
from typing import Mapping

from ai_engine.metrics.angles import calculate_angle_2d
from ai_engine.validators.pose_validator import (
    Landmark2D,
    MeasurementQuality,
    validate_squat_landmarks,
)


class SitupState(str, Enum):
    WAITING = "WAITING"
    LYING = "LYING"
    ASCENDING = "ASCENDING"
    TOP_POSITION = "TOP_POSITION"
    DESCENDING = "DESCENDING"
    REP_COMPLETED = "REP_COMPLETED"


@dataclass(frozen=True)
class SitupRepRecord:
    rep_number: int
    is_valid: bool
    min_hip_angle_deg: float
    rep_duration_ms: int
    pose_confidence: float
    rejection_reason: str = ""
    timestamp_ms: int = 0


@dataclass(frozen=True)
class SitupFrameOutput:
    state: SitupState
    valid_reps: int
    invalid_reps: int
    hip_angle_deg: float | None
    pose_confidence: float
    quality: MeasurementQuality
    feedback: str
    rep_completed_this_frame: SitupRepRecord | None = None


@dataclass
class SitupDetectorConfig:
    lying_hip_angle_min: float = 135.0
    ascending_hip_angle_max: float = 120.0
    top_hip_angle_max: float = 75.0
    min_visibility: float = 0.55


@dataclass
class SitupDetector:
    """Stateful sit-up detector using shoulder-hip-knee interior angle."""

    config: SitupDetectorConfig = field(default_factory=SitupDetectorConfig)
    state: SitupState = SitupState.WAITING
    valid_reps: int = 0
    invalid_reps: int = 0
    records: list[SitupRepRecord] = field(default_factory=list)

    _rep_start_ms: int | None = None
    _min_hip_angle: float = 180.0
    _reached_top: bool = False
    _confidence_samples: list[float] = field(default_factory=list)

    def process_landmarks(
        self,
        landmarks: Mapping[str, Landmark2D],
        timestamp_ms: int,
    ) -> SitupFrameOutput:
        validation = validate_squat_landmarks(
            landmarks, min_visibility=self.config.min_visibility
        )
        if not validation.is_valid:
            if self.state == SitupState.REP_COMPLETED:
                self.state = SitupState.WAITING
            return SitupFrameOutput(
                state=self.state,
                valid_reps=self.valid_reps,
                invalid_reps=self.invalid_reps,
                hip_angle_deg=None,
                pose_confidence=validation.confidence,
                quality=validation.quality,
                feedback=validation.warnings[0] if validation.warnings else "Adjust side-view position.",
            )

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

        rep_record: SitupRepRecord | None = None
        feedback = "Maintain side-profile view."

        if self.state in (SitupState.WAITING, SitupState.REP_COMPLETED):
            if hip_angle >= self.config.lying_hip_angle_min:
                self.state = SitupState.LYING
                feedback = "Lying position detected. Curl up to begin."
            else:
                self.state = SitupState.WAITING
                feedback = "Lie back with knees bent to start."

        elif self.state == SitupState.LYING:
            if hip_angle <= self.config.ascending_hip_angle_max:
                self.state = SitupState.ASCENDING
                self._rep_start_ms = timestamp_ms
                self._min_hip_angle = hip_angle
                self._reached_top = False
                self._confidence_samples = [validation.confidence]
                feedback = "Curling up..."

        elif self.state == SitupState.ASCENDING:
            self._min_hip_angle = min(self._min_hip_angle, hip_angle)
            self._confidence_samples.append(validation.confidence)
            if hip_angle <= self.config.top_hip_angle_max:
                self.state = SitupState.TOP_POSITION
                self._reached_top = True
                feedback = "Top position reached! Lower back down."
            elif hip_angle >= self.config.lying_hip_angle_min:
                rep_record = self._finalize_rep(
                    timestamp_ms=timestamp_ms,
                    is_valid=False,
                    rejection_reason="Incomplete torso curl",
                )
                self.state = SitupState.LYING
                feedback = "Rep not counted: curl higher toward knees."

        elif self.state == SitupState.TOP_POSITION:
            self._min_hip_angle = min(self._min_hip_angle, hip_angle)
            self._confidence_samples.append(validation.confidence)
            if hip_angle > self.config.top_hip_angle_max + 10.0:
                self.state = SitupState.DESCENDING
                feedback = "Lowering torso..."

        elif self.state == SitupState.DESCENDING:
            self._min_hip_angle = min(self._min_hip_angle, hip_angle)
            self._confidence_samples.append(validation.confidence)
            if hip_angle >= self.config.lying_hip_angle_min:
                rep_record = self._finalize_rep(
                    timestamp_ms=timestamp_ms,
                    is_valid=self._reached_top,
                    rejection_reason="" if self._reached_top else "Incomplete torso curl",
                )
                self.state = SitupState.REP_COMPLETED
                feedback = "Valid sit-up completed!"
            elif hip_angle <= self.config.top_hip_angle_max:
                self.state = SitupState.TOP_POSITION

        return SitupFrameOutput(
            state=self.state,
            valid_reps=self.valid_reps,
            invalid_reps=self.invalid_reps,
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
    ) -> SitupRepRecord:
        if is_valid:
            self.valid_reps += 1
        else:
            self.invalid_reps += 1

        total = self.valid_reps + self.invalid_reps
        duration = max(0, timestamp_ms - (self._rep_start_ms or timestamp_ms))
        avg_conf = (
            sum(self._confidence_samples) / len(self._confidence_samples)
            if self._confidence_samples
            else 0.0
        )
        record = SitupRepRecord(
            rep_number=total,
            is_valid=is_valid,
            min_hip_angle_deg=round(self._min_hip_angle, 2),
            rep_duration_ms=duration,
            pose_confidence=round(avg_conf, 3),
            rejection_reason=rejection_reason,
            timestamp_ms=timestamp_ms,
        )
        self.records.append(record)
        self._rep_start_ms = None
        self._min_hip_angle = 180.0
        self._reached_top = False
        self._confidence_samples = []
        return record
