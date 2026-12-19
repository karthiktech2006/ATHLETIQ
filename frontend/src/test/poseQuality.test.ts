import { describe, expect, it } from "vitest";
import {
  evaluatePersonCount,
  FPSMonitor,
  LandmarkSmoother,
} from "@/utils/poseQuality";

describe("poseQuality utilities", () => {
  it("flags zero or multiple people in frame", () => {
    expect(evaluatePersonCount(0).status).toBe("NO_ATHLETE");
    expect(evaluatePersonCount(1).isAcceptable).toBe(true);
    expect(evaluatePersonCount(2).status).toBe("MULTIPLE_PEOPLE");
  });

  it("computes real FPS from timestamps", () => {
    const mon = new FPSMonitor(10);
    expect(mon.recordFrame(0)).toBe(0);
    let fps = 0;
    for (let i = 1; i < 10; i++) {
      fps = mon.recordFrame(i * 33);
    }
    expect(fps).toBeGreaterThanOrEqual(29);
    expect(fps).toBeLessThanOrEqual(31);
  });

  it("smooths landmarks via EMA", () => {
    const smoother = new LandmarkSmoother(0.5);
    const first = smoother.smooth({ left_hip: { x: 0.5, y: 0.5, visibility: 0.9 } });
    expect(first.left_hip?.y).toBe(0.5);
    const second = smoother.smooth({ left_hip: { x: 0.5, y: 0.6, visibility: 0.9 } });
    expect(second.left_hip?.y).toBeCloseTo(0.55);
  });
});
