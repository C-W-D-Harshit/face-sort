"use client";

import type { ProcessingProgress } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { IconPlayerStop } from "@tabler/icons-react";

interface ProcessingStatusProps {
  progress: ProcessingProgress;
  onCancel: () => void;
}

function formatElapsed(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return m > 0 ? `${m}m ${sec}s` : `${sec}s`;
}

const PHASE_LABELS: Record<string, string> = {
  deduplicating: "Removing duplicates",
  preprocessing: "Preparing images",
  detecting: "Detecting faces",
  embedding: "Generating embeddings",
  clustering: "Clustering faces",
  complete: "Complete",
};

export function ProcessingStatus({
  progress,
  onCancel,
}: ProcessingStatusProps) {
  const pct =
    progress.totalCount > 0
      ? Math.round((progress.processedCount / progress.totalCount) * 100)
      : 0;

  return (
    <div className="mx-auto w-full max-w-lg space-y-6">
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium">
            {PHASE_LABELS[progress.phase] ?? progress.phase}
          </span>
          <span className="font-mono text-muted-foreground">
            {formatElapsed(progress.elapsedMs)}
          </span>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="flex justify-between text-xs text-muted-foreground">
          <span>
            {progress.processedCount} / {progress.totalCount} images
          </span>
          <span>{progress.facesDetected} faces found</span>
        </div>
      </div>

      {progress.currentImageName && (
        <p className="truncate text-center text-xs text-muted-foreground">
          {progress.currentImageName}
        </p>
      )}

      {progress.warnings.length > 0 && (
        <div className="max-h-24 overflow-y-auto rounded-lg bg-destructive/5 p-3 text-xs text-destructive">
          {progress.warnings.map((w, i) => (
            <p key={i}>{w}</p>
          ))}
        </div>
      )}

      <div className="flex justify-center">
        <Button variant="outline" onClick={onCancel}>
          <IconPlayerStop size={16} data-icon="inline-start" />
          Cancel
        </Button>
      </div>
    </div>
  );
}
