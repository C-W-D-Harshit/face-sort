import type { UploadedPhoto } from "@/lib/types";

export function deduplicatePhotos(photos: UploadedPhoto[]): UploadedPhoto[] {
  const keyMap = new Map<string, UploadedPhoto>();
  const result: UploadedPhoto[] = [];

  for (const photo of photos) {
    const existing = keyMap.get(photo.dedupeKey);
    if (existing) {
      result.push({ ...photo, isDuplicate: true, canonicalId: existing.id });
    } else {
      keyMap.set(photo.dedupeKey, photo);
      result.push(photo);
    }
  }

  return result;
}

export function buildDedupeKey(file: File): string {
  return `${file.name}|${file.size}|${file.lastModified}`;
}
