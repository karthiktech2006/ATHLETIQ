import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FilesetResolver,
  PoseLandmarker,
  type NormalizedLandmark,
} from "@mediapipe/tasks-vision";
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
import { evaluatePersonCount, FPSMonitor } from "@/utils/poseQuality";
import {
  extractSquatLandmarksFromMediaPipe,
  SquatDetector,
  type SquatFrameOutput,
} from "@/utils/squatDetector";

const SKELETON_CONNECTIONS: Array<[number, number]> = [
  [11, 12], // shoulders
  [11, 23], // left torso
  [12, 24], // right torso
  [23, 24], // hips
  [23, 25], // left thigh
  [25, 27], // left shin
  [24, 26], // right thigh
  [26, 28], // right shin
];

const INITIAL_OUTPUT: SquatFrameOutput = {
  state: "WAITING",
  validReps: 0,
  invalidReps: 0,
  kneeAngleDeg: null,
  hipAngleDeg: null,
  poseConfidence: 0,
  quality: "GOOD",
  feedback: "Enable camera to begin squat assessment.",
  repCompletedThisFrame: null,
};

export function SquatAssessmentPage() {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const rafRef = useRef<number | null>(null);
  const detectorRef = useRef<SquatDetector>(new SquatDetector());
  const startTimeIsoRef = useRef<string | null>(null);
  const startPerfMsRef = useRef<number>(0);
  const confidenceSamplesRef = useRef<number[]>([]);
  const warningsSetRef = useRef<Set<string>>(new Set());
  const fpsMonitorRef = useRef<FPSMonitor>(new FPSMonitor(30));

  const [isInitializing, setIsInitializing] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const isPausedRef = useRef(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [liveFps, setLiveFps] = useState(0);
  const [frameOutput, setFrameOutput] = useState<SquatFrameOutput>(INITIAL_OUTPUT);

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
        Math.floor((performance.now() - startPerfMsRef.current) / 1000)
      );
    }, 500);
    return () => window.clearInterval(interval);
  }, [isRunning, isPaused]);

  const drawSkeleton = (
    landmarks: NormalizedLandmark[],
    quality: SquatFrameOutput["quality"]
  ) => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    if (
      canvas.width !== video.videoWidth ||
      canvas.height !== video.videoHeight
    ) {
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const strokeColor =
      quality === "GOOD"
        ? "#16A34A"
        : quality === "LOW_VISIBILITY"
        ? "#F59E0B"
        : "#EF4444";

    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = 4;
    for (const [startIdx, endIdx] of SKELETON_CONNECTIONS) {
      const a = landmarks[startIdx];
      const b = landmarks[endIdx];
      if (!a || !b) continue;
      ctx.beginPath();
      ctx.moveTo(a.x * canvas.width, a.y * canvas.height);
      ctx.lineTo(b.x * canvas.width, b.y * canvas.height);
      ctx.stroke();
    }

    ctx.fillStyle = "#2563EB";
    for (const idx of [11, 12, 23, 24, 25, 26, 27, 28]) {
      const pt = landmarks[idx];
      if (!pt) continue;
      ctx.beginPath();
      ctx.arc(pt.x * canvas.width, pt.y * canvas.height, 6, 0, 2 * Math.PI);
      ctx.fill();
    }
  };

  const initLandmarker = async (): Promise<PoseLandmarker> => {
    if (landmarkerRef.current) return landmarkerRef.current;

    const vision = await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm"
    );

    const modelAssetPath =
      "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

    try {
      const gpuLandmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath, delegate: "GPU" },
        runningMode: "VIDEO",
        numPoses: 2,
      });
      landmarkerRef.current = gpuLandmarker;
      return gpuLandmarker;
    } catch {
      const cpuLandmarker = await PoseLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath, delegate: "CPU" },
        runningMode: "VIDEO",
        numPoses: 2,
      });
      landmarkerRef.current = cpuLandmarker;
      return cpuLandmarker;
    }
  };

  const runDetectionLoop = useCallback(() => {
    const video = videoRef.current;
    const landmarker = landmarkerRef.current;
    if (!video || !landmarker || !streamRef.current) return;

    if (video.readyState >= 2 && !isPausedRef.current) {
      const nowMs = performance.now();
      setLiveFps(fpsMonitorRef.current.recordFrame(nowMs));
      const result = landmarker.detectForVideo(video, nowMs);
      const poses = result.landmarks ?? [];
      const personCheck = evaluatePersonCount(poses.length);

      if (personCheck.isAcceptable) {
        const pose = poses[0];
        const mapped = extractSquatLandmarksFromMediaPipe(pose);
        const output = detectorRef.current.processLandmarks(
          mapped,
          nowMs - startPerfMsRef.current
        );
        if (output.poseConfidence > 0) {
          confidenceSamplesRef.current.push(output.poseConfidence);
        }
        if (output.quality !== "GOOD") {
          warningsSetRef.current.add(output.feedback);
        }
        setFrameOutput(output);
        drawSkeleton(pose, output.quality);
      } else {
        const ctx = canvasRef.current?.getContext("2d");
        if (ctx && canvasRef.current) {
          ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
        }
        if (personCheck.warning) {
          warningsSetRef.current.add(personCheck.warning);
        }
        setFrameOutput((prev) => ({
          ...prev,
          kneeAngleDeg: null,
          hipAngleDeg: null,
          poseConfidence: 0,
          quality: "OCCLUDED",
          feedback: personCheck.warning ?? "Adjust camera framing.",
        }));
      }
    }

    rafRef.current = requestAnimationFrame(runDetectionLoop);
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

      await initLandmarker();

      detectorRef.current.reset();
      confidenceSamplesRef.current = [];
      warningsSetRef.current.clear();
      startTimeIsoRef.current = new Date().toISOString();
      startPerfMsRef.current = performance.now();
      setElapsedSeconds(0);
      setIsRunning(true);
      rafRef.current = requestAnimationFrame(runDetectionLoop);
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

  const handleReset = () => {
    detectorRef.current.reset();
    confidenceSamplesRef.current = [];
    warningsSetRef.current.clear();
    startPerfMsRef.current = performance.now();
    startTimeIsoRef.current = new Date().toISOString();
    setElapsedSeconds(0);
    setFrameOutput({
      ...INITIAL_OUTPUT,
      feedback: isRunning
        ? "Counter reset. Stand upright to begin."
        : INITIAL_OUTPUT.feedback,
    });
  };

  const handleTogglePause = () => {
    setIsPaused((prev) => {
      const next = !prev;
      isPausedRef.current = next;
      return next;
    });
  };

  const handleFinishAndSave = async () => {
    if (
      detectorRef.current.records.length === 0 &&
      !window.confirm(
        "No repetitions have been recorded yet. Are you sure you want to finish and save this session?"
      )
    ) {
      return;
    }
    stopCamera();
    setIsSaving(true);
    setError(null);

    try {
      const samples = confidenceSamplesRef.current;
      const avgConf =
        samples.length > 0
          ? Number(
              (samples.reduce((a, b) => a + b, 0) / samples.length).toFixed(3)
            )
          : 0;

      const warnings = Array.from(warningsSetRef.current);
      const saved = await assessmentApi.submitSquat({
        duration_seconds: Number(
          Math.max(0, (performance.now() - startPerfMsRef.current) / 1000).toFixed(1)
        ),
        camera_source: "webcam_mediapipe_pose_lite",
        started_at: startTimeIsoRef.current ?? new Date().toISOString(),
        completed_at: new Date().toISOString(),
        pose_confidence_avg: avgConf,
        measurement_quality: warnings.length > 0 ? "WARNINGS_PRESENT" : "GOOD",
        quality_warnings: warnings,
        reps: detectorRef.current.records,
      });

      navigate(`/athlete/assessments/${saved.id}`);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to save assessment results."
      );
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
            <h1 className="text-2xl font-bold text-navy">
              Live Squat Assessment
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Position your full body in view (shoulders to ankles). Perform
              controlled squats until thighs are parallel.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-navy">
            <Activity className="h-4 w-4 text-electric" />
            <span>Timer: {formatTime(elapsedSeconds)}</span>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Camera preview + skeleton overlay */}
          <div className="lg:col-span-2">
            <div className="relative aspect-video overflow-hidden rounded-2xl border border-slate-200 bg-navy-900">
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
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-navy/80 p-6 text-center text-white">
                  <Camera className="h-12 w-12 text-athletic-light" />
                  <p className="mt-3 text-base font-semibold">
                    Camera Preview Ready
                  </p>
                  <p className="mt-1 max-w-md text-xs text-slate-300">
                    Video is processed locally in your browser using MediaPipe
                    Pose Landmarker. Only movement measurements are saved unless
                    you submit evidence.
                  </p>
                  <button
                    type="button"
                    onClick={() => void handleStart()}
                    disabled={isInitializing}
                    className="mt-5 inline-flex items-center gap-2 rounded-lg bg-electric px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-electric-dark disabled:opacity-60"
                  >
                    {isInitializing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Starting Camera & Pose Model...</span>
                      </>
                    ) : (
                      <>
                        <Camera className="h-4 w-4" />
                        <span>Start Camera Assessment</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {isRunning && (
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void handleFinishAndSave()}
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 rounded-lg bg-athletic px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-athletic-dark disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>
                    {isSaving ? "Saving Report..." : "Finish & Save Assessment"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleTogglePause}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-navy hover:bg-slate-50"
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
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-navy hover:bg-slate-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Reset Counter</span>
                </button>
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100"
                >
                  <Square className="h-4 w-4" />
                  <span>Stop Camera</span>
                </button>
              </div>
            )}
          </div>

          {/* Live telemetry */}
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Movement State
              </div>
              <div className="mt-2 inline-flex rounded-full bg-electric-light px-3 py-1 text-xs font-bold text-electric-dark">
                {frameOutput.state}
              </div>
              <p className="mt-3 text-sm font-medium text-navy">
                {frameOutput.feedback}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="text-xs font-medium text-slate-500">
                  Valid Reps
                </div>
                <div className="mt-1 text-3xl font-extrabold text-athletic">
                  {frameOutput.validReps}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="text-xs font-medium text-slate-500">
                  Invalid Reps
                </div>
                <div className="mt-1 text-3xl font-extrabold text-amber-600">
                  {frameOutput.invalidReps}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-bold text-navy">Live Biomechanics</h2>
              <dl className="mt-3 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-600">Knee Angle</dt>
                  <dd className="font-semibold text-navy">
                    {frameOutput.kneeAngleDeg !== null
                      ? `${frameOutput.kneeAngleDeg}°`
                      : "—"}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Hip Angle</dt>
                  <dd className="font-semibold text-navy">
                    {frameOutput.hipAngleDeg !== null
                      ? `${frameOutput.hipAngleDeg}°`
                      : "—"}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Pose Confidence</dt>
                  <dd className="font-semibold text-navy">
                    {Math.round(frameOutput.poseConfidence * 100)}%
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Measurement Quality</dt>
                  <dd className="font-semibold text-navy">
                    {frameOutput.quality}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Processing Rate</dt>
                  <dd className="font-semibold text-navy">{liveFps} FPS</dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
