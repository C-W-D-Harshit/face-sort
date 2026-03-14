import * as ort from "onnxruntime-web"
import type { BoundingBox, FaceEmbedding } from "@/lib/types"

const EMBED_SIZE = 112
const FACE_PADDING = 0.25

let session: ort.InferenceSession | null = null
let loadPromise: Promise<void> | null = null

export async function loadEmbedder(): Promise<void> {
  if (session) return
  if (loadPromise) return loadPromise
  loadPromise = doLoad()
  return loadPromise
}

async function doLoad(): Promise<void> {
  ort.env.wasm.wasmPaths =
    "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.24.3/dist/"
  session = await ort.InferenceSession.create("/models/face_embedding.onnx", {
    executionProviders: ["wasm"],
  })
  loadPromise = null
}

export async function embedFace(
  bitmap: ImageBitmap,
  faceId: string,
  photoId: string,
  box: BoundingBox,
): Promise<FaceEmbedding> {
  if (!session) throw new Error("Embedder not loaded")

  const bw = bitmap.width
  const bh = bitmap.height

  const padX = box.width * FACE_PADDING
  const padY = box.height * FACE_PADDING
  const sx = Math.max(0, box.x * bw - padX * bw)
  const sy = Math.max(0, box.y * bh - padY * bh)
  const sw = Math.min(bw - sx, (box.width + 2 * padX) * bw)
  const sh = Math.min(bh - sy, (box.height + 2 * padY) * bh)

  const canvas = new OffscreenCanvas(EMBED_SIZE, EMBED_SIZE)
  const ctx = canvas.getContext("2d")!
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, EMBED_SIZE, EMBED_SIZE)

  const imageData = ctx.getImageData(0, 0, EMBED_SIZE, EMBED_SIZE)

  const { data, width, height } = imageData
  const chw = new Float32Array(3 * height * width)
  const pixels = height * width
  for (let i = 0; i < pixels; i++) {
    chw[i] = (data[i * 4] - 127.5) / 127.5 // R
    chw[pixels + i] = (data[i * 4 + 1] - 127.5) / 127.5 // G
    chw[2 * pixels + i] = (data[i * 4 + 2] - 127.5) / 127.5 // B
  }

  const inputTensor = new ort.Tensor("float32", chw, [
    1,
    3,
    EMBED_SIZE,
    EMBED_SIZE,
  ])

  const results = await session.run({ "input.1": inputTensor })
  const outputName = session.outputNames[0]
  const rawEmbedding = results[outputName].data as Float32Array

  const embedding = l2Normalize(rawEmbedding)

  return { faceId, photoId, embedding, box }
}

function l2Normalize(vec: Float32Array): Float32Array {
  let sum = 0
  for (let i = 0; i < vec.length; i++) sum += vec[i] * vec[i]
  const norm = Math.sqrt(sum)
  if (norm === 0) return vec
  const result = new Float32Array(vec.length)
  for (let i = 0; i < vec.length; i++) result[i] = vec[i] / norm
  return result
}

export function disposeEmbedder(): void {
  session?.release()
  session = null
  loadPromise = null
}
