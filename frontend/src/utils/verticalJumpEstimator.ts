import type { SquatLandmarkSet } from "@/utils/squatDetector";

export interface JumpAttempt {
  attemptNumber: number;
  normalizedDisplacement: number;
  estimatedHeightCm: number | null;
  poseConfidence: number;
  timestampMs: number;
}

export class VerticalJumpEstimator {
  public athleteHeightCm: number | null;
  public baselineHipY: number | null = null;
  public baselineBodySpan: number | null = null;
  public attempts: JumpAttempt[] = [];

  private inAir = false;
  private minHipYDuringJump: number | null = null;

  constructor(athleteHeightCm: number | null = null) {
    this.athleteHeightCm = athleteHeightCm;
  }

  public reset(): void {
    this.baselineHipY = null;
    this.baselineBodySpan = null;
    this.attempts = [];
    this.inAir = false;
    this.minHipYDuringJump = null;
  }

  public calibrate(set: SquatLandmarkSet): boolean {
    if (
      !set.left_shoulder ||
      !set.right_shoulder ||
      !set.left_hip ||
      !set.right_hip ||
      !set.left_ankle ||
      !set.right_ankle
    ) {
      return false;
    }
    const hipY = (set.left_hip.y + set.right_hip.y) / 2;
    const shoulderY = (set.left_shoulder.y + set.right_shoulder.y) / 2;
    const ankleY = (set.left_ankle.y + set.right_ankle.y) / 2;
    this.baselineHipY = hipY;
    this.baselineBodySpan = Math.max(0.05, ankleY - shoulderY);
    return true;
  }

  public processLandmarks(
    set: SquatLandmarkSet,
    timestampMs: number
  ): {
    calibrated: boolean;
    inAir: boolean;
    confidence: number;
    latestAttempt: JumpAttempt | null;
  } {
    if (!set.left_hip || !set.right_hip) {
      return { calibrated: this.baselineHipY !== null, inAir: this.inAir, confidence: 0, latestAttempt: null };
    }
    const conf = ((set.left_hip.visibility ?? 1) + (set.right_hip.visibility ?? 1)) / 2;
    if (this.baselineHipY === null) {
      const ok = this.calibrate(set);
      return { calibrated: ok, inAir: false, confidence: conf, latestAttempt: null };
    }

    const hipY = (set.left_hip.y + set.right_hip.y) / 2;
    const lift = this.baselineHipY - hipY;
    let latestAttempt: JumpAttempt | null = null;

    if (!this.inAir && lift > 0.04) {
      this.inAir = true;
      this.minHipYDuringJump = hipY;
    } else if (this.inAir) {
      this.minHipYDuringJump = Math.min(this.minHipYDuringJump ?? hipY, hipY);
      if (lift < 0.015) {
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
        latestAttempt = {
          attemptNumber: this.attempts.length + 1,
          normalizedDisplacement: Number(peakLift.toFixed(4)),
          estimatedHeightCm: estCm,
          poseConfidence: Number(conf.toFixed(3)),
          timestampMs: Math.round(timestampMs),
        };
        this.attempts.push(latestAttempt);
        this.inAir = false;
        this.minHipYDuringJump = null;
      }
    }

    return {
      calibrated: true,
      inAir: this.inAir,
      confidence: Number(conf.toFixed(3)),
      latestAttempt,
    };
  }
}
