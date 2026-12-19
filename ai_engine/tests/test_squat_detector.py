import math
import pytest

from ai_engine.detectors.squat import SquatDetector, SquatState
from ai_engine.validators.pose_validator import Landmark2D, MeasurementQuality


def make_landmarks_for_knee_angle(
    knee_angle_deg: float,
    visibility: float = 0.95,
    offset_x: float = 0.5,
) -> dict[str, Landmark2D]:
    """
    Construct synthetic 2D landmarks where the knee interior angle
    (hip -> knee -> ankle) equals `knee_angle_deg`.
    """
    # Place knee at (offset_x, 0.6), ankle straight down at (offset_x, 0.85)
    knee = Landmark2D(offset_x, 0.6, visibility)
    ankle = Landmark2D(offset_x, 0.85, visibility)

    # Vector knee->ankle is (0, +0.25). Rotate by (180 - knee_angle_deg) to get knee->hip?
    # Actually interior angle between (0, 1) and (dx, dy):
    # If theta = rad(knee_angle_deg), vector (sin(theta), cos(theta)) has dot product cos(theta) with (0, 1).
    theta = math.radians(knee_angle_deg)
    thigh_len = 0.25
    hip_x = offset_x - thigh_len * math.sin(theta)
    hip_y = 0.6 + thigh_len * math.cos(theta)

    hip = Landmark2D(hip_x, hip_y, visibility)
    shoulder = Landmark2D(hip_x, max(0.05, hip_y - 0.22), visibility)

    return {
        "left_shoulder": shoulder,
        "right_shoulder": shoulder,
        "left_hip": hip,
        "right_hip": hip,
        "left_knee": knee,
        "right_knee": knee,
        "left_ankle": ankle,
        "right_ankle": ankle,
    }


def test_valid_squat_rep_state_machine_and_no_duplicate_count():
    detector = SquatDetector()

    # 1. Start standing (175 deg) -> WAITING -> STANDING
    out = detector.process_landmarks(make_landmarks_for_knee_angle(175), timestamp_ms=100)
    assert out.state == SquatState.STANDING
    assert out.valid_reps == 0

    # 2. Descend (135 deg) -> DESCENDING
    out = detector.process_landmarks(make_landmarks_for_knee_angle(135), timestamp_ms=300)
    assert out.state == SquatState.DESCENDING

    # 3. Reach bottom (90 deg) -> BOTTOM_POSITION
    out = detector.process_landmarks(make_landmarks_for_knee_angle(90), timestamp_ms=600)
    assert out.state == SquatState.BOTTOM_POSITION

    # Holding bottom should NOT count a rep yet
    out = detector.process_landmarks(make_landmarks_for_knee_angle(92), timestamp_ms=700)
    assert out.state == SquatState.BOTTOM_POSITION
    assert out.valid_reps == 0

    # 4. Ascend (125 deg) -> ASCENDING
    out = detector.process_landmarks(make_landmarks_for_knee_angle(125), timestamp_ms=900)
    assert out.state == SquatState.ASCENDING
    assert out.valid_reps == 0

    # 5. Return to standing (172 deg) -> REP_COMPLETED
    out = detector.process_landmarks(make_landmarks_for_knee_angle(172), timestamp_ms=1200)
    assert out.state == SquatState.REP_COMPLETED
    assert out.valid_reps == 1
    assert out.invalid_reps == 0
    assert out.rep_completed_this_frame is not None
    assert out.rep_completed_this_frame.is_valid is True
    assert out.rep_completed_this_frame.min_knee_angle_deg <= 95.0

    # 6. Staying standing must NOT duplicate the count
    out = detector.process_landmarks(make_landmarks_for_knee_angle(175), timestamp_ms=1400)
    assert out.state == SquatState.STANDING
    assert out.valid_reps == 1


def test_partial_squat_counted_as_invalid_rep():
    detector = SquatDetector()
    detector.process_landmarks(make_landmarks_for_knee_angle(175), timestamp_ms=100)
    detector.process_landmarks(make_landmarks_for_knee_angle(130), timestamp_ms=300)
    # Stand back up without reaching bottom (<= 105 deg)
    out = detector.process_landmarks(make_landmarks_for_knee_angle(170), timestamp_ms=600)

    assert out.valid_reps == 0
    assert out.invalid_reps == 1
    assert out.rep_completed_this_frame is not None
    assert out.rep_completed_this_frame.is_valid is False
    assert "depth" in out.rep_completed_this_frame.rejection_reason.lower()


def test_missing_landmarks_and_low_visibility_rejected():
    detector = SquatDetector()

    # Missing ankle landmarks
    incomplete = make_landmarks_for_knee_angle(175)
    del incomplete["left_ankle"]
    out = detector.process_landmarks(incomplete, timestamp_ms=100)
    assert out.quality == MeasurementQuality.OCCLUDED
    assert out.knee_angle_deg is None

    # Low visibility
    low_vis = make_landmarks_for_knee_angle(175, visibility=0.25)
    out = detector.process_landmarks(low_vis, timestamp_ms=200)
    assert out.quality == MeasurementQuality.LOW_VISIBILITY
    assert out.knee_angle_deg is None


def test_out_of_frame_landmarks_flagged_as_poor_positioning():
    detector = SquatDetector()
    landmarks = make_landmarks_for_knee_angle(175)
    landmarks["left_ankle"] = Landmark2D(0.5, 0.995, 0.95)
    out = detector.process_landmarks(landmarks, timestamp_ms=100)
    assert out.quality == MeasurementQuality.POOR_POSITIONING
    assert out.knee_angle_deg is None


def test_side_profile_occlusion_falls_back_to_visible_side():
    detector = SquatDetector()
    # Occlude right side, keep left side clearly visible
    for angle, ts in [(175, 100), (135, 300), (90, 600), (125, 900), (172, 1200)]:
        lm = make_landmarks_for_knee_angle(angle)
        lm["right_shoulder"] = Landmark2D(0.5, 0.2, 0.15)
        lm["right_hip"] = Landmark2D(0.5, 0.5, 0.15)
        lm["right_knee"] = Landmark2D(0.5, 0.7, 0.15)
        lm["right_ankle"] = Landmark2D(0.5, 0.85, 0.15)
        out = detector.process_landmarks(lm, timestamp_ms=ts)
        assert out.tracked_side == "left"
        assert out.quality == MeasurementQuality.GOOD

    assert detector.valid_reps == 1


def test_excessive_forward_trunk_lean_generates_warning():
    detector = SquatDetector()
    lm = make_landmarks_for_knee_angle(175)
    # Shift shoulder far forward relative to hip
    lm["left_shoulder"] = Landmark2D(0.15, 0.45, 0.95)
    lm["right_shoulder"] = Landmark2D(0.15, 0.45, 0.95)
    out = detector.process_landmarks(lm, timestamp_ms=100)
    assert out.trunk_lean_deg is not None and out.trunk_lean_deg > 48.0
    assert any("trunk lean" in w.lower() for w in out.form_warnings)
