import * as ort from "onnxruntime-web";
import type { BoundingBox, DetectedFace } from "@/lib/types";
import { bitmapToCanvas, imageDataToNCHW } from "./preprocess";

const DETECTOR_WIDTH = 320;
const DETECTOR_HEIGHT = 240;
const SCORE_THRESHOLD = 0.7;
const IOU_THRESHOLD = 0.3;

let session: ort.InferenceSession | null = null;

export async function loadDetector(): Promise<void> {
  if (session) return;
  ort.env.wasm.wasmPaths =
    "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.24.3/dist/";
  session = await ort.InferenceSession.create("/models/face_detection.onnx", {
    executionProviders: ["wasm"],
  });
}

export async function detectFaces(
  bitmap: ImageBitmap,
  photoId: string,
): Promise<DetectedFace[]> {
  if (!session) throw new Error("Detector not loaded");

  const canvas = bitmapToCanvas(bitmap, DETECTOR_WIDTH, DETECTOR_HEIGHT);
  const ctx = canvas.getContext("2d")!;
  const imageData = ctx.getImageData(0, 0, DETECTOR_WIDTH, DETECTOR_HEIGHT);
  const tensorData = imageDataToNCHW(imageData, 127, 128);

  const inputTensor = new ort.Tensor("float32", tensorData, [
    1,
    3,
    DETECTOR_HEIGHT,
    DETECTOR_WIDTH,
  ]);

  // Use explicit input name — don't rely on inputNames[0] which may include initializers
  const results = await session.run({ input: inputTensor });

  const outputNames = session.outputNames;
  const scores = results[outputNames[0]].data as Float32Array;
  const boxes = results[outputNames[1]].data as Float32Array;

  return postProcessDetections(scores, boxes, photoId);
}

function postProcessDetections(
  scores: Float32Array,
  boxes: Float32Array,
  photoId: string,
): DetectedFace[] {
  const numDetections = scores.length / 2;
  const candidates: { box: number[]; score: number }[] = [];

  for (let i = 0; i < numDetections; i++) {
    const faceScore = scores[i * 2 + 1];
    if (faceScore < SCORE_THRESHOLD) continue;

    const x1 = boxes[i * 4];
    const y1 = boxes[i * 4 + 1];
    const x2 = boxes[i * 4 + 2];
    const y2 = boxes[i * 4 + 3];

    candidates.push({
      box: [
        Math.max(0, x1),
        Math.max(0, y1),
        Math.min(1, x2),
        Math.min(1, y2),
      ],
      score: faceScore,
    });
  }

  const kept = nms(candidates, IOU_THRESHOLD);

  return kept.map((c, i) => ({
    id: `${photoId}_face_${i}`,
    photoId,
    box: {
      x: c.box[0],
      y: c.box[1],
      width: c.box[2] - c.box[0],
      height: c.box[3] - c.box[1],
    } as BoundingBox,
    score: c.score,
  }));
}

function nms(
  candidates: { box: number[]; score: number }[],
  iouThreshold: number,
): { box: number[]; score: number }[] {
  const sorted = [...candidates].sort((a, b) => b.score - a.score);
  const keep: { box: number[]; score: number }[] = [];

  for (const c of sorted) {
    let shouldKeep = true;
    for (const k of keep) {
      if (computeIou(c.box, k.box) > iouThreshold) {
        shouldKeep = false;
        break;
      }
    }
    if (shouldKeep) keep.push(c);
  }

  return keep;
}

function computeIou(a: number[], b: number[]): number {
  const ix1 = Math.max(a[0], b[0]);
  const iy1 = Math.max(a[1], b[1]);
  const ix2 = Math.min(a[2], b[2]);
  const iy2 = Math.min(a[3], b[3]);

  const iw = Math.max(0, ix2 - ix1);
  const ih = Math.max(0, iy2 - iy1);
  const intersection = iw * ih;

  const aArea = (a[2] - a[0]) * (a[3] - a[1]);
  const bArea = (b[2] - b[0]) * (b[3] - b[1]);

  return intersection / (aArea + bArea - intersection);
}

export function disposeDetector(): void {
  session?.release();
  session = null;
}
