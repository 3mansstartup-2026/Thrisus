import type { NormalizedLandmarkPoint } from "@/lib/pdp/tryon-landmarks";

export interface DetectedAnatomicalLandmarks {
  faceLandmarks: readonly NormalizedLandmarkPoint[] | null;
  poseLandmarks: readonly NormalizedLandmarkPoint[] | null;
}

interface LandmarkerBundle {
  faceImage: { detect: (img: HTMLImageElement) => { faceLandmarks?: NormalizedLandmarkPoint[][] } };
  poseImage: { detect: (img: HTMLImageElement) => { landmarks?: NormalizedLandmarkPoint[][] } };
  faceVideo: { detectForVideo: (video: HTMLVideoElement, ts: number) => { faceLandmarks?: NormalizedLandmarkPoint[][] } };
  poseVideo: { detectForVideo: (video: HTMLVideoElement, ts: number) => { landmarks?: NormalizedLandmarkPoint[][] } };
}

const WASM_ROOT =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm";
const FACE_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
const POSE_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task";

let bundlePromise: Promise<LandmarkerBundle | null> | null = null;

async function getMediaPipeBundle(): Promise<LandmarkerBundle | null> {
  if (typeof window === "undefined") return null;
  if (bundlePromise) return bundlePromise;

  bundlePromise = (async () => {
    try {
      const probe = await fetch(`${WASM_ROOT}/vision_wasm_internal.js`, {
        method: "HEAD",
        signal: AbortSignal.timeout(2500),
      });
      if (!probe.ok) {
        return null;
      }

      const vision = await import("@mediapipe/tasks-vision");
      const fileset = await vision.FilesetResolver.forVisionTasks(WASM_ROOT);

      const [faceImage, poseImage, faceVideo, poseVideo] = await Promise.all([
        vision.FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: FACE_MODEL_URL },
          runningMode: "IMAGE",
          numFaces: 1,
        }),
        vision.PoseLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: POSE_MODEL_URL },
          runningMode: "IMAGE",
          numPoses: 1,
        }),
        vision.FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: FACE_MODEL_URL },
          runningMode: "VIDEO",
          numFaces: 1,
        }),
        vision.PoseLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: POSE_MODEL_URL },
          runningMode: "VIDEO",
          numPoses: 1,
        }),
      ]);

      return { faceImage, poseImage, faceVideo, poseVideo };
    } catch {
      return null;
    }
  })();

  return bundlePromise;
}

export async function detectImageAnatomicalLandmarks(
  img: HTMLImageElement
): Promise<DetectedAnatomicalLandmarks | null> {
  const bundle = await getMediaPipeBundle();
  if (!bundle) return null;
  try {
    const faceRes = bundle.faceImage.detect(img);
    const poseRes = bundle.poseImage.detect(img);
    const faceLandmarks = faceRes.faceLandmarks?.[0] ?? null;
    const poseLandmarks = poseRes.landmarks?.[0] ?? null;
    if (!faceLandmarks && !poseLandmarks) return null;
    return { faceLandmarks, poseLandmarks };
  } catch {
    return null;
  }
}

export async function detectVideoAnatomicalLandmarks(
  video: HTMLVideoElement,
  timestampMs: number
): Promise<DetectedAnatomicalLandmarks | null> {
  const bundle = await getMediaPipeBundle();
  if (!bundle) return null;
  try {
    const faceRes = bundle.faceVideo.detectForVideo(video, timestampMs);
    const poseRes = bundle.poseVideo.detectForVideo(video, timestampMs);
    const faceLandmarks = faceRes.faceLandmarks?.[0] ?? null;
    const poseLandmarks = poseRes.landmarks?.[0] ?? null;
    if (!faceLandmarks && !poseLandmarks) return null;
    return { faceLandmarks, poseLandmarks };
  } catch {
    return null;
  }
}
