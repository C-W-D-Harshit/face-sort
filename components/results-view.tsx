"use client";

import { useMemo, useState } from "react";
import {
  IconRefresh,
  IconClockHour3,
  IconUser,
  IconPhotoOff,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import type { PipelineResult, UploadedPhoto } from "@/lib/types";
import { PersonCard } from "@/components/person-card";
import { GalleryView } from "@/components/gallery-view";
import { getPhotoUrl } from "@/lib/thumbnails";

interface ResultsViewProps {
  result: PipelineResult;
  photos: UploadedPhoto[];
  onReset: () => void;
}

function formatTime(ms: number): string {
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(1)}s`;
  return `${Math.floor(s / 60)}m ${Math.round(s % 60)}s`;
}

export function ResultsView({
  result,
  photos,
  onReset,
}: ResultsViewProps) {
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);

  const photoMap = useMemo(() => {
    const map = new Map<string, UploadedPhoto>();
    for (const p of photos) map.set(p.id, p);
    return map;
  }, [photos]);

  const activeGroup = useMemo(
    () => result.personGroups.find((g) => g.label === selectedGroup) ?? null,
    [result, selectedGroup],
  );

  if (activeGroup) {
    return (
      <GalleryView
        group={activeGroup}
        photos={photoMap}
        onClose={() => setSelectedGroup(null)}
      />
    );
  }

  const noFacePhotos = result.noFacePhotoIds
    .map((id) => photoMap.get(id))
    .filter(Boolean);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8">
      {/* Stats bar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-6 text-sm">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <IconUser size={16} />
            {result.personGroups.length} people found
          </span>
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <IconClockHour3 size={16} />
            {formatTime(result.totalTimeMs)}
          </span>
          <span className="text-muted-foreground">
            {result.totalFacesDetected} faces detected
          </span>
        </div>
        <Button variant="outline" onClick={onReset}>
          <IconRefresh size={16} data-icon="inline-start" />
          New Batch
        </Button>
      </div>

      {/* Person grid */}
      {result.personGroups.length > 0 && (
        <div>
          <h2 className="mb-4 text-sm font-medium uppercase tracking-wider text-muted-foreground">
            People
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {result.personGroups.map((group) => (
              <PersonCard
                key={group.label}
                group={group}
                photos={photoMap}
                onClick={() => setSelectedGroup(group.label)}
              />
            ))}
          </div>
        </div>
      )}

      {/* No faces bucket */}
      {noFacePhotos.length > 0 && (
        <div>
          <h2 className="mb-4 flex items-center gap-2 text-sm font-medium uppercase tracking-wider text-muted-foreground">
            <IconPhotoOff size={16} />
            No faces found ({noFacePhotos.length})
          </h2>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
            {noFacePhotos.map(
              (photo) =>
                photo && (
                  <NoFaceThumb key={photo.id} photo={photo} />
                ),
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function NoFaceThumb({ photo }: { photo: UploadedPhoto }) {
  const url = useMemo(() => getPhotoUrl(photo.file), [photo.file]);

  return (
    <div className="aspect-square overflow-hidden rounded-lg bg-muted">
      {url && (
        <img
          src={url}
          alt={photo.name}
          className="size-full object-cover opacity-60"
          loading="lazy"
        />
      )}
    </div>
  );
}
