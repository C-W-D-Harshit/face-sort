"use client";

import { useCallback, useRef, useState } from "react";
import {
  IconUpload,
  IconFolder,
  IconPhoto,
} from "@tabler/icons-react";
import { Button } from "@/components/ui/button";

const ACCEPTED_TYPES = new Set(["image/jpeg", "image/png"]);
const MAX_PHOTOS = 1000;

interface UploadZoneProps {
  onFilesSelected: (files: File[]) => void;
  disabled?: boolean;
}

export function UploadZone({ onFilesSelected, disabled }: UploadZoneProps) {
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const processFiles = useCallback(
    (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      const valid = files.filter((f) => ACCEPTED_TYPES.has(f.type));
      const rejected = files.length - valid.length;

      if (valid.length > MAX_PHOTOS) {
        alert(`Maximum ${MAX_PHOTOS} photos allowed. ${valid.length} selected.`);
        return;
      }

      if (rejected > 0) {
        console.warn(
          `${rejected} file(s) rejected (only JPG/PNG supported)`,
        );
      }

      if (valid.length > 0) {
        onFilesSelected(valid);
      }
    },
    [onFilesSelected],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      if (disabled) return;

      const items = e.dataTransfer.items;
      const files: File[] = [];

      if (items) {
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          if (item.kind === "file") {
            const file = item.getAsFile();
            if (file) files.push(file);
          }
        }
      }

      processFiles(files);
    },
    [processFiles, disabled],
  );

  return (
    <div className="mx-auto w-full max-w-2xl">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={`flex flex-col items-center gap-6 rounded-2xl border-2 border-dashed p-12 transition-colors ${
          dragOver
            ? "border-primary bg-primary/5"
            : "border-border hover:border-muted-foreground/40"
        } ${disabled ? "pointer-events-none opacity-50" : "cursor-pointer"}`}
        onClick={() => !disabled && fileInputRef.current?.click()}
      >
        <div className="rounded-xl bg-muted p-4">
          <IconUpload size={32} className="text-muted-foreground" />
        </div>

        <div className="text-center">
          <p className="text-lg font-medium">Drop photos here</p>
          <p className="mt-1 text-sm text-muted-foreground">
            or click to select files. JPG and PNG only, up to {MAX_PHOTOS}{" "}
            photos.
          </p>
        </div>

        <div className="flex gap-3" onClick={(e) => e.stopPropagation()}>
          <Button
            variant="outline"
            size="lg"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled}
          >
            <IconPhoto size={18} data-icon="inline-start" />
            Select Files
          </Button>
          <Button
            variant="outline"
            size="lg"
            onClick={() => folderInputRef.current?.click()}
            disabled={disabled}
          >
            <IconFolder size={18} data-icon="inline-start" />
            Select Folder
          </Button>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png"
        className="hidden"
        onChange={(e) => e.target.files && processFiles(e.target.files)}
      />
      <input
        ref={folderInputRef}
        type="file"
        // @ts-expect-error webkitdirectory is non-standard
        webkitdirectory=""
        className="hidden"
        onChange={(e) => e.target.files && processFiles(e.target.files)}
      />
    </div>
  );
}
