import type { MeasurementQuality, SquatLandmarkSet } from "@/utils/squatDetector";

export type VerticalJumpState =
  | "WAITING"
  | "BASELINE"
  | "READY"
  | "TAKEOFF"
  | "FLIGHT"
  | "LANDING"
  | "COMPLETED";

export interface JumpAttempt {
  attemptNumber: number;
  normalizedDisplacement: number;
  estimatedHeightCm: number | null;
  unit: string;
  isValid: boolean;
  quality: MeasurementQuality;
  poseConfidence: number;
  timestampMs: number;
}

export interface VerticalJumpFrameOutput {
  state: VerticalJumpState;
  calibrated: boolean;
  attemptsCount: number;
  maxAttempts: number;
  latestEstimatedCm: number | null;
  bestEstimatedCm: number | null;
  poseConfidence: number;
  quality: MeasurementQuality;
  feedback: string;
  latestAttempt: JumpAttempt | null;
}

export class VerticalJumpEstimator {
  public readonly maxAttempts = 3;
  private readonly minVisibility = 0.55;
  private readonly baselineFramesRequired = 5;
  private readonly takeoffThreshold = 0.035;
  private readonly landingThreshold = 0.015;
  private readonly cooldownMs = 600;

  public athleteHeightCm: number | null;
  public state: VerticalJumpState = "WAITING";
  public baselineShoulderY: number | null = null;
  public baselineHipY: number | null = null;
  public baselineAnkleY: number | null = null;
  public baselineBodySpan: number | null = null;
  public attempts: JumpAttempt[] = [];

  private baselineHipSamples: number[] = [];
  private baselineShoulderSamples: number[] = [];
  private baselineAnkleSamples: number[] = [];
  private hipHistory: number[] = [];
  private minHipYDuringJump: number | null = null;
  private lastLandingMs = -Infinity;
  private confidenceSamples: number[] = [];

  constructor(athleteHeightCm: number | null = null) {
    this.athleteHeightCm = athleteHeightCm;
  }

  public reset(): void {
    this.state = "WAITING";
    this.baselineShoulderY = null;
    this.baselineHipY = null;
    this.baselineAnkleY = null;
    this.baselineBodySpan = null;
    this.attempts = [];
    this.baselineHipSamples = [];
    this.baselineShoulderSamples = [];
    this.baselineAnkleSamples = [];
    this.hipHistory = [];
    this.minHipYDuringJump = null;
    this.lastLandingMs = -Infinity;
    this.confidenceSamples = [];
  }

  public processLandmarks(
    set: SquatLandmarkSet,
    timestampMs: number
  ): VerticalJumpFrameOutput {
    if (this.attempts.length >= this.maxAttempts) {
      this.state = "COMPLETED";
      return this.buildOutput(1, "GOOD", "All 3 jump attempts completed.", null);
    }

    const required: (keyof SquatLandmarkSet)[] = [
      "left_shoulder",
      "right_shoulder",
      "left_hip",
      "right_hip",
      "left_knee",
      "right_knee",
      "left_ankle",
      "right_ankle",
    ];

    for (const key of required) {
      if (!set[key]) {
        return this.buildOutput(
          0,
          "OCCLUDED",
          "Full body not detected. Ensure shoulders to ankles are in frame.",
          null
        );
      }
    }

    const pts = required.map((k) => set[k]!);
    const vis = pts.map((p) => p.visibility ?? 1);
    const avgConf = Number(
      (vis.reduce((a, b) => a + b, 0) / vis.length).toFixed(3)
    );

    if (vis.some((v) => v < this.minVisibility)) {
      return this.buildOutput(
        avgConf,
        "LOW_VISIBILITY",
        "Low landmark visibility. Move into brighter lighting.",
        null
      );
    }

    if (
      pts.some((p) => p.x < 0.02 || p.x > 0.98 || p.y < 0.02 || p.y > 0.98)
    ) {
      return this.buildOutput(
        avgConf,
        "POOR_POSITIONING",
        "Step back so your full body (head to ankles) fits inside the frame.",
        null
      );
    }

    const shoulderY = (set.left_shoulder!.y + set.right_shoulder!.y) / 2;
    const rawHipY = (set.left_hip!.y + set.right_hip!.y) / 2;
    const ankleY = (set.left_ankle!.y + set.right_ankle!.y) / 2;

    // 3-frame temporal smoothing for hip Y
    this.hipHistory.push(rawHipY);
    if (this.hipHistory.length > 3) this.hipHistory.shift();
    const hipY =
      this.hipHistory.reduce((a, b) => a + b, 0) / this.hipHistory.length;

    // Baseline calibration phase
    if (this.baselineHipY === null) {
      this.state = "BASELINE";
      this.baselineShoulderSamples.push(shoulderY);
      this.baselineHipSamples.push(rawHipY);
      this.baselineAnkleSamples.push(ankleY);

      if (this.baselineHipSamples.length >= this.baselineFramesRequired) {
        const minH = Math.min(...this.baselineHipSamples);
        const maxH = Math.max(...this.baselineHipSamples);
        if (maxH - minH <= 0.03) {
          this.baselineShoulderY =
            this.baselineShoulderSamples.reduce((a, b) => a + b, 0) /
            this.baselineShoulderSamples.length;
          this.baselineHipY =
            this.baselineHipSamples.reduce((a, b) => a + b, 0) /
            this.baselineHipSamples.length;
          this.baselineAnkleY =
            this.baselineAnkleSamples.reduce((a, b) => a + b, 0) /
            this.baselineAnkleSamples.length;
          this.baselineBodySpan = Math.max(
            0.05,
            this.baselineAnkleY - this.baselineShoulderY
          );
          this.state = "READY";
          return this.buildOutput(
            avgConf,
            "GOOD",
            "Baseline calibrated! Perform your vertical jump.",
            null
          );
        }
        // Reset sliding window if athlete was moving
        this.baselineShoulderSamples.shift();
        this.baselineHipSamples.shift();
        this.baselineAnkleSamples.shift();
      }
      return this.buildOutput(
        avgConf,
        "GOOD",
        "Stand still upright for baseline calibration...",
        null
      );
    }

    const lift = this.baselineHipY - hipY;
    let latestAttempt: JumpAttempt | null = null;
    let feedback = "Ready for next jump.";

    if (this.state === "LANDING") {
      if (
        timestampMs - this.lastLandingMs >= this.cooldownMs &&
        Math.abs(lift) < this.landingThreshold
      ) {
        this.state =
          this.attempts.length >= this.maxAttempts ? "COMPLETED" : "READY";
        feedback =
          this.state === "COMPLETED"
            ? "All 3 attempts completed."
            : "Ready for next jump.";
      } else {
        feedback = "Stabilizing landing...";
      }
    } else if (this.state === "READY") {
      if (lift > this.takeoffThreshold) {
        this.state = "TAKEOFF";
        this.minHipYDuringJump = hipY;
        this.confidenceSamples = [avgConf];
        feedback = "Takeoff detected!";
      }
    } else if (this.state === "TAKEOFF") {
      this.minHipYDuringJump = Math.min(this.minHipYDuringJump ?? hipY, hipY);
      this.confidenceSamples.push(avgConf);
      this.state = "FLIGHT";
      feedback = "Flight phase...";
    } else if (this.state === "FLIGHT") {
      this.minHipYDuringJump = Math.min(this.minHipYDuringJump ?? hipY, hipY);
      this.confidenceSamples.push(avgConf);

      if (lift < this.landingThreshold) {
        const peakLift = Math.max(
          0,
          this.baselineHipY - (this.minHipYDuringJump ?? this.baselineHipY)
        );
        let estCm: number | null = null;
        if (this.athleteHeightCm && this.baselineBodySpan) {
          const approxCmPerUnit =
            (this.athleteHeightCm * 0.82) / this.baselineBodySpan;
          estCm = Number((peakLift * approxCmPerUnit).toFixed(1));
        }

        const attemptConf = Number(
          (
            this.confidenceSamples.reduce((a, b) => a + b, 0) /
            this.confidenceSamples.length
          ).toFixed(3)
        );

        latestAttempt = {
          attemptNumber: this.attempts.length + 1,
          normalizedDisplacement: Number(peakLift.toFixed(4)),
          estimatedHeightCm: estCm,
          unit: "cm (approx)",
          isValid: peakLift >= this.takeoffThreshold,
          quality: "GOOD",
          poseConfidence: attemptConf,
          timestampMs: Math.round(timestampMs),
        };
        this.attempts.push(latestAttempt);
        this.minHipYDuringJump = null;
        this.confidenceSamples = [];
        this.lastLandingMs = timestampMs;
        this.state = "LANDING";
        feedback = `Attempt #${latestAttempt.attemptNumber} recorded (~${
          estCm ?? 0
        } cm).`;
      } else {
        feedback = "Flight phase...";
      }
    }

    return this.buildOutput(avgConf, "GOOD", feedback, latestAttempt);
  }

  private buildOutput(
    poseConfidence: number,
    quality: MeasurementQuality,
    feedback: string,
    latestAttempt: JumpAttempt | null
  ): VerticalJumpFrameOutput {
    const validCmValues = this.attempts
      .map((a) => a.estimatedHeightCm)
      .filter((v): v is number => v !== null);
    const latestEst =
      this.attempts.length > 0
        ? this.attempts[this.attempts.length - 1].estimatedHeightCm
        : null;
    const bestEst =
      validCmValues.length > 0 ? Math.max(...validCmValues) : null;

    return {
      state: this.state,
      calibrated: this.baselineHipY !== null,
      attemptsCount: this.attempts.length,
      maxAttempts: this.maxAttempts,
      latestEstimatedCm: latestEst,
      bestEstimatedCm: bestEst,
      poseConfidence,
      quality,
      feedback,
      latestAttempt,
    };
  }
}
