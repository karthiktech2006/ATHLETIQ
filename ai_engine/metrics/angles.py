"""Geometry, joint-angle, and body-relative displacement utilities."""
import math
from typing import Sequence


def _is_finite_point(pt: Sequence[float]) -> bool:
    return len(pt) >= 2 and math.isfinite(pt[0]) and math.isfinite(pt[1])


def calculate_angle_2d(
    a: Sequence[float],
    b: Sequence[float],
    c: Sequence[float],
) -> float:
    """
    Calculate the interior angle (in degrees, 0..180) at vertex `b`
    formed by points `a -> b -> c` using vectors BA = A - B and BC = C - B.
    """
    if not (_is_finite_point(a) and _is_finite_point(b) and _is_finite_point(c)):
        raise ValueError("Landmark coordinates must be finite numbers.")

    ba_x = a[0] - b[0]
    ba_y = a[1] - b[1]
    bc_x = c[0] - b[0]
    bc_y = c[1] - b[1]

    mag_ba = math.hypot(ba_x, ba_y)
    mag_bc = math.hypot(bc_x, bc_y)
    if mag_ba < 1e-6 or mag_bc < 1e-6:
        raise ValueError("Degenerate landmark points with zero segment length.")

    cos_angle = (ba_x * bc_x + ba_y * bc_y) / (mag_ba * mag_bc)
    cos_angle = max(-1.0, min(1.0, cos_angle))
    return math.degrees(math.acos(cos_angle))


def normalized_distance_2d(a: Sequence[float], b: Sequence[float]) -> float:
    """Euclidean distance between two 2D points."""
    if not (_is_finite_point(a) and _is_finite_point(b)):
        raise ValueError("Landmark coordinates must be finite numbers.")
    return math.hypot(a[0] - b[0], a[1] - b[1])


def body_relative_displacement(
    baseline_y: float,
    current_y: float,
    reference_span: float,
) -> float:
    """
    Compute upward vertical displacement normalized by a body-segment span.
    Positive values indicate upward movement (smaller image Y).
    """
    if not (
        math.isfinite(baseline_y)
        and math.isfinite(current_y)
        and math.isfinite(reference_span)
    ):
        raise ValueError("Displacement inputs must be finite numbers.")
    if reference_span <= 1e-6:
        raise ValueError("Reference span must be positive.")
    return (baseline_y - current_y) / reference_span
