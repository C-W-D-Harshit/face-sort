import type {
  UploadedPhoto,
  ProcessingProgress,
  PipelineResult,
  DetectedFace,
  FaceEmbedding,
  PersonGroup,
} from "@/lib/types";
import { loadDetector, detectFaces, disposeDetector } from "./detect";
import { loadEmbedder, embedFace, disposeEmbedder } from "./embed";
import { preprocessImage } from "./preprocess";
import { clusterFaces } from "./cluster";

function yieldToUI(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export async function runPipeline(
  photos: UploadedPhoto[],
  onProgress: (progress: ProcessingProgress) => void,
  signal: AbortSignal,
): Promise<PipelineResult> {
  const startTime = performance.now();
  const warnings: string[] = [];
  const canonical = photos.filter((p) => !p.isDuplicate);
  let facesDetected = 0;

  const report = (
    phase: ProcessingProgress["phase"],
    processedCount: number,
    currentImageName?: string,
  ) => {
    onProgress({
      phase,
      processedCount,
      totalCount: canonical.length,
      currentImageName,
      facesDetected,
      elapsedMs: performance.now() - startTime,
      warnings: [...warnings],
    });
  };

  // Load models
  report("detecting", 0, "Loading models...");
  try {
    await loadDetector();
    await loadEmbedder();
  } catch (e) {
    throw new Error(
      `Failed to load models. Make sure face_detection.onnx and face_embedding.onnx are in public/models/. ${e}`,
    );
  }

  const allFaces: DetectedFace[] = [];
  const allEmbeddings: FaceEmbedding[] = [];
  const facesByPhoto: Record<string, DetectedFace[]> = {};
  const embeddingsByFace: Record<string, FaceEmbedding> = {};

  // Process each image sequentially
  for (let i = 0; i < canonical.length; i++) {
    if (signal.aborted) throw new Error("Processing cancelled");

    const photo = canonical[i];
    report("detecting", i, photo.name);

    try {
      const { bitmap } = await preprocessImage(photo.file);

      // Detect faces
      const faces = await detectFaces(bitmap, photo.id);
      facesByPhoto[photo.id] = faces;
      allFaces.push(...faces);
      facesDetected += faces.length;

      report("embedding", i, photo.name);

      // Embed each detected face
      for (const face of faces) {
        if (signal.aborted) throw new Error("Processing cancelled");
        const embedding = await embedFace(
          bitmap,
          face.id,
          photo.id,
          face.box,
        );
        allEmbeddings.push(embedding);
        embeddingsByFace[face.id] = embedding;
      }

      bitmap.close();
    } catch (e) {
      warnings.push(`Failed to process ${photo.name}: ${e}`);
    }

    await yieldToUI();
  }

  // Cluster
  report("clustering", canonical.length);
  await yieldToUI();
  const clusters = clusterFaces(allEmbeddings);

  // Build person groups
  const personGroups: PersonGroup[] = clusters.map((cluster) => {
    const photoIdSet = new Set<string>();
    let representativeFaceId = cluster.faceIds[0];
    let representativePhotoId = "";
    let representativeBox = { x: 0, y: 0, width: 0, height: 0 };
    let bestScore = -1;

    for (const faceId of cluster.faceIds) {
      const emb = embeddingsByFace[faceId];
      if (emb) {
        photoIdSet.add(emb.photoId);
        // Pick the face with the highest detection score as representative
        const face = allFaces.find((f) => f.id === faceId);
        if (face && face.score > bestScore) {
          bestScore = face.score;
          representativeFaceId = faceId;
          representativePhotoId = emb.photoId;
          representativeBox = emb.box;
        }
      }
    }

    // Count duplicates for photos in this group
    let duplicateCount = 0;
    for (const photoId of photoIdSet) {
      duplicateCount += photos.filter(
        (p) => p.isDuplicate && p.canonicalId === photoId,
      ).length;
    }

    return {
      label: cluster.label,
      clusterId: cluster.clusterId,
      photoIds: [...photoIdSet],
      representativeFaceId,
      representativeBox,
      representativePhotoId,
      faceCount: cluster.faceIds.length,
      duplicateCount,
    };
  });

  // Sort by face count descending
  personGroups.sort((a, b) => b.faceCount - a.faceCount);

  // Find photos with no faces
  const photosWithFaces = new Set(
    allFaces.map((f) => f.photoId),
  );
  const noFacePhotoIds = canonical
    .filter((p) => !photosWithFaces.has(p.id))
    .map((p) => p.id);

  const totalTimeMs = performance.now() - startTime;
  report("complete", canonical.length);

  return {
    personGroups,
    noFacePhotoIds,
    totalFacesDetected: facesDetected,
    totalTimeMs,
    facesByPhoto,
    embeddingsByFace,
  };
}

export async function preloadModels(): Promise<void> {
  try {
    await Promise.all([loadDetector(), loadEmbedder()]);
  } catch {
    // Silently fail — will retry when processing starts
  }
}

export function disposePipeline(): void {
  disposeDetector();
  disposeEmbedder();
}
