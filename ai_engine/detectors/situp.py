"""Sit-up movement state machine, smoothing, and biomechanical validator."""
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
    knee_bend_in_range: bool = True
    foot_stable: bool = True
    tracked_side: str = "both"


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
    knee_angle_deg: float | None = None
    tracked_side: str = "both"
    form_warnings: tuple[str, ...] = ()


@dataclass
class SitupDetectorConfig:
    lying_hip_angle_min: float = 135.0
    ascending_hip_angle_max: float = 120.0
    top_hip_angle_max: float = 75.0
    knee_angle_min: float = 70.0
    knee_angle_max: float = 110.0
    max_ankle_displacement: float = 0.06
    min_visibility: float = 0.55
    smoothing_mode: str = "ema"
    smoothing_alpha: float = 0.85


@dataclass
class SitupDetector:
    """
    Stateful sit-up detector using shoulder-hip-knee interior angle,
    knee-bend range checking, foot stability, and optional ear/neck review warnings.
    """

    config: SitupDetectorConfig = field(default_factory=SitupDetectorConfig)
    state: SitupState = SitupState.WAITING
    valid_reps: int = 0
    invalid_reps: int = 0
    records: list[SitupRepRecord] = field(default_factory=list)

    _smoother: LandmarkSmoother = field(init=False)
    _rep_start_ms: int | None = None
    _min_hip_angle: float = 180.0
    _reached_top: bool = False
    _baseline_ankle: tuple[float, float] | None = None
    _foot_stable: bool = True
    _knee_in_range: bool = True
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
    ) -> SitupFrameOutput:
        validation = validate_squat_landmarks(
            landmarks, min_visibility=self.config.min_visibility
        )

        tracked_side = "both"
        if not validation.is_valid:
            best_side = (
                select_best_visible_side(landmarks, min_visibility=self.config.min_visibility)
                if validation.quality == MeasurementQuality.LOW_VISIBILITY
                else None
            )
            if best_side is None:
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
                    tracked_side="none",
                )
            side_keys = (
                f"{best_side}_shoulder",
                f"{best_side}_hip",
                f"{best_side}_knee",
                f"{best_side}_ankle",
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
            hip_angle = round(
                calculate_angle_2d(
                    (smoothed[f"{s}_shoulder"].x, smoothed[f"{s}_shoulder"].y),
                    (smoothed[f"{s}_hip"].x, smoothed[f"{s}_hip"].y),
                    (smoothed[f"{s}_knee"].x, smoothed[f"{s}_knee"].y),
                ),
                2,
            )
            knee_angle = round(
                calculate_angle_2d(
                    (smoothed[f"{s}_hip"].x, smoothed[f"{s}_hip"].y),
                    (smoothed[f"{s}_knee"].x, smoothed[f"{s}_knee"].y),
                    (smoothed[f"{s}_ankle"].x, smoothed[f"{s}_ankle"].y),
                ),
                2,
            )
            ankle_pt = (smoothed[f"{s}_ankle"].x, smoothed[f"{s}_ankle"].y)
        else:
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
            ankle_pt = (
                (smoothed["left_ankle"].x + smoothed["right_ankle"].x) / 2.0,
                (smoothed["left_ankle"].y + smoothed["right_ankle"].y) / 2.0,
            )

        form_warnings: list[str] = list(jump_warnings)
        knee_ok = self.config.knee_angle_min <= knee_angle <= self.config.knee_angle_max
        if not knee_ok:
            form_warnings.append(
                f"Knee bend ({knee_angle}°) outside target {self.config.knee_angle_min:.0f}°–{self.config.knee_angle_max:.0f}°."
            )

        if self._baseline_ankle is None:
            self._baseline_ankle = ankle_pt
        ankle_shift = math.hypot(
            ankle_pt[0] - self._baseline_ankle[0],
            ankle_pt[1] - self._baseline_ankle[1],
        )
        foot_ok = ankle_shift <= self.config.max_ankle_displacement
        if not foot_ok:
            form_warnings.append("Keep feet planted on the ground during sit-ups.")

        # Optional ear-shoulder-hip neck flexion review indicator
        ear_key = f"{tracked_side}_ear" if tracked_side in ("left", "right") else "left_ear"
        sh_key = f"{tracked_side}_shoulder" if tracked_side in ("left", "right") else "left_shoulder"
        hip_key = f"{tracked_side}_hip" if tracked_side in ("left", "right") else "left_hip"
        if ear_key in smoothed and smoothed[ear_key].visibility >= self.config.min_visibility:
            neck_angle = calculate_angle_2d(
                (smoothed[ear_key].x, smoothed[ear_key].y),
                (smoothed[sh_key].x, smoothed[sh_key].y),
                (smoothed[hip_key].x, smoothed[hip_key].y),
            )
            if neck_angle < 125.0:
                form_warnings.append("Forward neck flexion detected (for coach review).")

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
                self._foot_stable = foot_ok
                self._knee_in_range = knee_ok
                self._confidence_samples = [pose_conf]
                feedback = "Curling up..."

        elif self.state == SitupState.ASCENDING:
            self._min_hip_angle = min(self._min_hip_angle, hip_angle)
            self._foot_stable = self._foot_stable and foot_ok
            self._knee_in_range = self._knee_in_range and knee_ok
            self._confidence_samples.append(pose_conf)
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
            self._foot_stable = self._foot_stable and foot_ok
            self._confidence_samples.append(pose_conf)
            if hip_angle > self.config.top_hip_angle_max + 10.0:
                self.state = SitupState.DESCENDING
                feedback = "Lowering torso..."

        elif self.state == SitupState.DESCENDING:
            self._min_hip_angle = min(self._min_hip_angle, hip_angle)
            self._foot_stable = self._foot_stable and foot_ok
            self._confidence_samples.append(pose_conf)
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
            pose_confidence=pose_conf,
            quality=MeasurementQuality.GOOD,
            feedback=feedback,
            rep_completed_this_frame=rep_record,
            knee_angle_deg=knee_angle,
            tracked_side=tracked_side,
            form_warnings=tuple(form_warnings),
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
            knee_bend_in_range=self._knee_in_range,
            foot_stable=self._foot_stable,
            tracked_side=self._tracked_side,
        )
        self.records.append(record)
        self._rep_start_ms = None
        self._min_hip_angle = 180.0
        self._reached_top = False
        self._foot_stable = True
        self._knee_in_range = True
        self._confidence_samples = []
        return record
