export type SquatState =
  | "WAITING"
  | "STANDING"
  | "DESCENDING"
  | "BOTTOM_POSITION"
  | "ASCENDING"
  | "REP_COMPLETED";

export type MeasurementQuality =
  | "GOOD"
  | "LOW_VISIBILITY"
  | "OCCLUDED"
  | "POOR_POSITIONING";

export interface Landmark2D {
  x: number;
  y: number;
  visibility?: number;
}

export interface SquatRepRecord {
  rep_number: number;
  is_valid: boolean;
  min_knee_angle_deg: number;
  min_hip_angle_deg: number;
  rep_duration_ms: number;
  pose_confidence: number;
  rejection_reason: string;
  timestamp_ms: number;
}

export interface SquatFrameOutput {
  state: SquatState;
  validReps: number;
  invalidReps: number;
  kneeAngleDeg: number | null;
  hipAngleDeg: number | null;
  poseConfidence: number;
  quality: MeasurementQuality;
  feedback: string;
  repCompletedThisFrame: SquatRepRecord | null;
}

// MediaPipe Pose Landmark indices
export const MP_POSE_INDEX = {
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
} as const;

export function calculateAngle2D(
  a: { x: number; y: number },
  b: { x: number; y: number },
  c: { x: number; y: number }
): number {
  const baX = a.x - b.x;
  const baY = a.y - b.y;
  const bcX = c.x - b.x;
  const bcY = c.y - b.y;

  const magBa = Math.hypot(baX, baY);
  const magBc = Math.hypot(bcX, bcY);
  if (magBa < 1e-6 || magBc < 1e-6) {
    return 180;
  }
  const cosAngle = Math.max(
    -1,
    Math.min(1, (baX * bcX + baY * bcY) / (magBa * magBc))
  );
  return (Math.acos(cosAngle) * 180) / Math.PI;
}

export interface SquatLandmarkSet {
  left_shoulder?: Landmark2D;
  right_shoulder?: Landmark2D;
  left_hip?: Landmark2D;
  right_hip?: Landmark2D;
  left_knee?: Landmark2D;
  right_knee?: Landmark2D;
  left_ankle?: Landmark2D;
  right_ankle?: Landmark2D;
}

export function extractSquatLandmarksFromMediaPipe(
  landmarks: Landmark2D[]
): SquatLandmarkSet {
  return {
    left_shoulder: landmarks[MP_POSE_INDEX.LEFT_SHOULDER],
    right_shoulder: landmarks[MP_POSE_INDEX.RIGHT_SHOULDER],
    left_hip: landmarks[MP_POSE_INDEX.LEFT_HIP],
    right_hip: landmarks[MP_POSE_INDEX.RIGHT_HIP],
    left_knee: landmarks[MP_POSE_INDEX.LEFT_KNEE],
    right_knee: landmarks[MP_POSE_INDEX.RIGHT_KNEE],
    left_ankle: landmarks[MP_POSE_INDEX.LEFT_ANKLE],
    right_ankle: landmarks[MP_POSE_INDEX.RIGHT_ANKLE],
  };
}

export class SquatDetector {
  private readonly standingKneeMin = 158;
  private readonly descendingKneeMax = 145;
  private readonly bottomKneeMax = 105;
  private readonly minVisibility = 0.55;

  public state: SquatState = "WAITING";
  public validReps = 0;
  public invalidReps = 0;
  public records: SquatRepRecord[] = [];

  private repStartMs: number | null = null;
  private minKneeAngle = 180;
  private minHipAngle = 180;
  private reachedBottom = false;
  private confidenceSamples: number[] = [];

  public reset(): void {
    this.state = "WAITING";
    this.validReps = 0;
    this.invalidReps = 0;
    this.records = [];
    this.repStartMs = null;
    this.minKneeAngle = 180;
    this.minHipAngle = 180;
    this.reachedBottom = false;
    this.confidenceSamples = [];
  }

  public processLandmarks(
    set: SquatLandmarkSet,
    timestampMs: number
  ): SquatFrameOutput {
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
        if (this.state === "REP_COMPLETED") this.state = "WAITING";
        return {
          state: this.state,
          validReps: this.validReps,
          invalidReps: this.invalidReps,
          kneeAngleDeg: null,
          hipAngleDeg: null,
          poseConfidence: 0,
          quality: "OCCLUDED",
          feedback: "Full body not detected. Ensure camera sees shoulders to ankles.",
          repCompletedThisFrame: null,
        };
      }
    }

    const pts = required.map((k) => set[k]!);
    const visibilities = pts.map((p) => p.visibility ?? 1);
    const avgConf =
      visibilities.reduce((acc, v) => acc + v, 0) / visibilities.length;

    if (visibilities.some((v) => v < this.minVisibility)) {
      return {
        state: this.state,
        validReps: this.validReps,
        invalidReps: this.invalidReps,
        kneeAngleDeg: null,
        hipAngleDeg: null,
        poseConfidence: Number(avgConf.toFixed(3)),
        quality: "LOW_VISIBILITY",
        feedback: "Low landmark visibility. Move into brighter lighting.",
        repCompletedThisFrame: null,
      };
    }

    if (
      pts.some((p) => p.x < 0.02 || p.x > 0.98 || p.y < 0.02 || p.y > 0.98)
    ) {
      return {
        state: this.state,
        validReps: this.validReps,
        invalidReps: this.invalidReps,
        kneeAngleDeg: null,
        hipAngleDeg: null,
        poseConfidence: Number(avgConf.toFixed(3)),
        quality: "POOR_POSITIONING",
        feedback: "Step back so your full body stays inside the camera frame.",
        repCompletedThisFrame: null,
      };
    }

    const leftKnee = calculateAngle2D(
      set.left_hip!,
      set.left_knee!,
      set.left_ankle!
    );
    const rightKnee = calculateAngle2D(
      set.right_hip!,
      set.right_knee!,
      set.right_ankle!
    );
    const kneeAngle = Number(((leftKnee + rightKnee) / 2).toFixed(2));

    const leftHip = calculateAngle2D(
      set.left_shoulder!,
      set.left_hip!,
      set.left_knee!
    );
    const rightHip = calculateAngle2D(
      set.right_shoulder!,
      set.right_hip!,
      set.right_knee!
    );
    const hipAngle = Number(((leftHip + rightHip) / 2).toFixed(2));

    let repCompleted: SquatRepRecord | null = null;
    let feedback = "Good posture.";

    if (this.state === "WAITING" || this.state === "REP_COMPLETED") {
      if (kneeAngle >= this.standingKneeMin) {
        this.state = "STANDING";
        feedback = "Ready. Begin your squat.";
      } else {
        this.state = "WAITING";
        feedback = "Stand upright to begin.";
      }
    } else if (this.state === "STANDING") {
      if (kneeAngle <= this.descendingKneeMax) {
        this.state = "DESCENDING";
        this.repStartMs = timestampMs;
        this.minKneeAngle = kneeAngle;
        this.minHipAngle = hipAngle;
        this.reachedBottom = false;
        this.confidenceSamples = [avgConf];
        feedback = "Descending — keep chest up.";
      } else {
        feedback = "Stand tall, then lower into a squat.";
      }
    } else if (this.state === "DESCENDING") {
      this.minKneeAngle = Math.min(this.minKneeAngle, kneeAngle);
      this.minHipAngle = Math.min(this.minHipAngle, hipAngle);
      this.confidenceSamples.push(avgConf);

      if (kneeAngle <= this.bottomKneeMax) {
        this.state = "BOTTOM_POSITION";
        this.reachedBottom = true;
        feedback = "Good depth! Push back up.";
      } else if (kneeAngle >= this.standingKneeMin) {
        repCompleted = this.finalizeRep(
          timestampMs,
          false,
          "Insufficient squat depth"
        );
        this.state = "STANDING";
        feedback = "Rep not counted: squat deeper.";
      } else {
        feedback = "Lower hips until thighs are parallel.";
      }
    } else if (this.state === "BOTTOM_POSITION") {
      this.minKneeAngle = Math.min(this.minKneeAngle, kneeAngle);
      this.minHipAngle = Math.min(this.minHipAngle, hipAngle);
      this.confidenceSamples.push(avgConf);

      if (kneeAngle > this.bottomKneeMax + 8) {
        this.state = "ASCENDING";
        feedback = "Ascending — drive through your heels.";
      } else {
        feedback = "Hold briefly, then stand up.";
      }
    } else if (this.state === "ASCENDING") {
      this.minKneeAngle = Math.min(this.minKneeAngle, kneeAngle);
      this.minHipAngle = Math.min(this.minHipAngle, hipAngle);
      this.confidenceSamples.push(avgConf);

      if (kneeAngle >= this.standingKneeMin) {
        repCompleted = this.finalizeRep(
          timestampMs,
          this.reachedBottom,
          this.reachedBottom ? "" : "Insufficient squat depth"
        );
        this.state = "REP_COMPLETED";
        feedback = "Valid repetition completed!";
      } else if (kneeAngle <= this.bottomKneeMax) {
        this.state = "BOTTOM_POSITION";
        feedback = "Push back up to standing.";
      } else {
        feedback = "Keep rising to full standing position.";
      }
    }

    return {
      state: this.state,
      validReps: this.validReps,
      invalidReps: this.invalidReps,
      kneeAngleDeg: kneeAngle,
      hipAngleDeg: hipAngle,
      poseConfidence: Number(avgConf.toFixed(3)),
      quality: "GOOD",
      feedback,
      repCompletedThisFrame: repCompleted,
    };
  }

  private finalizeRep(
    timestampMs: number,
    isValid: boolean,
    rejectionReason: string
  ): SquatRepRecord {
    if (isValid) {
      this.validReps += 1;
    } else {
      this.invalidReps += 1;
    }

    const total = this.validReps + this.invalidReps;
    const duration = Math.max(0, timestampMs - (this.repStartMs ?? timestampMs));
    const avgConf =
      this.confidenceSamples.length > 0
        ? this.confidenceSamples.reduce((a, b) => a + b, 0) /
          this.confidenceSamples.length
        : 0;

    const record: SquatRepRecord = {
      rep_number: total,
      is_valid: isValid,
      min_knee_angle_deg: Number(this.minKneeAngle.toFixed(2)),
      min_hip_angle_deg: Number(this.minHipAngle.toFixed(2)),
      rep_duration_ms: Math.round(duration),
      pose_confidence: Number(avgConf.toFixed(3)),
      rejection_reason: rejectionReason,
      timestamp_ms: Math.round(timestampMs),
    };
    this.records.push(record);
    this.repStartMs = null;
    this.minKneeAngle = 180;
    this.minHipAngle = 180;
    this.reachedBottom = false;
    this.confidenceSamples = [];
    return record;
  }
}
