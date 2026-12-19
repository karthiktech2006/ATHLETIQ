import { describe, expect, it } from "vitest";
import { SquatDetector, type SquatLandmarkSet } from "@/utils/squatDetector";

function makeLandmarks(
  kneeAngleDeg: number,
  visibility = 0.95
): SquatLandmarkSet {
  const knee = { x: 0.5, y: 0.6, visibility };
  const ankle = { x: 0.5, y: 0.85, visibility };
  const theta = (kneeAngleDeg * Math.PI) / 180;
  const thighLen = 0.25;
  const hip = {
    x: 0.5 - thighLen * Math.sin(theta),
    y: 0.6 + thighLen * Math.cos(theta),
    visibility,
  };
  const shoulder = {
    x: hip.x,
    y: Math.max(0.05, hip.y - 0.22),
    visibility,
  };

  return {
    left_shoulder: shoulder,
    right_shoulder: shoulder,
    left_hip: hip,
    right_hip: hip,
    left_knee: knee,
    right_knee: knee,
    left_ankle: ankle,
    right_ankle: ankle,
  };
}

describe("SquatDetector", () => {
  it("counts a valid squat rep and prevents duplicate counting", () => {
    const detector = new SquatDetector();

    expect(detector.processLandmarks(makeLandmarks(175), 100).state).toBe("STANDING");
    expect(detector.processLandmarks(makeLandmarks(135), 300).state).toBe("DESCENDING");
    expect(detector.processLandmarks(makeLandmarks(90), 600).state).toBe("BOTTOM_POSITION");
    expect(detector.processLandmarks(makeLandmarks(125), 900).state).toBe("ASCENDING");

    const completed = detector.processLandmarks(makeLandmarks(172), 1200);
    expect(completed.state).toBe("REP_COMPLETED");
    expect(completed.validReps).toBe(1);
    expect(completed.invalidReps).toBe(0);

    // Staying standing does not increment again
    const next = detector.processLandmarks(makeLandmarks(175), 1400);
    expect(next.state).toBe("STANDING");
    expect(next.validReps).toBe(1);
  });

  it("flags partial squats as invalid reps", () => {
    const detector = new SquatDetector();
    detector.processLandmarks(makeLandmarks(175), 100);
    detector.processLandmarks(makeLandmarks(130), 300);
    const out = detector.processLandmarks(makeLandmarks(170), 600);

    expect(out.validReps).toBe(0);
    expect(out.invalidReps).toBe(1);
    expect(out.repCompletedThisFrame?.rejection_reason).toContain("depth");
  });

  it("rejects missing landmarks cleanly", () => {
    const detector = new SquatDetector();
    const set = makeLandmarks(175);
    delete set.left_ankle;
    const out = detector.processLandmarks(set, 100);
    expect(out.quality).toBe("OCCLUDED");
    expect(out.kneeAngleDeg).toBeNull();
  });
});
