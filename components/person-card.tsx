"use client";

import { useEffect, useState } from "react";
import type { PersonGroup, UploadedPhoto } from "@/lib/types";
import { getFaceThumbnailUrl } from "@/lib/thumbnails";

interface PersonCardProps {
  group: PersonGroup;
  photos: Map<string, UploadedPhoto>;
  onClick: () => void;
}

export function PersonCard({ group, photos, onClick }: PersonCardProps) {
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);

  useEffect(() => {
    const photo = photos.get(group.representativePhotoId);
    if (!photo) return;
    let cancelled = false;
    getFaceThumbnailUrl(
      photo.file,
      group.representativeBox,
      group.representativeFaceId,
    ).then((url) => {
      if (!cancelled) setThumbUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [group, photos]);

  return (
    <button
      onClick={onClick}
      className="group flex flex-col items-center gap-3 rounded-xl border border-border bg-card p-4 transition-all hover:border-primary/40 hover:shadow-md"
    >
      <div className="relative size-24 overflow-hidden rounded-full bg-muted">
        {thumbUrl && (
          <img
            src={thumbUrl}
            alt={group.label}
            className="size-full object-cover"
          />
        )}
      </div>
      <div className="text-center">
        <p className="text-sm font-medium">{group.label}</p>
        <p className="text-xs text-muted-foreground">
          {group.photoIds.length} photo{group.photoIds.length !== 1 ? "s" : ""}
          {group.duplicateCount > 0 && (
            <span className="ml-1.5 rounded bg-muted px-1.5 py-0.5 text-[10px]">
              +{group.duplicateCount} dup{group.duplicateCount !== 1 ? "s" : ""}
            </span>
          )}
        </p>
      </div>
    </button>
  );
}
