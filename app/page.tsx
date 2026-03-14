"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type {
  UploadedPhoto,
  ProcessingProgress,
  PipelineResult,
} from "@/lib/types";
import { buildDedupeKey, deduplicatePhotos } from "@/lib/pipeline/deduplicate";
import { runPipeline, disposePipeline, preloadModels } from "@/lib/pipeline/run";
import { clearThumbnailCache } from "@/lib/thumbnails";
import { UploadZone } from "@/components/upload-zone";
import { ProcessingStatus } from "@/components/processing-status";
import { ResultsView } from "@/components/results-view";

type AppState = "upload" | "processing" | "results";

let idCounter = 0;
function nextId(): string {
  return `photo_${++idCounter}`;
}

export default function Page() {
  const [appState, setAppState] = useState<AppState>("upload");
  const [photos, setPhotos] = useState<UploadedPhoto[]>([]);
  const [progress, setProgress] = useState<ProcessingProgress | null>(null);
  const [result, setResult] = useState<PipelineResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [modelsReady, setModelsReady] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // Preload models in background as soon as page mounts
  useEffect(() => {
    preloadModels().then(() => setModelsReady(true));
  }, []);

  const startProcessing = useCallback(async (photoList: UploadedPhoto[]) => {
    setAppState("processing");
    setResult(null);
    setError(null);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const pipelineResult = await runPipeline(
        photoList,
        (p) => setProgress(p),
        controller.signal,
      );
      setResult(pipelineResult);
      setAppState("results");
    } catch (e) {
      if (controller.signal.aborted) {
        setAppState("upload");
      } else {
        setError(e instanceof Error ? e.message : String(e));
        setAppState("upload");
      }
    }
  }, []);

  const handleFilesSelected = useCallback(
    (files: File[]) => {
      const uploaded: UploadedPhoto[] = files.map((file) => ({
        id: nextId(),
        file,
        name: file.name,
        size: file.size,
        lastModified: file.lastModified,
        dedupeKey: buildDedupeKey(file),
        isDuplicate: false,
      }));

      const deduped = deduplicatePhotos(uploaded);
      const canonical = deduped.filter((p) => !p.isDuplicate);
      const dupeCount = deduped.length - canonical.length;

      setPhotos(deduped);
      setError(null);

      if (
        dupeCount > 0 &&
        !confirm(
          `Found ${dupeCount} duplicate(s) among ${deduped.length} files. ${canonical.length} unique photos will be processed. Continue?`,
        )
      ) {
        return;
      }

      startProcessing(deduped);
    },
    [startProcessing],
  );

  const handleCancel = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
  }, []);

  const handleReset = useCallback(() => {
    disposePipeline();
    clearThumbnailCache();
    setAppState("upload");
    setPhotos([]);
    setProgress(null);
    setResult(null);
    setError(null);
    idCounter = 0;
  }, []);

  return (
    <div className="flex min-h-svh flex-col">
      {/* Header */}
      <header className="border-b border-border px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <h1 className="text-lg font-semibold tracking-tight">Face Sort</h1>
          <p className="text-xs text-muted-foreground">
            100% client-side &middot; no uploads
          </p>
        </div>
      </header>

      {/* Main content */}
      <main className="flex flex-1 items-center justify-center px-6 py-12">
        {appState === "upload" && (
          <div className="w-full space-y-6">
            <UploadZone onFilesSelected={handleFilesSelected} />
            {!modelsReady && (
              <p className="text-center text-xs text-muted-foreground animate-pulse">
                Loading face recognition models in background...
              </p>
            )}
            {error && (
              <div className="mx-auto max-w-2xl rounded-lg bg-destructive/10 p-4 text-sm text-destructive">
                {error}
              </div>
            )}
          </div>
        )}

        {appState === "processing" && progress && (
          <ProcessingStatus progress={progress} onCancel={handleCancel} />
        )}

        {appState === "results" && result && (
          <ResultsView
            result={result}
            photos={photos}
            onReset={handleReset}
          />
        )}
      </main>
    </div>
  );
}
