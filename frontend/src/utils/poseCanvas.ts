import type { NormalizedLandmark } from "@mediapipe/tasks-vision";
import type { MeasurementQuality } from "@/utils/squatDetector";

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

export function drawPoseSkeleton(
  canvas: HTMLCanvasElement | null,
  video: HTMLVideoElement | null,
  landmarks: NormalizedLandmark[],
  quality: MeasurementQuality
): void {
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
      ? "#20C997"
      : quality === "LOW_VISIBILITY"
      ? "#FFAD42"
      : "#F05252";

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

  ctx.fillStyle = "#087BFF";
  for (const idx of [11, 12, 23, 24, 25, 26, 27, 28]) {
    const pt = landmarks[idx];
    if (!pt) continue;
    ctx.beginPath();
    ctx.arc(pt.x * canvas.width, pt.y * canvas.height, 6, 0, 2 * Math.PI);
    ctx.fill();
  }
}
