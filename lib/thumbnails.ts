import type { BoundingBox } from "@/lib/types";

const THUMB_SIZE = 160;
const faceCache = new Map<string, string>();
const photoCache = new WeakMap<File, string>();

export async function getFaceThumbnailUrl(
  file: File,
  box: BoundingBox,
  faceId: string,
): Promise<string> {
  const cached = faceCache.get(faceId);
  if (cached) return cached;

  const bitmap = await createImageBitmap(file);
  const sx = box.x * bitmap.width;
  const sy = box.y * bitmap.height;
  const sw = box.width * bitmap.width;
  const sh = box.height * bitmap.height;

  // Square crop centered on face
  const size = Math.max(sw, sh) * 1.3;
  const cx = sx + sw / 2;
  const cy = sy + sh / 2;
  const cropX = Math.max(0, cx - size / 2);
  const cropY = Math.max(0, cy - size / 2);
  const cropW = Math.min(bitmap.width - cropX, size);
  const cropH = Math.min(bitmap.height - cropY, size);

  const canvas = new OffscreenCanvas(THUMB_SIZE, THUMB_SIZE);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bitmap, cropX, cropY, cropW, cropH, 0, 0, THUMB_SIZE, THUMB_SIZE);
  bitmap.close();

  const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.8 });
  const url = URL.createObjectURL(blob);
  faceCache.set(faceId, url);
  return url;
}

export function getPhotoUrl(file: File): string {
  const cached = photoCache.get(file);
  if (cached) return cached;

  const url = URL.createObjectURL(file);
  photoCache.set(file, url);
  return url;
}

export function clearThumbnailCache(): void {
  for (const url of faceCache.values()) URL.revokeObjectURL(url);
  faceCache.clear();
}
