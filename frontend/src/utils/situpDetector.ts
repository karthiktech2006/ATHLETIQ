import {
  calculateAngle2D,
  type MeasurementQuality,
  type SquatLandmarkSet,
} from "@/utils/squatDetector";

export type SitupState =
  | "WAITING"
  | "LYING"
  | "ASCENDING"
  | "TOP_POSITION"
  | "DESCENDING"
  | "REP_COMPLETED";

export interface SitupRepRecord {
  rep_number: number;
  is_valid: boolean;
  min_knee_angle_deg: number;
  min_hip_angle_deg: number;
  rep_duration_ms: number;
  pose_confidence: number;
  rejection_reason: string;
  timestamp_ms: number;
}

export interface SitupFrameOutput {
  state: SitupState;
  validReps: number;
  invalidReps: number;
  hipAngleDeg: number | null;
  poseConfidence: number;
  quality: MeasurementQuality;
  feedback: string;
}

export class SitupDetector {
  private readonly lyingHipMin = 135;
  private readonly ascendingHipMax = 120;
  private readonly topHipMax = 75;
  private readonly minVisibility = 0.55;

  public state: SitupState = "WAITING";
  public validReps = 0;
  public invalidReps = 0;
  public records: SitupRepRecord[] = [];

  private repStartMs: number | null = null;
  private minHipAngle = 180;
  private reachedTop = false;
  private confidenceSamples: number[] = [];

  public reset(): void {
    this.state = "WAITING";
    this.validReps = 0;
    this.invalidReps = 0;
    this.records = [];
    this.repStartMs = null;
    this.minHipAngle = 180;
    this.reachedTop = false;
    this.confidenceSamples = [];
  }

  public processLandmarks(
    set: SquatLandmarkSet,
    timestampMs: number
  ): SitupFrameOutput {
    const required: (keyof SquatLandmarkSet)[] = [
      "left_shoulder",
      "right_shoulder",
      "left_hip",
      "right_hip",
      "left_knee",
      "right_knee",
    ];

    for (const key of required) {
      if (!set[key]) {
        return {
          state: this.state,
          validReps: this.validReps,
          invalidReps: this.invalidReps,
          hipAngleDeg: null,
          poseConfidence: 0,
          quality: "OCCLUDED",
          feedback: "Position camera in side profile showing shoulders, hips, and knees.",
        };
      }
    }

    const pts = required.map((k) => set[k]!);
    const vis = pts.map((p) => p.visibility ?? 1);
    const avgConf = vis.reduce((a, b) => a + b, 0) / vis.length;

    if (vis.some((v) => v < this.minVisibility)) {
      return {
        state: this.state,
        validReps: this.validReps,
        invalidReps: this.invalidReps,
        hipAngleDeg: null,
        poseConfidence: Number(avgConf.toFixed(3)),
        quality: "LOW_VISIBILITY",
        feedback: "Low landmark visibility. Improve lighting.",
      };
    }

    if (
      pts.some((p) => p.x < 0.02 || p.x > 0.98 || p.y < 0.02 || p.y > 0.98)
    ) {
      return {
        state: this.state,
        validReps: this.validReps,
        invalidReps: this.invalidReps,
        hipAngleDeg: null,
        poseConfidence: Number(avgConf.toFixed(3)),
        quality: "POOR_POSITIONING",
        feedback: "Adjust framing so shoulders, hips, and knees stay inside view.",
      };
    }

    const leftHip = calculateAngle2D(set.left_shoulder!, set.left_hip!, set.left_knee!);
    const rightHip = calculateAngle2D(set.right_shoulder!, set.right_hip!, set.right_knee!);
    const hipAngle = Number(((leftHip + rightHip) / 2).toFixed(2));

    let feedback = "Maintain side-profile view.";

    if (this.state === "WAITING" || this.state === "REP_COMPLETED") {
      if (hipAngle >= this.lyingHipMin) {
        this.state = "LYING";
        feedback = "Lying position detected. Curl up to begin.";
      } else {
        this.state = "WAITING";
        feedback = "Lie back with knees bent to begin.";
      }
    } else if (this.state === "LYING") {
      if (hipAngle <= this.ascendingHipMax) {
        this.state = "ASCENDING";
        this.repStartMs = timestampMs;
        this.minHipAngle = hipAngle;
        this.reachedTop = false;
        this.confidenceSamples = [avgConf];
        feedback = "Curling up...";
      }
    } else if (this.state === "ASCENDING") {
      this.minHipAngle = Math.min(this.minHipAngle, hipAngle);
      this.confidenceSamples.push(avgConf);
      if (hipAngle <= this.topHipMax) {
        this.state = "TOP_POSITION";
        this.reachedTop = true;
        feedback = "Top reached! Lower back down.";
      } else if (hipAngle >= this.lyingHipMin) {
        this.finalizeRep(timestampMs, false, "Incomplete torso curl");
        this.state = "LYING";
        feedback = "Rep not counted: curl higher toward knees.";
      }
    } else if (this.state === "TOP_POSITION") {
      this.minHipAngle = Math.min(this.minHipAngle, hipAngle);
      this.confidenceSamples.push(avgConf);
      if (hipAngle > this.topHipMax + 10) {
        this.state = "DESCENDING";
        feedback = "Lowering torso...";
      }
    } else if (this.state === "DESCENDING") {
      this.minHipAngle = Math.min(this.minHipAngle, hipAngle);
      this.confidenceSamples.push(avgConf);
      if (hipAngle >= this.lyingHipMin) {
        this.finalizeRep(
          timestampMs,
          this.reachedTop,
          this.reachedTop ? "" : "Incomplete torso curl"
        );
        this.state = "REP_COMPLETED";
        feedback = "Valid sit-up completed!";
      } else if (hipAngle <= this.topHipMax) {
        this.state = "TOP_POSITION";
      }
    }

    return {
      state: this.state,
      validReps: this.validReps,
      invalidReps: this.invalidReps,
      hipAngleDeg: hipAngle,
      poseConfidence: Number(avgConf.toFixed(3)),
      quality: "GOOD",
      feedback,
    };
  }

  private finalizeRep(
    timestampMs: number,
    isValid: boolean,
    rejectionReason: string
  ): void {
    if (isValid) this.validReps += 1;
    else this.invalidReps += 1;

    const avgConf =
      this.confidenceSamples.length > 0
        ? this.confidenceSamples.reduce((a, b) => a + b, 0) /
          this.confidenceSamples.length
        : 0;

    this.records.push({
      rep_number: this.validReps + this.invalidReps,
      is_valid: isValid,
      min_knee_angle_deg: 90,
      min_hip_angle_deg: Number(this.minHipAngle.toFixed(2)),
      rep_duration_ms: Math.round(
        Math.max(0, timestampMs - (this.repStartMs ?? timestampMs))
      ),
      pose_confidence: Number(avgConf.toFixed(3)),
      rejection_reason: rejectionReason,
      timestamp_ms: Math.round(timestampMs),
    });

    this.repStartMs = null;
    this.minHipAngle = 180;
    this.reachedTop = false;
    this.confidenceSamples = [];
  }
}
