"""Temporal smoothing, EMA, One Euro filter, and sudden-jump outlier detection."""
from dataclasses import dataclass, field
import math
from typing import Mapping

from ai_engine.validators.pose_validator import Landmark2D


def _smoothing_factor(dt_sec: float, cutoff_hz: float) -> float:
    r = 2.0 * math.pi * cutoff_hz * dt_sec
    return r / (r + 1.0)


@dataclass
class LandmarkSmoother:
    """
    Timestamp-aware landmark smoother supporting Moving Average, EMA,
    and One Euro filtering, plus sudden-jump outlier detection.
    """

    mode: str = "ema"  # "ema" | "moving_average" | "one_euro"
    alpha: float = 0.45
    window_size: int = 4
    min_cutoff_hz: float = 1.2
    beta: float = 0.05
    d_cutoff_hz: float = 1.0
    max_jump_per_sec: float = 4.5  # normalized frame units per second

    _prev_raw: dict[str, Landmark2D] = field(default_factory=dict)
    _prev_smoothed: dict[str, Landmark2D] = field(default_factory=dict)
    _prev_dx: dict[str, tuple[float, float]] = field(default_factory=dict)
    _history: dict[str, list[Landmark2D]] = field(default_factory=dict)
    _last_timestamp_ms: int | None = None

    def reset(self) -> None:
        self._prev_raw.clear()
        self._prev_smoothed.clear()
        self._prev_dx.clear()
        self._history.clear()
        self._last_timestamp_ms = None

    def smooth(
        self,
        landmarks: Mapping[str, Landmark2D],
        timestamp_ms: int,
    ) -> tuple[dict[str, Landmark2D], list[str]]:
        """
        Smooth incoming landmarks using actual frame timestamps.
        Returns (smoothed_landmarks, outlier_warnings).
        """
        dt_sec = (
            max(1e-3, (timestamp_ms - self._last_timestamp_ms) / 1000.0)
            if self._last_timestamp_ms is not None and timestamp_ms > self._last_timestamp_ms
            else 1.0 / 30.0
        )

        smoothed: dict[str, Landmark2D] = {}
        warnings: list[str] = []

        for name, lm in landmarks.items():
            if not (
                math.isfinite(lm.x)
                and math.isfinite(lm.y)
                and math.isfinite(lm.visibility)
            ):
                continue

            prev = self._prev_raw.get(name)
            if prev is not None and self._last_timestamp_ms is not None:
                dist = math.hypot(lm.x - prev.x, lm.y - prev.y)
                speed = dist / dt_sec
                if speed > self.max_jump_per_sec:
                    warnings.append(f"Sudden landmark jump detected on {name}.")
                    # Dampen extreme single-frame spike toward previous smoothed value
                    fallback = self._prev_smoothed.get(name, prev)
                    lm = Landmark2D(
                        x=0.8 * fallback.x + 0.2 * lm.x,
                        y=0.8 * fallback.y + 0.2 * lm.y,
                        visibility=lm.visibility,
                    )

            self._prev_raw[name] = lm

            if self.mode == "moving_average":
                buf = self._history.setdefault(name, [])
                buf.append(lm)
                if len(buf) > max(1, self.window_size):
                    buf.pop(0)
                avg_x = sum(p.x for p in buf) / len(buf)
                avg_y = sum(p.y for p in buf) / len(buf)
                out = Landmark2D(x=avg_x, y=avg_y, visibility=lm.visibility)

            elif self.mode == "one_euro":
                prev_s = self._prev_smoothed.get(name)
                if prev_s is None:
                    out = lm
                    self._prev_dx[name] = (0.0, 0.0)
                else:
                    dx_raw = (lm.x - prev_s.x) / dt_sec
                    dy_raw = (lm.y - prev_s.y) / dt_sec
                    a_d = _smoothing_factor(dt_sec, self.d_cutoff_hz)
                    prev_dx_x, prev_dx_y = self._prev_dx.get(name, (0.0, 0.0))
                    dx_hat = a_d * dx_raw + (1.0 - a_d) * prev_dx_x
                    dy_hat = a_d * dy_raw + (1.0 - a_d) * prev_dx_y
                    self._prev_dx[name] = (dx_hat, dy_hat)

                    cutoff_x = self.min_cutoff_hz + self.beta * abs(dx_hat)
                    cutoff_y = self.min_cutoff_hz + self.beta * abs(dy_hat)
                    ax = _smoothing_factor(dt_sec, cutoff_x)
                    ay = _smoothing_factor(dt_sec, cutoff_y)
                    out = Landmark2D(
                        x=ax * lm.x + (1.0 - ax) * prev_s.x,
                        y=ay * lm.y + (1.0 - ay) * prev_s.y,
                        visibility=lm.visibility,
                    )

            else:  # "ema"
                prev_s = self._prev_smoothed.get(name)
                if prev_s is None:
                    out = lm
                else:
                    out = Landmark2D(
                        x=self.alpha * lm.x + (1.0 - self.alpha) * prev_s.x,
                        y=self.alpha * lm.y + (1.0 - self.alpha) * prev_s.y,
                        visibility=lm.visibility,
                    )

            self._prev_smoothed[name] = out
            smoothed[name] = out

        self._last_timestamp_ms = timestamp_ms
        return smoothed, warnings
