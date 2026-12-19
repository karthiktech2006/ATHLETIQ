import type { Landmark2D, SquatLandmarkSet } from "@/utils/squatDetector";

export type PersonDetectionStatus =
  | "SINGLE_ATHLETE"
  | "NO_ATHLETE"
  | "MULTIPLE_PEOPLE";

export function evaluatePersonCount(count: number): {
  isAcceptable: boolean;
  status: PersonDetectionStatus;
  warning: string | null;
} {
  if (count === 0) {
    return {
      isAcceptable: false,
      status: "NO_ATHLETE",
      warning: "No athlete detected in frame. Step clearly into view.",
    };
  }
  if (count > 1) {
    return {
      isAcceptable: false,
      status: "MULTIPLE_PEOPLE",
      warning:
        "Multiple people detected in frame. Ensure only one athlete is visible.",
    };
  }
  return { isAcceptable: true, status: "SINGLE_ATHLETE", warning: null };
}

export class FPSMonitor {
  private readonly windowSize: number;
  private timestampsMs: number[] = [];

  constructor(windowSize = 30) {
    this.windowSize = windowSize;
  }

  public reset(): void {
    this.timestampsMs = [];
  }

  public recordFrame(timestampMs: number): number {
    this.timestampsMs.push(timestampMs);
    if (this.timestampsMs.length > this.windowSize) {
      this.timestampsMs.shift();
    }
    return this.currentFps();
  }

  public currentFps(): number {
    if (this.timestampsMs.length < 2) return 0;
    const span =
      this.timestampsMs[this.timestampsMs.length - 1] - this.timestampsMs[0];
    if (span <= 0) return 0;
    return Number((((this.timestampsMs.length - 1) * 1000) / span).toFixed(1));
  }
}

export class LandmarkSmoother {
  private readonly alpha: number;
  private prevSmoothed: Partial<Record<keyof SquatLandmarkSet, Landmark2D>> = {};

  constructor(alpha = 0.85) {
    this.alpha = alpha;
  }

  public reset(): void {
    this.prevSmoothed = {};
  }

  public smooth(set: SquatLandmarkSet): SquatLandmarkSet {
    const out: SquatLandmarkSet = {};
    (Object.keys(set) as Array<keyof SquatLandmarkSet>).forEach((key) => {
      const lm = set[key];
      if (!lm || !Number.isFinite(lm.x) || !Number.isFinite(lm.y)) return;
      const prev = this.prevSmoothed[key];
      const next: Landmark2D = prev
        ? {
            x: this.alpha * lm.x + (1 - this.alpha) * prev.x,
            y: this.alpha * lm.y + (1 - this.alpha) * prev.y,
            visibility: lm.visibility,
          }
        : lm;
      this.prevSmoothed[key] = next;
      out[key] = next;
    });
    return out;
  }
}
