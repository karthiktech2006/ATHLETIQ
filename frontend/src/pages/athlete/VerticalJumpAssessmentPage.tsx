import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
import {
  Activity,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Info,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Square,
} from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { ApiError, assessmentApi } from "@/services/api";
import { drawPoseSkeleton } from "@/utils/poseCanvas";
import { evaluatePersonCount, FPSMonitor } from "@/utils/poseQuality";
import { extractSquatLandmarksFromMediaPipe } from "@/utils/squatDetector";
import {
  VerticalJumpEstimator,
  type JumpAttempt,
  type VerticalJumpFrameOutput,
} from "@/utils/verticalJumpEstimator";

const INITIAL_OUTPUT: VerticalJumpFrameOutput = {
  state: "WAITING",
  calibrated: false,
  attemptsCount: 0,
  maxAttempts: 3,
  latestEstimatedCm: null,
  bestEstimatedCm: null,
  poseConfidence: 0,
  quality: "GOOD",
  feedback: "Enter your standing height and start camera to calibrate.",
  latestAttempt: null,
};

function formatCameraError(err: unknown): string {
  if (err instanceof DOMException) {
    if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
      return "Camera permission was denied. Allow camera access in your browser settings and try again.";
    }
    if (err.name === "NotFoundError" || err.name === "DevicesNotFoundError") {
      return "No camera device was found on this system.";
    }
    if (err.name === "NotReadableError" || err.name === "TrackStartError") {
      return "Camera is currently in use by another application.";
    }
  }
  return err instanceof Error
    ? err.message
    : "Unable to initialize camera or pose landmarker.";
}

export function VerticalJumpAssessmentPage() {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const rafRef = useRef<number | null>(null);
  const estimatorRef = useRef<VerticalJumpEstimator>(new VerticalJumpEstimator(170));
  const startIsoRef = useRef<string | null>(null);
  const startPerfRef = useRef<number>(0);
  const confSamplesRef = useRef<number[]>([]);
  const warningsSetRef = useRef<Set<string>>(new Set());
  const isPausedRef = useRef(false);
  const fpsMonitorRef = useRef<FPSMonitor>(new FPSMonitor(30));

  const [heightCm, setHeightCm] = useState("170");
  const [isInitializing, setIsInitializing] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [liveFps, setLiveFps] = useState(0);
  const [attempts, setAttempts] = useState<JumpAttempt[]>([]);
  const [frameOutput, setFrameOutput] = useState<VerticalJumpFrameOutput>(INITIAL_OUTPUT);
  const [error, setError] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setIsRunning(false);
    setIsPaused(false);
    isPausedRef.current = false;
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
      landmarkerRef.current?.close();
    };
  }, [stopCamera]);

  useEffect(() => {
    if (!isRunning || isPaused) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds(
        Math.floor((performance.now() - startPerfRef.current) / 1000)
      );
    }, 500);
    return () => window.clearInterval(interval);
  }, [isRunning, isPaused]);

  const loop = useCallback(() => {
    const video = videoRef.current;
    const lm = landmarkerRef.current;
    if (!video || !lm || !streamRef.current) return;

    if (video.readyState >= 2 && !isPausedRef.current) {
      const now = performance.now();
      setLiveFps(fpsMonitorRef.current.recordFrame(now));
      const res = lm.detectForVideo(video, now);
      const poses = res.landmarks ?? [];
      const personCheck = evaluatePersonCount(poses.length);

      if (personCheck.isAcceptable) {
        const pose = poses[0];
        const out = estimatorRef.current.processLandmarks(
          extractSquatLandmarksFromMediaPipe(pose),
          now - startPerfRef.current
        );
        if (out.poseConfidence > 0) confSamplesRef.current.push(out.poseConfidence);
        if (out.quality !== "GOOD") warningsSetRef.current.add(out.feedback);
        setFrameOutput(out);
        if (out.latestAttempt) {
          setAttempts([...estimatorRef.current.attempts]);
        }
        drawPoseSkeleton(canvasRef.current, video, pose, out.quality);
      } else {
        const ctx = canvasRef.current?.getContext("2d");
        if (ctx && canvasRef.current) {
          ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
        }
        if (personCheck.warning) warningsSetRef.current.add(personCheck.warning);
        setFrameOutput((prev) => ({
          ...prev,
          poseConfidence: 0,
          quality: "OCCLUDED",
          feedback: personCheck.warning ?? "Step fully into view.",
        }));
      }
    }
    rafRef.current = requestAnimationFrame(loop);
  }, []);

  const handleStart = async () => {
    const parsedHeight = Number(heightCm);
    if (!Number.isFinite(parsedHeight) || parsedHeight < 100 || parsedHeight > 240) {
      setError("Please enter a valid standing height between 100 cm and 240 cm.");
      return;
    }

    setError(null);
    setIsInitializing(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          "Camera API is not supported in this browser or insecure context."
        );
      }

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
            numPoses: 2,
          });
        } catch {
          landmarkerRef.current = await PoseLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath, delegate: "CPU" },
            runningMode: "VIDEO",
            numPoses: 2,
          });
        }
      }

      estimatorRef.current = new VerticalJumpEstimator(parsedHeight);
      confSamplesRef.current = [];
      warningsSetRef.current.clear();
      setAttempts([]);
      setFrameOutput({ ...INITIAL_OUTPUT, state: "BASELINE" });
      startIsoRef.current = new Date().toISOString();
      startPerfRef.current = performance.now();
      setElapsedSeconds(0);
      setIsRunning(true);
      rafRef.current = requestAnimationFrame(loop);
    } catch (err) {
      stopCamera();
      setError(formatCameraError(err));
    } finally {
      setIsInitializing(false);
    }
  };

  const handleTogglePause = () => {
    setIsPaused((prev) => {
      const next = !prev;
      isPausedRef.current = next;
      return next;
    });
  };

  const handleReset = () => {
    estimatorRef.current = new VerticalJumpEstimator(Number(heightCm) || null);
    confSamplesRef.current = [];
    warningsSetRef.current.clear();
    setAttempts([]);
    startPerfRef.current = performance.now();
    startIsoRef.current = new Date().toISOString();
    setElapsedSeconds(0);
    setFrameOutput({
      ...INITIAL_OUTPUT,
      state: isRunning ? "BASELINE" : "WAITING",
      feedback: isRunning
        ? "Reset complete. Stand still upright for baseline calibration."
        : INITIAL_OUTPUT.feedback,
    });
  };

  const handleSave = async () => {
    if (
      attempts.length === 0 &&
      !window.confirm(
        "No jump attempts have been recorded yet. Finish and save anyway?"
      )
    ) {
      return;
    }

    stopCamera();
    setIsSaving(true);
    try {
      const bestCm = attempts.reduce(
        (max, a) => Math.max(max, a.estimatedHeightCm ?? 0),
        0
      );
      const samples = confSamplesRef.current;
      const avgConf = samples.length
        ? Number((samples.reduce((a, b) => a + b, 0) / samples.length).toFixed(3))
        : 0;
      const warnings = Array.from(warningsSetRef.current);

      const saved = await assessmentApi.submitGeneric({
        assessment_type: "VERTICAL_JUMP",
        duration_seconds: Number(
          Math.max(0, (performance.now() - startPerfRef.current) / 1000).toFixed(1)
        ),
        camera_source: "webcam_mediapipe_monocular_approx",
        started_at: startIsoRef.current ?? new Date().toISOString(),
        completed_at: new Date().toISOString(),
        pose_confidence_avg: avgConf,
        measurement_quality: warnings.length > 0 ? "WARNINGS_PRESENT" : "GOOD",
        quality_warnings: warnings,
        valid_reps: attempts.filter((a) => a.isValid).length,
        invalid_reps: attempts.filter((a) => !a.isValid).length,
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

  const formatTime = (secs: number) => {
    const m = String(Math.floor(secs / 60)).padStart(2, "0");
    const s = String(secs % 60).padStart(2, "0");
    return `${m}:${s}`;
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-navy dark:text-white">
              Vertical Jump Assessment
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-mutedgray">
              Stand still upright for baseline calibration, then perform up to 3
              vertical jumps with full body in view.
            </p>
          </div>
          <div className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-navy dark:border-white/10 dark:bg-navy-800 dark:text-white">
            <span className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-electric dark:text-cyanbrand" />
              <span>Timer: {formatTime(elapsedSeconds)}</span>
            </span>
            <span className="border-l border-slate-200 pl-3 text-xs text-slate-500 dark:border-white/10 dark:text-mutedgray">
              {liveFps} FPS
            </span>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4 text-xs text-amber-950 dark:text-amber-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <p>
            Monocular camera video without an external physical calibration target
            provides an estimated displacement based on your standing body-segment
            proportion, not an exact force-plate or Vertec measurement.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-danger/30 bg-danger/10 p-4 text-sm text-danger"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <div className="relative aspect-video overflow-hidden rounded-2xl border border-slate-200 bg-navy-950 dark:border-white/10">
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full object-cover"
              />
              <canvas
                ref={canvasRef}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              />
              {!isRunning && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-navy-950/85 p-6 text-center text-white">
                  <Camera className="h-10 w-10 text-cyanbrand" />
                  <div className="flex items-center gap-2 text-sm">
                    <label htmlFor="height-cm">Standing Height (cm):</label>
                    <input
                      id="height-cm"
                      type="number"
                      min={100}
                      max={240}
                      value={heightCm}
                      onChange={(e) => setHeightCm(e.target.value)}
                      className="w-24 rounded-lg px-2.5 py-1.5 text-navy"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleStart()}
                    disabled={isInitializing}
                    className="inline-flex items-center gap-2 rounded-xl bg-electric px-5 py-2.5 text-sm font-semibold text-white hover:bg-electric-dark disabled:opacity-60"
                  >
                    {isInitializing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Starting Camera & Pose Model...</span>
                      </>
                    ) : (
                      <>
                        <Camera className="h-4 w-4" />
                        <span>Start Jump Camera</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {isRunning && (
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 rounded-xl bg-athletic px-5 py-2.5 text-sm font-semibold text-white hover:bg-athletic-dark disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{isSaving ? "Saving..." : "Finish & Save"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleTogglePause}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-navy hover:bg-slate-50 dark:border-white/15 dark:bg-navy-800 dark:text-white"
                >
                  {isPaused ? (
                    <>
                      <Play className="h-4 w-4" />
                      <span>Resume</span>
                    </>
                  ) : (
                    <>
                      <Pause className="h-4 w-4" />
                      <span>Pause</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-navy hover:bg-slate-50 dark:border-white/15 dark:bg-navy-800 dark:text-white"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Retake / Reset</span>
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/10 px-4 py-2.5 text-sm font-semibold text-danger hover:bg-danger/20"
                >
                  <Square className="h-4 w-4" />
                  <span>Stop</span>
                </button>
              </div>
            )}
          </div>

          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-navy-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-mutedgray">
                  Phase & Calibration
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    frameOutput.calibrated
                      ? "bg-athletic/15 text-athletic-dark dark:text-athletic"
                      : "bg-warning/15 text-amber-800 dark:text-warning"
                  }`}
                >
                  {frameOutput.calibrated ? "Calibrated" : "Pending Calibration"}
                </span>
              </div>
              <div className="mt-2 inline-flex rounded-full bg-electric/10 px-3 py-1 text-xs font-bold text-electric dark:bg-electric/20 dark:text-cyanbrand">
                {frameOutput.state}
              </div>
              <p className="mt-3 text-sm font-medium text-navy dark:text-white">
                {frameOutput.feedback}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-navy-800">
                <div className="text-xs text-slate-500 dark:text-mutedgray">
                  Jump Attempts
                </div>
                <div className="mt-1 font-display text-2xl font-extrabold text-navy dark:text-white">
                  {attempts.length} / {frameOutput.maxAttempts}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-navy-800">
                <div className="text-xs text-slate-500 dark:text-mutedgray">
                  Best Estimate
                </div>
                <div className="mt-1 font-display text-2xl font-extrabold text-athletic">
                  {frameOutput.bestEstimatedCm !== null
                    ? `~${frameOutput.bestEstimatedCm} cm`
                    : "—"}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-navy-800">
              <h2 className="font-display text-sm font-bold text-navy dark:text-white">
                Recorded Jump Attempts
              </h2>
              {attempts.length === 0 ? (
                <p className="mt-3 text-xs text-slate-500 dark:text-mutedgray">
                  No jumps recorded yet. Complete baseline calibration and jump
                  upward.
                </p>
              ) : (
                <ul className="mt-3 space-y-2 text-xs">
                  {attempts.map((a) => (
                    <li
                      key={a.attemptNumber}
                      className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-navy-900"
                    >
                      <div>
                        <div className="font-semibold text-navy dark:text-white">
                          Attempt #{a.attemptNumber} ({a.isValid ? "Valid" : "Invalid"})
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-mutedgray">
                          Quality: {a.quality} · Conf: {Math.round(a.poseConfidence * 100)}%
                        </div>
                      </div>
                      <span className="font-display text-sm font-bold text-athletic">
                        ~{a.estimatedHeightCm ?? 0} cm
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
