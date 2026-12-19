import { describe, expect, it } from "vitest";
import type { SquatLandmarkSet } from "@/utils/squatDetector";
import { VerticalJumpEstimator } from "@/utils/verticalJumpEstimator";

function makeStandingFrame(hipY = 0.55, visibility = 0.95): SquatLandmarkSet {
  return {
    left_shoulder: { x: 0.45, y: 0.25, visibility },
    right_shoulder: { x: 0.55, y: 0.25, visibility },
    left_hip: { x: 0.45, y: hipY, visibility },
    right_hip: { x: 0.55, y: hipY, visibility },
    left_knee: { x: 0.45, y: 0.72, visibility },
    right_knee: { x: 0.55, y: 0.72, visibility },
    left_ankle: { x: 0.45, y: 0.9, visibility },
    right_ankle: { x: 0.55, y: 0.9, visibility },
  };
}

describe("VerticalJumpEstimator", () => {
  it("calibrates standing baseline after 5 stable frames and records up to 3 jumps", () => {
    const estimator = new VerticalJumpEstimator(170);

    // 5 stable standing frames -> BASELINE -> READY
    for (let i = 0; i < 4; i++) {
      const out = estimator.processLandmarks(makeStandingFrame(0.55), i * 50);
      expect(out.state).toBe("BASELINE");
      expect(out.calibrated).toBe(false);
    }
    const ready = estimator.processLandmarks(makeStandingFrame(0.55), 250);
    expect(ready.state).toBe("READY");
    expect(ready.calibrated).toBe(true);

    // Perform 3 jumps with cooldown between landings
    for (let j = 0; j < 3; j++) {
      const tBase = 1000 + j * 2000;
      // Takeoff
      estimator.processLandmarks(makeStandingFrame(0.45), tBase);
      estimator.processLandmarks(makeStandingFrame(0.4), tBase + 50);
      // Peak flight
      estimator.processLandmarks(makeStandingFrame(0.38), tBase + 100);
      // Landing (3 frames to clear 3-frame smoothing)
      estimator.processLandmarks(makeStandingFrame(0.55), tBase + 200);
      estimator.processLandmarks(makeStandingFrame(0.55), tBase + 250);
      const landed = estimator.processLandmarks(makeStandingFrame(0.55), tBase + 300);
      expect(landed.attemptsCount).toBe(j + 1);
      expect(landed.latestEstimatedCm).toBeGreaterThan(15);

      // Cooldown before next jump
      estimator.processLandmarks(makeStandingFrame(0.55), tBase + 1000);
    }

    expect(estimator.attempts).toHaveLength(3);
    const done = estimator.processLandmarks(makeStandingFrame(0.55), 8000);
    expect(done.state).toBe("COMPLETED");
  });

  it("rejects missing landmarks and low visibility", () => {
    const estimator = new VerticalJumpEstimator(170);
    const missing = makeStandingFrame();
    delete missing.left_ankle;
    expect(estimator.processLandmarks(missing, 100).quality).toBe("OCCLUDED");

    const lowVis = makeStandingFrame(0.55, 0.2);
    expect(estimator.processLandmarks(lowVis, 200).quality).toBe("LOW_VISIBILITY");
  });
});
