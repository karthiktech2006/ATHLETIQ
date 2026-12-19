import math
import pytest

from ai_engine.metrics.angles import (
    body_relative_displacement,
    calculate_angle_2d,
    normalized_distance_2d,
)
from ai_engine.pose.smoothing import LandmarkSmoother
from ai_engine.validators.pose_validator import (
    Landmark2D,
    select_best_visible_side,
    validate_squat_landmarks,
)


def test_calculate_angle_2d_known_geometries():
    assert calculate_angle_2d((0, 1), (0, 0), (1, 0)) == pytest.approx(90.0, abs=1e-4)
    assert calculate_angle_2d((-1, 0), (0, 0), (1, 0)) == pytest.approx(180.0, abs=1e-4)
    assert calculate_angle_2d((1, 0), (0, 0), (1, 0)) == pytest.approx(0.0, abs=1e-4)
    assert calculate_angle_2d((1, 1), (0, 0), (1, 0)) == pytest.approx(45.0, abs=1e-4)


def test_calculate_angle_2d_rejects_degenerate_and_nan():
    with pytest.raises(ValueError):
        calculate_angle_2d((0, 0), (0, 0), (1, 0))
    with pytest.raises(ValueError):
        calculate_angle_2d((math.nan, 0), (0, 0), (1, 0))


def test_distance_and_body_relative_displacement():
    assert normalized_distance_2d((0, 0), (3, 4)) == pytest.approx(5.0)
    assert body_relative_displacement(0.6, 0.4, 0.5) == pytest.approx(0.4)


def test_landmark_smoother_reduces_jitter_and_flags_jumps():
    smoother = LandmarkSmoother(mode="ema", alpha=0.5, max_jump_per_sec=3.0)
    s1, w1 = smoother.smooth({"left_hip": Landmark2D(0.5, 0.5, 0.9)}, timestamp_ms=0)
    assert w1 == []
    assert s1["left_hip"].y == pytest.approx(0.5)

    # Normal small step
    s2, w2 = smoother.smooth({"left_hip": Landmark2D(0.5, 0.52, 0.9)}, timestamp_ms=33)
    assert w2 == []
    assert 0.5 < s2["left_hip"].y < 0.52

    # Sudden unrealistic spike in 33ms
    _, w3 = smoother.smooth({"left_hip": Landmark2D(0.5, 0.95, 0.9)}, timestamp_ms=66)
    assert len(w3) == 1
    assert "jump" in w3[0].lower()


def test_one_euro_smoother_tracks_smoothly():
    smoother = LandmarkSmoother(mode="one_euro")
    smoother.smooth({"left_knee": Landmark2D(0.5, 0.6, 0.95)}, timestamp_ms=0)
    out, warnings = smoother.smooth({"left_knee": Landmark2D(0.5, 0.62, 0.95)}, timestamp_ms=33)
    assert warnings == []
    assert 0.6 < out["left_knee"].y <= 0.62


def test_select_best_visible_side_prefers_unoccluded_side():
    landmarks = {
        "left_shoulder": Landmark2D(0.5, 0.2, 0.92),
        "left_hip": Landmark2D(0.5, 0.5, 0.94),
        "left_knee": Landmark2D(0.5, 0.7, 0.90),
        "left_ankle": Landmark2D(0.5, 0.9, 0.91),
        "right_shoulder": Landmark2D(0.5, 0.2, 0.30),
        "right_hip": Landmark2D(0.5, 0.5, 0.25),
        "right_knee": Landmark2D(0.5, 0.7, 0.40),
        "right_ankle": Landmark2D(0.5, 0.9, 0.35),
    }
    assert select_best_visible_side(landmarks) == "left"


def test_validate_squat_landmarks_rejects_nan():
    landmarks = {
        name: Landmark2D(0.5, 0.5, 0.9)
        for name in (
            "left_shoulder",
            "left_hip",
            "left_knee",
            "left_ankle",
            "right_shoulder",
            "right_hip",
            "right_knee",
            "right_ankle",
        )
    }
    landmarks["left_knee"] = Landmark2D(math.nan, 0.5, 0.9)
    res = validate_squat_landmarks(landmarks)
    assert res.is_valid is False
