import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, Info, Play, Square } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { ApiError, assessmentApi } from "@/services/api";

export function SprintAssessmentPage() {
  const navigate = useNavigate();
  const [distanceMeters, setDistanceMeters] = useState("30");
  const [isRunning, setIsRunning] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startPerfRef = useRef<number>(0);
  const startIsoRef = useRef<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    };
  }, []);

  const handleStart = () => {
    setError(null);
    startPerfRef.current = performance.now();
    startIsoRef.current = new Date().toISOString();
    setElapsedMs(0);
    setIsRunning(true);
    timerRef.current = window.setInterval(() => {
      setElapsedMs(performance.now() - startPerfRef.current);
    }, 50);
  };

  const handleStop = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setElapsedMs(performance.now() - startPerfRef.current);
    setIsRunning(false);
  };

  const elapsedSeconds = Number((elapsedMs / 1000).toFixed(2));
  const dist = Number(distanceMeters) || 0;
  const avgSpeedMps =
    elapsedSeconds > 0 && dist > 0
      ? Number((dist / elapsedSeconds).toFixed(2))
      : 0;

  const handleSave = async () => {
    if (elapsedSeconds <= 0 || dist <= 0) {
      setError("Record a valid sprint time and distance before saving.");
      return;
    }
    setIsSaving(true);
    try {
      const saved = await assessmentApi.submitGeneric({
        assessment_type: "SPRINT",
        duration_seconds: elapsedSeconds,
        camera_source: "calibrated_sprint_timer",
        started_at: startIsoRef.current ?? new Date().toISOString(),
        completed_at: new Date().toISOString(),
        pose_confidence_avg: 1.0,
        valid_reps: 1,
        measurement_unit: "m/s",
        scoring_methodology: "calibrated_distance_over_elapsed_time_v1",
        raw_measurement: {
          distance_meters: dist,
          elapsed_seconds: elapsedSeconds,
          avg_speed_mps: avgSpeedMps,
          timing_limitations:
            "Manual/single-device timing is subject to reaction latency and lacks electronic photo-finish gates.",
        },
      });
      navigate(`/athlete/assessments/${saved.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save sprint assessment.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy">Short-Distance Sprint Assessment</h1>
          <p className="mt-1 text-sm text-slate-600">
            Measure calibrated sprint distance (e.g., 20m, 30m, 50m) on a flat track before timing.
          </p>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Timing Limitations: Smartphone or single-camera timing introduces reaction-time and
            frame-rate variance compared to electronic timing gates. Record consistent start/finish
            markers for coach verification.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
          <div>
            <label className="block text-sm font-medium text-navy">
              Calibrated Distance (meters)
            </label>
            <select
              value={distanceMeters}
              onChange={(e) => setDistanceMeters(e.target.value)}
              disabled={isRunning}
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            >
              <option value="20">20 meters</option>
              <option value="30">30 meters</option>
              <option value="50">50 meters</option>
              <option value="100">100 meters</option>
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl bg-slate-50 p-4">
              <div className="text-xs text-slate-500">Elapsed Time</div>
              <div className="mt-1 text-3xl font-extrabold text-navy">
                {elapsedSeconds.toFixed(2)}s
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <div className="text-xs text-slate-500">Average Speed</div>
              <div className="mt-1 text-3xl font-extrabold text-athletic">
                {avgSpeedMps} m/s
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            {!isRunning ? (
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex items-center gap-2 rounded-lg bg-electric px-5 py-2.5 text-sm font-semibold text-white hover:bg-electric-dark"
              >
                <Play className="h-4 w-4" />
                <span>Start Sprint Timer</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStop}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
              >
                <Square className="h-4 w-4" />
                <span>Stop Timer</span>
              </button>
            )}

            {!isRunning && elapsedSeconds > 0 && (
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={isSaving}
                className="inline-flex items-center gap-2 rounded-lg bg-athletic px-5 py-2.5 text-sm font-semibold text-white hover:bg-athletic-dark"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>{isSaving ? "Saving..." : "Save Sprint Report"}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
