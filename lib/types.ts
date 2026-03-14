export interface UploadedPhoto {
  id: string;
  file: File;
  name: string;
  size: number;
  lastModified: number;
  dedupeKey: string;
  isDuplicate: boolean;
  canonicalId?: string;
}

export interface DetectedFace {
  id: string;
  photoId: string;
  box: BoundingBox;
  score: number;
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FaceEmbedding {
  faceId: string;
  photoId: string;
  embedding: Float32Array;
  box: BoundingBox;
}

export interface FaceCluster {
  clusterId: number;
  label: string;
  faceIds: string[];
}

export interface PersonGroup {
  label: string;
  clusterId: number;
  photoIds: string[];
  representativeFaceId: string;
  representativeBox: BoundingBox;
  representativePhotoId: string;
  faceCount: number;
  duplicateCount: number;
}

export type ProcessingPhase =
  | "deduplicating"
  | "preprocessing"
  | "detecting"
  | "embedding"
  | "clustering"
  | "complete";

export interface ProcessingProgress {
  phase: ProcessingPhase;
  processedCount: number;
  totalCount: number;
  currentImageName?: string;
  facesDetected: number;
  elapsedMs: number;
  warnings: string[];
}

export interface PipelineResult {
  personGroups: PersonGroup[];
  noFacePhotoIds: string[];
  totalFacesDetected: number;
  totalTimeMs: number;
  facesByPhoto: Record<string, DetectedFace[]>;
  embeddingsByFace: Record<string, FaceEmbedding>;
}
