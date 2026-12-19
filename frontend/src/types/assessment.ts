export type AssessmentType = "SQUAT" | "SIT_UP" | "VERTICAL_JUMP" | "SPRINT";

export type AssessmentStatus =
  | "IN_PROGRESS"
  | "COMPLETED"
  | "SUBMITTED_FOR_VERIFICATION"
  | "VERIFIED"
  | "REJECTED";

export interface PoseMeasurement {
  id: number;
  rep_number: number;
  is_valid: boolean;
  min_knee_angle_deg: number | null;
  min_hip_angle_deg: number | null;
  rep_duration_ms: number;
  pose_confidence: number;
  rejection_reason: string;
  timestamp_ms: number;
}

export interface AssessmentResult {
  valid_reps: number;
  invalid_reps: number;
  raw_measurement: {
    total_attempts?: number;
    valid_reps?: number;
    invalid_reps?: number;
    avg_min_knee_angle_deg?: number | null;
    duration_seconds?: number;
  };
  measurement_unit: string;
  pose_confidence_avg: number;
  movement_validity_ratio: number;
  measurement_quality: string;
  quality_warnings: string[];
  scoring_methodology: string;
  benchmark_version: string;
  is_provisional_benchmark: boolean;
  score: number | null;
}

export interface Assessment {
  id: number;
  athlete: number;
  athlete_name: string;
  athlete_email: string;
  assessment_type: AssessmentType;
  status: AssessmentStatus;
  duration_seconds: number;
  camera_source: string;
  notes: string;
  started_at: string;
  completed_at: string | null;
  created_at: string;
  result: AssessmentResult | null;
  measurements: PoseMeasurement[];
}

export interface SquatSubmitPayload {
  duration_seconds: number;
  camera_source: string;
  notes?: string;
  started_at: string;
  completed_at: string;
  pose_confidence_avg: number;
  measurement_quality: string;
  quality_warnings: string[];
  reps: Array<{
    rep_number: number;
    is_valid: boolean;
    min_knee_angle_deg: number;
    min_hip_angle_deg: number;
    rep_duration_ms: number;
    pose_confidence: number;
    rejection_reason: string;
    timestamp_ms: number;
  }>;
}

export interface SportRecommendation {
  id: number;
  assessment: number | null;
  sport_name: string;
  suitability_band: "HIGH_ALIGNMENT" | "MODERATE_ALIGNMENT" | "EXPLORATORY";
  explanation: string;
  disclaimer: string;
  created_at: string;
}

export interface PerformanceBenchmark {
  id: number;
  assessment_type: AssessmentType;
  age_group: string;
  gender: string;
  metric_name: string;
  unit: string;
  min_value: number;
  target_value: number;
  excellent_value: number;
  version: string;
  is_provisional: boolean;
  is_active: boolean;
  notes: string;
  updated_at: string;
}
