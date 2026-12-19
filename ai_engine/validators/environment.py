"""Camera, lighting, multi-person session consistency, and real FPS monitoring."""
from collections import deque
from dataclasses import dataclass, field


@dataclass(frozen=True)
class EnvironmentCheckResult:
    is_acceptable: bool
    lighting_status: str  # "GOOD" | "TOO_DARK" | "OVEREXPOSED"
    person_status: str  # "SINGLE_ATHLETE" | "NO_ATHLETE" | "MULTIPLE_PEOPLE"
    warnings: tuple[str, ...]


def evaluate_environment(
    *,
    detected_poses_count: int,
    mean_luma: float | None = None,
    min_luma: float = 45.0,
    max_luma: float = 225.0,
) -> EnvironmentCheckResult:
    """
    Validate scene readiness before or during an assessment:
    - Rejects empty frames or multiple people in frame (no silent subject switching).
    - Flags underexposed or overexposed lighting when frame luma is provided.
    """
    warnings: list[str] = []

    if detected_poses_count == 0:
        person_status = "NO_ATHLETE"
        warnings.append("No athlete detected in frame. Step clearly into view.")
    elif detected_poses_count > 1:
        person_status = "MULTIPLE_PEOPLE"
        warnings.append(
            "Multiple people detected in frame. Position yourself alone before continuing."
        )
    else:
        person_status = "SINGLE_ATHLETE"

    lighting_status = "GOOD"
    if mean_luma is not None:
        if mean_luma < min_luma:
            lighting_status = "TOO_DARK"
            warnings.append("Lighting is too dark. Move to a brighter area.")
        elif mean_luma > max_luma:
            lighting_status = "OVEREXPOSED"
            warnings.append("Scene is overexposed. Avoid direct backlighting.")

    is_acceptable = person_status == "SINGLE_ATHLETE" and lighting_status == "GOOD"
    return EnvironmentCheckResult(
        is_acceptable=is_acceptable,
        lighting_status=lighting_status,
        person_status=person_status,
        warnings=tuple(warnings),
    )


@dataclass
class FPSMonitor:
    """Measures actual frame-processing rate from real timestamps."""

    window_size: int = 30
    _timestamps_ms: deque[int] = field(default_factory=deque)

    def record_frame(self, timestamp_ms: int) -> float:
        self._timestamps_ms.append(timestamp_ms)
        if len(self._timestamps_ms) > self.window_size:
            self._timestamps_ms.popleft()
        return self.current_fps()

    def current_fps(self) -> float:
        if len(self._timestamps_ms) < 2:
            return 0.0
        span_ms = self._timestamps_ms[-1] - self._timestamps_ms[0]
        if span_ms <= 0:
            return 0.0
        return round(((len(self._timestamps_ms) - 1) * 1000.0) / span_ms, 1)
