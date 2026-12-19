import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
import { Camera, CheckCircle2, Info, Loader2, Square } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { ApiError, assessmentApi } from "@/services/api";
import { extractSquatLandmarksFromMediaPipe } from "@/utils/squatDetector";
import { VerticalJumpEstimator, type JumpAttempt } from "@/utils/verticalJumpEstimator";

export function VerticalJumpAssessmentPage() {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const rafRef = useRef<number | null>(null);
  const estimatorRef = useRef<VerticalJumpEstimator>(new VerticalJumpEstimator(170));
  const startIsoRef = useRef<string | null>(null);
  const startPerfRef = useRef<number>(0);

  const [heightCm, setHeightCm] = useState("170");
  const [isInitializing, setIsInitializing] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [attempts, setAttempts] = useState<JumpAttempt[]>([]);
  const [error, setError] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setIsRunning(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
      landmarkerRef.current?.close();
    };
  }, [stopCamera]);

  const loop = useCallback(() => {
    const video = videoRef.current;
    const lm = landmarkerRef.current;
    if (!video || !lm || !streamRef.current) return;
    if (video.readyState >= 2) {
      const now = performance.now();
      const res = lm.detectForVideo(video, now);
      const pose = res.landmarks?.[0];
      if (pose?.length) {
        const out = estimatorRef.current.processLandmarks(
          extractSquatLandmarksFromMediaPipe(pose),
          now - startPerfRef.current
        );
        if (out.latestAttempt) {
          setAttempts([...estimatorRef.current.attempts]);
        }
      }
    }
    rafRef.current = requestAnimationFrame(loop);
  }, []);

  const handleStart = async () => {
    setError(null);
    setIsInitializing(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      if (!landmarkerRef.current) {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm"
        );
        const modelAssetPath =
          "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";
        try {
          landmarkerRef.current = await PoseLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath, delegate: "GPU" },
            runningMode: "VIDEO",
            numPoses: 1,
          });
        } catch {
          landmarkerRef.current = await PoseLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath, delegate: "CPU" },
            runningMode: "VIDEO",
            numPoses: 1,
          });
        }
      }
      estimatorRef.current = new VerticalJumpEstimator(Number(heightCm) || null);
      setAttempts([]);
      startIsoRef.current = new Date().toISOString();
      startPerfRef.current = performance.now();
      setIsRunning(true);
      rafRef.current = requestAnimationFrame(loop);
    } catch (err) {
      stopCamera();
      setError(err instanceof Error ? err.message : "Unable to start vertical jump camera.");
    } finally {
      setIsInitializing(false);
    }
  };

  const handleSave = async () => {
    stopCamera();
    setIsSaving(true);
    try {
      const bestCm = attempts.reduce(
        (max, a) => Math.max(max, a.estimatedHeightCm ?? 0),
        0
      );
      const saved = await assessmentApi.submitGeneric({
        assessment_type: "VERTICAL_JUMP",
        duration_seconds: Number(((performance.now() - startPerfRef.current) / 1000).toFixed(1)),
        camera_source: "webcam_mediapipe_monocular_approx",
        started_at: startIsoRef.current ?? new Date().toISOString(),
        completed_at: new Date().toISOString(),
        pose_confidence_avg: attempts.length
          ? Number((attempts.reduce((s, a) => s + a.poseConfidence, 0) / attempts.length).toFixed(3))
          : 0,
        valid_reps: attempts.length,
        measurement_unit: "cm (approx)",
        scoring_methodology: "monocular_body_span_hip_displacement_approx_v1",
        raw_measurement: {
          attempts,
          best_estimated_cm: bestCm,
          is_monocular_approximation: true,
          athlete_height_cm_input: Number(heightCm) || null,
        },
      });
      navigate(`/athlete/assessments/${saved.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save vertical jump.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy">Vertical Jump Assessment</h1>
          <p className="mt-1 text-sm text-slate-600">
            Stand still briefly for baseline calibration, then perform up to 3 vertical jumps.
          </p>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Monocular camera video without an external physical calibration target provides an
            estimated displacement based on your standing body-segment proportion, not an exact
            force-plate or Vertec measurement.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-4">
            <div className="relative aspect-video overflow-hidden rounded-2xl border border-slate-200 bg-navy-900">
              <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
              {!isRunning && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-navy/80 p-6 text-white">
                  <div className="flex items-center gap-2 text-sm">
                    <label htmlFor="height-cm">Standing Height (cm):</label>
                    <input
                      id="height-cm"
                      type="number"
                      value={heightCm}
                      onChange={(e) => setHeightCm(e.target.value)}
                      className="w-24 rounded-lg px-2.5 py-1.5 text-navy"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleStart()}
                    disabled={isInitializing}
                    className="inline-flex items-center gap-2 rounded-lg bg-electric px-5 py-2.5 text-sm font-semibold text-white hover:bg-electric-dark"
                  >
                    {isInitializing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                    <span>{isInitializing ? "Loading..." : "Start Jump Camera"}</span>
                  </button>
                </div>
              )}
            </div>
            {isRunning && (
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 rounded-lg bg-athletic px-5 py-2.5 text-sm font-semibold text-white"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{isSaving ? "Saving..." : "Finish & Save"}</span>
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700"
                >
                  <Square className="h-4 w-4" />
                  <span>Stop</span>
                </button>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-bold text-navy">Recorded Jump Attempts</h2>
            {attempts.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">No jumps recorded yet.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {attempts.map((a) => (
                  <li key={a.attemptNumber} className="flex justify-between rounded-lg bg-slate-50 px-3 py-2">
                    <span>Attempt #{a.attemptNumber}</span>
                    <span className="font-bold text-athletic">
                      ~{a.estimatedHeightCm ?? 0} cm
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
