import math
from ai_engine.detectors.situp import SitupDetector, SitupState
from ai_engine.detectors.vertical_jump import JumpState, VerticalJumpEstimator
from ai_engine.validators.pose_validator import Landmark2D


def make_situp_landmarks(hip_angle_deg: float, visibility: float = 0.95) -> dict[str, Landmark2D]:
    hip = Landmark2D(0.5, 0.7, visibility)
    knee = Landmark2D(0.7, 0.7, visibility)
    ankle = Landmark2D(0.85, 0.85, visibility)
    theta = math.radians(hip_angle_deg)
    torso_len = 0.25
    shoulder = Landmark2D(
        0.5 + torso_len * math.cos(theta),
        0.7 - torso_len * math.sin(theta),
        visibility,
    )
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


def test_situp_valid_rep_and_partial_rejection():
    detector = SitupDetector()
    assert detector.process_landmarks(make_situp_landmarks(150), 100).state == SitupState.LYING
    assert detector.process_landmarks(make_situp_landmarks(105), 300).state == SitupState.ASCENDING
    assert detector.process_landmarks(make_situp_landmarks(60), 600).state == SitupState.TOP_POSITION
    assert detector.process_landmarks(make_situp_landmarks(95), 900).state == SitupState.DESCENDING
    out = detector.process_landmarks(make_situp_landmarks(148), 1200)
    assert out.state == SitupState.REP_COMPLETED
    assert out.valid_reps == 1

    # Partial situp
    detector.process_landmarks(make_situp_landmarks(150), 1400)
    detector.process_landmarks(make_situp_landmarks(105), 1600)
    partial = detector.process_landmarks(make_situp_landmarks(145), 1800)
    assert partial.valid_reps == 1
    assert partial.invalid_reps == 1


def test_vertical_jump_estimator_records_attempt():
    estimator = VerticalJumpEstimator(athlete_height_cm=170.0)
    standing = {
        "left_shoulder": Landmark2D(0.45, 0.25, 0.95),
        "right_shoulder": Landmark2D(0.55, 0.25, 0.95),
        "left_hip": Landmark2D(0.45, 0.55, 0.95),
        "right_hip": Landmark2D(0.55, 0.55, 0.95),
        "left_knee": Landmark2D(0.45, 0.72, 0.95),
        "right_knee": Landmark2D(0.55, 0.72, 0.95),
        "left_ankle": Landmark2D(0.45, 0.90, 0.95),
        "right_ankle": Landmark2D(0.55, 0.90, 0.95),
    }
    assert estimator.calibrate_standing(standing) is True

    # Peak jump: both hips AND ankles move up
    peak = dict(standing)
    peak["left_hip"] = Landmark2D(0.45, 0.43, 0.95)
    peak["right_hip"] = Landmark2D(0.55, 0.43, 0.95)
    peak["left_ankle"] = Landmark2D(0.45, 0.78, 0.95)
    peak["right_ankle"] = Landmark2D(0.55, 0.78, 0.95)
    estimator.process_landmarks(peak, 200)
    estimator.process_landmarks(peak, 250)

    # Landing back at baseline
    out = estimator.process_landmarks(standing, 500)
    attempt = out.latest_attempt
    assert attempt is not None
    assert attempt.attempt_number == 1
    assert attempt.is_valid is True
    assert attempt.normalized_displacement > 0.1
    assert attempt.estimated_height_cm is not None
    assert attempt.is_calibrated_approximation is True


def test_vertical_jump_rejects_hip_movement_without_ankle_clearance():
    estimator = VerticalJumpEstimator(athlete_height_cm=170.0)
    standing = {
        "left_shoulder": Landmark2D(0.45, 0.25, 0.95),
        "right_shoulder": Landmark2D(0.55, 0.25, 0.95),
        "left_hip": Landmark2D(0.45, 0.55, 0.95),
        "right_hip": Landmark2D(0.55, 0.55, 0.95),
        "left_knee": Landmark2D(0.45, 0.72, 0.95),
        "right_knee": Landmark2D(0.55, 0.72, 0.95),
        "left_ankle": Landmark2D(0.45, 0.90, 0.95),
        "right_ankle": Landmark2D(0.55, 0.90, 0.95),
    }
    estimator.calibrate_standing(standing)
    assert estimator.state == JumpState.IDLE

    # Move hips up without lifting ankles off ground
    fake = dict(standing)
    fake["left_hip"] = Landmark2D(0.45, 0.45, 0.95)
    fake["right_hip"] = Landmark2D(0.55, 0.45, 0.95)
    estimator.process_landmarks(fake, 200)
    estimator.process_landmarks(fake, 250)
    out = estimator.process_landmarks(standing, 500)
    assert out.latest_attempt is not None
    assert out.latest_attempt.is_valid is False
    assert "ankle" in out.latest_attempt.rejection_reason.lower()


def test_situp_flags_foot_movement_and_neck_flexion_for_review():
    detector = SitupDetector()
    base = make_situp_landmarks(150)
    detector.process_landmarks(base, 100)

    # Move ankles significantly & add forward ear position
    moved = make_situp_landmarks(105)
    moved["left_ankle"] = Landmark2D(0.95, 0.70, 0.95)
    moved["right_ankle"] = Landmark2D(0.95, 0.70, 0.95)
    moved["left_ear"] = Landmark2D(
        moved["left_shoulder"].x + 0.08,
        moved["left_shoulder"].y + 0.05,
        0.95,
    )
    out = detector.process_landmarks(moved, 300)
    assert any("feet planted" in w.lower() for w in out.form_warnings)
    assert any("neck flexion" in w.lower() for w in out.form_warnings)
