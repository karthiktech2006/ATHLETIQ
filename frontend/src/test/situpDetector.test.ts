import { describe, expect, it } from "vitest";
import { SitupDetector } from "@/utils/situpDetector";
import type { SquatLandmarkSet } from "@/utils/squatDetector";

function makeSitupLandmarks(
  hipAngleDeg: number,
  visibility = 0.95
): SquatLandmarkSet {
  const hip = { x: 0.5, y: 0.7, visibility };
  const knee = { x: 0.7, y: 0.7, visibility };
  const ankle = { x: 0.85, y: 0.85, visibility };
  const theta = (hipAngleDeg * Math.PI) / 180;
  const torsoLen = 0.25;
  const shoulder = {
    x: 0.5 + torsoLen * Math.cos(theta),
    y: 0.7 - torsoLen * Math.sin(theta),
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

describe("SitupDetector", () => {
  it("counts a valid sit-up rep and prevents duplicate counting", () => {
    const detector = new SitupDetector();

    expect(detector.processLandmarks(makeSitupLandmarks(150), 100).state).toBe("LYING");
    expect(detector.processLandmarks(makeSitupLandmarks(105), 300).state).toBe("ASCENDING");
    expect(detector.processLandmarks(makeSitupLandmarks(60), 600).state).toBe("TOP_POSITION");
    expect(detector.processLandmarks(makeSitupLandmarks(95), 900).state).toBe("DESCENDING");

    const completed = detector.processLandmarks(makeSitupLandmarks(148), 1200);
    expect(completed.state).toBe("REP_COMPLETED");
    expect(completed.validReps).toBe(1);
    expect(completed.invalidReps).toBe(0);

    // Staying lying down must not duplicate the rep
    const next = detector.processLandmarks(makeSitupLandmarks(152), 1400);
    expect(next.state).toBe("LYING");
    expect(next.validReps).toBe(1);
  });

  it("flags partial torso curls as invalid reps", () => {
    const detector = new SitupDetector();
    detector.processLandmarks(makeSitupLandmarks(150), 100);
    detector.processLandmarks(makeSitupLandmarks(105), 300);
    const out = detector.processLandmarks(makeSitupLandmarks(145), 600);

    expect(out.validReps).toBe(0);
    expect(out.invalidReps).toBe(1);
    expect(detector.records[0].rejection_reason).toContain("Incomplete");
  });

  it("rejects missing, low-visibility, and out-of-frame landmarks", () => {
    const detector = new SitupDetector();

    const missing = makeSitupLandmarks(150);
    delete missing.left_hip;
    expect(detector.processLandmarks(missing, 100).quality).toBe("OCCLUDED");

    const lowVis = makeSitupLandmarks(150, 0.2);
    expect(detector.processLandmarks(lowVis, 200).quality).toBe("LOW_VISIBILITY");

    const outOfFrame = makeSitupLandmarks(150);
    outOfFrame.left_shoulder = { x: 0.995, y: 0.5, visibility: 0.95 };
    expect(detector.processLandmarks(outOfFrame, 300).quality).toBe("POOR_POSITIONING");
  });
});
