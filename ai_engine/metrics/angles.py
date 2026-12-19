"""Geometry and angle calculation utilities for pose landmarks."""
import math
from typing import Sequence


def calculate_angle_2d(
    a: Sequence[float],
    b: Sequence[float],
    c: Sequence[float],
) -> float:
    """
    Calculate the interior angle (in degrees, 0..180) at vertex `b`
    formed by points `a -> b -> c`.
    """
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
