"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  IconArrowLeft,
  IconCheck,
  IconDownload,
  IconX,
  IconSelectAll,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";
import type { PersonGroup, UploadedPhoto } from "@/lib/types";
import { getPhotoUrl } from "@/lib/thumbnails";
import { createZip } from "@/lib/pipeline/export";

interface GalleryViewProps {
  group: PersonGroup;
  photos: Map<string, UploadedPhoto>;
  onClose: () => void;
}

export function GalleryView({ group, photos, onClose }: GalleryViewProps) {
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(group.photoIds),
  );
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const photoList = useMemo(
    () =>
      group.photoIds
        .map((id) => photos.get(id))
        .filter((p): p is UploadedPhoto => !!p),
    [group, photos],
  );

  const toggleSelect = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const selectAll = () => setSelected(new Set(group.photoIds));
  const clearSelection = () => setSelected(new Set());

  const handleDownload = async () => {
    const selectedPhotos = photoList.filter((p) => selected.has(p.id));
    if (selectedPhotos.length === 0) return;
    setDownloading(true);
    const label = group.label.toLowerCase().replace(/\s+/g, "_");
    const zipName =
      selected.size === group.photoIds.length
        ? `${label}_photos.zip`
        : `${label}_selected_photos.zip`;
    try {
      await createZip(selectedPhotos, zipName);
    } finally {
      setDownloading(false);
    }
  };

  // Close lightbox on Escape
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (lightbox) setLightbox(null);
        else onClose();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [lightbox, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={onClose}>
            <IconArrowLeft size={20} />
          </Button>
          <h2 className="text-lg font-medium">{group.label}</h2>
          <span className="text-sm text-muted-foreground">
            {group.photoIds.length} photos
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={selectAll}>
            <IconSelectAll size={16} data-icon="inline-start" />
            Select All
          </Button>
          <Button variant="ghost" size="sm" onClick={clearSelection}>
            <IconX size={16} data-icon="inline-start" />
            Clear
          </Button>
          <Button
            size="sm"
            onClick={handleDownload}
            disabled={selected.size === 0 || downloading}
          >
            <IconDownload size={16} data-icon="inline-start" />
            Download {selected.size > 0 ? `(${selected.size})` : ""}
          </Button>
        </div>
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {photoList.map((photo) => (
            <PhotoTile
              key={photo.id}
              photo={photo}
              isSelected={selected.has(photo.id)}
              onToggle={() => toggleSelect(photo.id)}
              onView={() => setLightbox(photo.id)}
            />
          ))}
        </div>
      </div>

      {/* Lightbox */}
      {lightbox && (
        <Lightbox
          photo={photos.get(lightbox)!}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  );
}

function PhotoTile({
  photo,
  isSelected,
  onToggle,
  onView,
}: {
  photo: UploadedPhoto;
  isSelected: boolean;
  onToggle: () => void;
  onView: () => void;
}) {
  const url = useMemo(() => getPhotoUrl(photo.file), [photo.file]);

  return (
    <div className="group relative aspect-square overflow-hidden rounded-lg bg-muted">
      {url && (
        <img
          src={url}
          alt={photo.name}
          className="size-full cursor-pointer object-cover"
          onClick={onView}
          loading="lazy"
        />
      )}
      <button
        onClick={onToggle}
        className={`absolute top-2 right-2 flex size-6 items-center justify-center rounded-full border-2 transition-all ${
          isSelected
            ? "border-primary bg-primary text-primary-foreground"
            : "border-white/80 bg-black/30 opacity-0 group-hover:opacity-100"
        }`}
      >
        {isSelected && <IconCheck size={14} />}
      </button>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/50 to-transparent p-2 opacity-0 transition-opacity group-hover:opacity-100">
        <p className="truncate text-xs text-white">{photo.name}</p>
      </div>
    </div>
  );
}

function Lightbox({
  photo,
  onClose,
}: {
  photo: UploadedPhoto;
  onClose: () => void;
}) {
  const url = useMemo(() => getPhotoUrl(photo.file), [photo.file]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90"
      onClick={onClose}
    >
      <Button
        variant="ghost"
        size="icon"
        className="absolute top-4 right-4 text-white hover:bg-white/10"
        onClick={onClose}
      >
        <IconX size={24} />
      </Button>
      {url && (
        <img
          src={url}
          alt={photo.name}
          className="max-h-[90vh] max-w-[90vw] object-contain"
          onClick={(e) => e.stopPropagation()}
        />
      )}
      <p className="absolute bottom-4 text-sm text-white/70">{photo.name}</p>
    </div>
  );
}
