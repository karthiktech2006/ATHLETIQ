import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
import {
  Activity,
  AlertTriangle,
  Camera,
  CheckCircle2,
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
import { SitupDetector, type SitupFrameOutput } from "@/utils/situpDetector";
import { extractSquatLandmarksFromMediaPipe } from "@/utils/squatDetector";

const INITIAL_OUTPUT: SitupFrameOutput = {
  state: "WAITING",
  validReps: 0,
  invalidReps: 0,
  hipAngleDeg: null,
  poseConfidence: 0,
  quality: "GOOD",
  feedback: "Position camera in side profile to begin sit-up test.",
};

export function SitupAssessmentPage() {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const rafRef = useRef<number | null>(null);
  const detectorRef = useRef<SitupDetector>(new SitupDetector());
  const startIsoRef = useRef<string | null>(null);
  const startPerfRef = useRef<number>(0);
  const confRef = useRef<number[]>([]);
  const warningsSetRef = useRef<Set<string>>(new Set());
  const isPausedRef = useRef(false);
  const fpsMonitorRef = useRef<FPSMonitor>(new FPSMonitor(30));

  const [isInitializing, setIsInitializing] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [liveFps, setLiveFps] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<SitupFrameOutput>(INITIAL_OUTPUT);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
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
        const frame = detectorRef.current.processLandmarks(
          extractSquatLandmarksFromMediaPipe(pose),
          now - startPerfRef.current
        );
        if (frame.poseConfidence > 0) confRef.current.push(frame.poseConfidence);
        if (frame.quality !== "GOOD") warningsSetRef.current.add(frame.feedback);
        setOutput(frame);
        drawPoseSkeleton(canvasRef.current, video, pose, frame.quality);
      } else {
        const ctx = canvasRef.current?.getContext("2d");
        if (ctx && canvasRef.current) {
          ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
        }
        if (personCheck.warning) warningsSetRef.current.add(personCheck.warning);
        setOutput((prev) => ({
          ...prev,
          hipAngleDeg: null,
          poseConfidence: 0,
          quality: "OCCLUDED",
          feedback: personCheck.warning ?? "Adjust side-view framing.",
        }));
      }
    }
    rafRef.current = requestAnimationFrame(loop);
  }, []);

  const handleStart = async () => {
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
      detectorRef.current.reset();
      confRef.current = [];
      warningsSetRef.current.clear();
      startIsoRef.current = new Date().toISOString();
      startPerfRef.current = performance.now();
      setElapsedSeconds(0);
      setIsRunning(true);
      rafRef.current = requestAnimationFrame(loop);
    } catch (err) {
      stopCamera();
      setError(
        err instanceof Error
          ? err.message
          : "Unable to access camera or load pose model."
      );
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
    detectorRef.current.reset();
    confRef.current = [];
    warningsSetRef.current.clear();
    startPerfRef.current = performance.now();
    startIsoRef.current = new Date().toISOString();
    setElapsedSeconds(0);
    setOutput({
      ...INITIAL_OUTPUT,
      feedback: isRunning
        ? "Counter reset. Lie back with knees bent to begin."
        : INITIAL_OUTPUT.feedback,
    });
  };

  const handleSave = async () => {
    if (
      detectorRef.current.records.length === 0 &&
      !window.confirm(
        "No repetitions have been recorded yet. Finish and save this sit-up session?"
      )
    ) {
      return;
    }

    stopCamera();
    setIsSaving(true);
    try {
      const samples = confRef.current;
      const avgConf = samples.length
        ? Number((samples.reduce((a, b) => a + b, 0) / samples.length).toFixed(3))
        : 0;
      const warnings = Array.from(warningsSetRef.current);
      const saved = await assessmentApi.submitGeneric({
        assessment_type: "SIT_UP",
        duration_seconds: Number(
          Math.max(0, (performance.now() - startPerfRef.current) / 1000).toFixed(1)
        ),
        camera_source: "webcam_mediapipe_pose_lite",
        started_at: startIsoRef.current ?? new Date().toISOString(),
        completed_at: new Date().toISOString(),
        pose_confidence_avg: avgConf,
        measurement_quality: warnings.length > 0 ? "WARNINGS_PRESENT" : "GOOD",
        quality_warnings: warnings,
        measurement_unit: "reps",
        raw_measurement: {
          valid_reps: detectorRef.current.validReps,
          invalid_reps: detectorRef.current.invalidReps,
        },
        reps: detectorRef.current.records,
      });
      navigate(`/athlete/assessments/${saved.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to save assessment.");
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
              Live Sit-up Assessment
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-mutedgray">
              Place camera in a side profile so shoulders, hips, and knees are
              visible. Curl up until torso reaches top position.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-navy dark:border-white/10 dark:bg-navy-800 dark:text-white">
            <Activity className="h-4 w-4 text-electric dark:text-cyanbrand" />
            <span>Timer: {formatTime(elapsedSeconds)}</span>
          </div>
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
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-navy-950/85 p-6 text-center text-white">
                  <Camera className="h-12 w-12 text-cyanbrand" />
                  <p className="mt-3 text-base font-semibold">
                    Side-Profile Camera Setup
                  </p>
                  <p className="mt-1 max-w-md text-xs text-slate-300">
                    Lie on a flat mat with knees bent. Keep your full upper body
                    and knees inside the frame.
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleStart()}
                    disabled={isInitializing}
                    className="mt-5 inline-flex items-center gap-2 rounded-xl bg-electric px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-electric-dark disabled:opacity-60"
                  >
                    {isInitializing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Starting Camera & Pose Model...</span>
                      </>
                    ) : (
                      <>
                        <Camera className="h-4 w-4" />
                        <span>Start Sit-up Camera</span>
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
                  className="inline-flex items-center gap-2 rounded-xl bg-athletic px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-athletic-dark disabled:opacity-60"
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
                  <span>Reset</span>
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
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-mutedgray">
                Movement State
              </div>
              <div className="mt-2 inline-flex rounded-full bg-electric/10 px-3 py-1 text-xs font-bold text-electric dark:bg-electric/20 dark:text-cyanbrand">
                {output.state}
              </div>
              <p className="mt-3 text-sm font-medium text-navy dark:text-white">
                {output.feedback}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-navy-800">
                <div className="text-xs text-slate-500 dark:text-mutedgray">
                  Valid Reps
                </div>
                <div className="mt-1 font-display text-3xl font-extrabold text-athletic">
                  {output.validReps}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-navy-800">
                <div className="text-xs text-slate-500 dark:text-mutedgray">
                  Invalid Reps
                </div>
                <div className="mt-1 font-display text-3xl font-extrabold text-warning">
                  {output.invalidReps}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-navy-800">
              <h2 className="font-display text-sm font-bold text-navy dark:text-white">
                Live Biomechanics
              </h2>
              <dl className="mt-3 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-600 dark:text-mutedgray">
                    Torso-Hip Angle
                  </dt>
                  <dd className="font-semibold text-navy dark:text-white">
                    {output.hipAngleDeg !== null ? `${output.hipAngleDeg}°` : "—"}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600 dark:text-mutedgray">
                    Pose Confidence
                  </dt>
                  <dd className="font-semibold text-navy dark:text-white">
                    {Math.round(output.poseConfidence * 100)}%
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600 dark:text-mutedgray">
                    Measurement Quality
                  </dt>
                  <dd className="font-semibold text-navy dark:text-white">
                    {output.quality}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600 dark:text-mutedgray">
                    Processing Rate
                  </dt>
                  <dd className="font-semibold text-navy dark:text-white">
                    {liveFps} FPS
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
