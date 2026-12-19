import time
from ai_engine.detectors.squat import SquatDetector
from ai_engine.tests.test_squat_detector import make_landmarks_for_knee_angle
from ai_engine.validators.environment import FPSMonitor, evaluate_environment


def test_environment_rejects_multiple_people_and_poor_lighting():
    ok = evaluate_environment(detected_poses_count=1, mean_luma=120.0)
    assert ok.is_acceptable is True

    multi = evaluate_environment(detected_poses_count=2, mean_luma=120.0)
    assert multi.is_acceptable is False
    assert multi.person_status == "MULTIPLE_PEOPLE"

    dark = evaluate_environment(detected_poses_count=1, mean_luma=20.0)
    assert dark.is_acceptable is False
    assert dark.lighting_status == "TOO_DARK"


def test_fps_monitor_computes_real_rate():
    fps_mon = FPSMonitor(window_size=10)
    assert fps_mon.record_frame(0) == 0.0
    for i in range(1, 10):
        fps = fps_mon.record_frame(i * 33)
    assert 29.0 <= fps <= 31.0


def test_squat_synthetic_5_rep_benchmark_precision():
    detector = SquatDetector()
    t = 0
    # 3 valid reps + 2 invalid partial reps
    sequence = [
        # Valid rep 1
        175, 140, 110, 90, 125, 172,
        # Invalid partial rep 1
        175, 130, 172,
        # Valid rep 2
        175, 138, 92, 130, 170,
        # Invalid partial rep 2
        175, 128, 172,
        # Valid rep 3
        175, 140, 88, 125, 173,
    ]
    start = time.perf_counter()
    for angle in sequence:
        detector.process_landmarks(make_landmarks_for_knee_angle(angle), timestamp_ms=t)
        t += 100
    elapsed = time.perf_counter() - start

    assert detector.valid_reps == 3
    assert detector.invalid_reps == 2
    assert elapsed < 0.5
