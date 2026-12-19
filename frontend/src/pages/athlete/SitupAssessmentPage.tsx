import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";
import { Camera, CheckCircle2, Loader2, Square } from "lucide-react";
import { AppShell } from "@/components/layout/AppShell";
import { ApiError, assessmentApi } from "@/services/api";
import { extractSquatLandmarksFromMediaPipe } from "@/utils/squatDetector";
import { SitupDetector, type SitupFrameOutput } from "@/utils/situpDetector";

export function SitupAssessmentPage() {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<PoseLandmarker | null>(null);
  const rafRef = useRef<number | null>(null);
  const detectorRef = useRef<SitupDetector>(new SitupDetector());
  const startIsoRef = useRef<string | null>(null);
  const startPerfRef = useRef<number>(0);
  const confRef = useRef<number[]>([]);

  const [isInitializing, setIsInitializing] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<SitupFrameOutput>({
    state: "WAITING",
    validReps: 0,
    invalidReps: 0,
    hipAngleDeg: null,
    poseConfidence: 0,
    quality: "GOOD",
    feedback: "Position camera in side profile to begin sit-up test.",
  });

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
        const frame = detectorRef.current.processLandmarks(
          extractSquatLandmarksFromMediaPipe(pose),
          now - startPerfRef.current
        );
        if (frame.poseConfidence > 0) confRef.current.push(frame.poseConfidence);
        setOutput(frame);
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
      detectorRef.current.reset();
      confRef.current = [];
      startIsoRef.current = new Date().toISOString();
      startPerfRef.current = performance.now();
      setIsRunning(true);
      rafRef.current = requestAnimationFrame(loop);
    } catch (err) {
      stopCamera();
      setError(err instanceof Error ? err.message : "Unable to start sit-up assessment.");
    } finally {
      setIsInitializing(false);
    }
  };

  const handleSave = async () => {
    stopCamera();
    setIsSaving(true);
    try {
      const samples = confRef.current;
      const avgConf = samples.length
        ? Number((samples.reduce((a, b) => a + b, 0) / samples.length).toFixed(3))
        : 0;
      const saved = await assessmentApi.submitGeneric({
        assessment_type: "SIT_UP",
        duration_seconds: Number(((performance.now() - startPerfRef.current) / 1000).toFixed(1)),
        camera_source: "webcam_mediapipe_pose_lite",
        started_at: startIsoRef.current ?? new Date().toISOString(),
        completed_at: new Date().toISOString(),
        pose_confidence_avg: avgConf,
        measurement_quality: "GOOD",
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

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy">Sit-up Assessment</h1>
          <p className="mt-1 text-sm text-slate-600">
            Place camera in a side profile so shoulders, hips, and knees are visible.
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
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-navy/80 p-6 text-white">
                  <button
                    type="button"
                    onClick={() => void handleStart()}
                    disabled={isInitializing}
                    className="inline-flex items-center gap-2 rounded-lg bg-electric px-5 py-2.5 text-sm font-semibold text-white hover:bg-electric-dark disabled:opacity-60"
                  >
                    {isInitializing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                    <span>{isInitializing ? "Loading Model..." : "Start Sit-up Camera"}</span>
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
                  className="inline-flex items-center gap-2 rounded-lg bg-athletic px-5 py-2.5 text-sm font-semibold text-white hover:bg-athletic-dark"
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

          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs font-semibold uppercase text-slate-500">State</div>
              <div className="mt-2 inline-flex rounded-full bg-electric-light px-3 py-1 text-xs font-bold text-electric-dark">
                {output.state}
              </div>
              <p className="mt-3 text-sm text-navy">{output.feedback}</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-xs text-slate-500">Valid Reps</div>
                <div className="mt-1 text-3xl font-extrabold text-athletic">{output.validReps}</div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-xs text-slate-500">Invalid Reps</div>
                <div className="mt-1 text-3xl font-extrabold text-amber-600">{output.invalidReps}</div>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-600">Torso-Hip Angle</span>
                <span className="font-semibold text-navy">
                  {output.hipAngleDeg !== null ? `${output.hipAngleDeg}°` : "—"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
