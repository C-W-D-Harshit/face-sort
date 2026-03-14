import type { FaceCluster, FaceEmbedding } from "@/lib/types";

const EPSILON = 0.7;
const MIN_POINTS = 1;

export function clusterFaces(embeddings: FaceEmbedding[]): FaceCluster[] {
  if (embeddings.length === 0) return [];

  const distances = computeDistanceMatrix(embeddings);
  const labels = dbscan(distances, embeddings.length, EPSILON, MIN_POINTS);
  const clusterMap = new Map<number, string[]>();

  for (let i = 0; i < labels.length; i++) {
    const label = labels[i];
    if (label < 0) continue;

    if (!clusterMap.has(label)) clusterMap.set(label, []);
    clusterMap.get(label)!.push(embeddings[i].faceId);
  }

  const clusters: FaceCluster[] = [];
  let personIdx = 1;
  for (const [, faceIds] of clusterMap) {
    clusters.push({
      clusterId: personIdx,
      label: `Person ${personIdx}`,
      faceIds,
    });
    personIdx++;
  }

  return clusters;
}

function computeDistanceMatrix(embeddings: FaceEmbedding[]): Float32Array {
  const n = embeddings.length;
  const matrix = new Float32Array(n * n);

  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const dist = cosineDistance(
        embeddings[i].embedding,
        embeddings[j].embedding,
      );
      matrix[i * n + j] = dist;
      matrix[j * n + i] = dist;
    }
  }

  return matrix;
}

function cosineDistance(a: Float32Array, b: Float32Array): number {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return 1 - dot;
}

function dbscan(
  distances: Float32Array,
  n: number,
  epsilon: number,
  minPoints: number,
): Int32Array {
  const labels = new Int32Array(n);
  labels.fill(-2);

  let clusterId = 0;

  for (let i = 0; i < n; i++) {
    if (labels[i] !== -2) continue;

    const neighbors = regionQuery(distances, n, i, epsilon);
    if (neighbors.length < minPoints) {
      labels[i] = -1;
      continue;
    }

    expandCluster(distances, n, labels, i, neighbors, clusterId, epsilon, minPoints);
    clusterId++;
  }

  for (let i = 0; i < n; i++) {
    if (labels[i] === -1) {
      labels[i] = clusterId++;
    }
  }

  return labels;
}

function expandCluster(
  distances: Float32Array,
  n: number,
  labels: Int32Array,
  pointIdx: number,
  initialNeighbors: number[],
  clusterId: number,
  epsilon: number,
  minPoints: number,
): void {
  labels[pointIdx] = clusterId;

  const queue = [...initialNeighbors];
  const queued = new Set(queue);

  for (let i = 0; i < queue.length; i++) {
    const neighborIdx = queue[i];

    if (labels[neighborIdx] === -1) {
      labels[neighborIdx] = clusterId;
    }

    if (labels[neighborIdx] !== -2) continue;

    labels[neighborIdx] = clusterId;
    const neighborNeighbors = regionQuery(distances, n, neighborIdx, epsilon);

    if (neighborNeighbors.length < minPoints) continue;

    for (const candidate of neighborNeighbors) {
      if (!queued.has(candidate)) {
        queue.push(candidate);
        queued.add(candidate);
      }
    }
  }
}

function regionQuery(
  distances: Float32Array,
  n: number,
  pointIdx: number,
  epsilon: number,
): number[] {
  const neighbors: number[] = [];

  for (let j = 0; j < n; j++) {
    if (j === pointIdx) continue;
    if (distances[pointIdx * n + j] <= epsilon) neighbors.push(j);
  }

  return neighbors;
}
