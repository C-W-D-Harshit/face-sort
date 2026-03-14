Client-Side Face Sorter MVP Plan
Summary
Build a single-page Next.js 16 app-router application that runs the entire photo sorting pipeline in the browser: upload photos and folders, resize images, detect faces, generate embeddings, cluster faces by identity, present person groups, and download selected photos as ZIP files.
The repo is currently a clean Next starter, so the implementation should replace the starter page and add a dedicated client-side processing architecture rather than trying to preserve existing UI.

Key Changes
Create a client-rendered app shell on page.tsx with three states:
Upload and requirements
Processing with live progress and timing
Results with person grid and gallery panel
Keep the app browser-only by shipping models from public/models/ and loading them lazily from the same origin. Do not introduce API routes, server actions, or any persistence layer.
Replace the starter visual system in globals.css and layout.tsx with a single intentional visual direction suited to media triage: editorial, light-theme-first, high-contrast, with strong upload/status/result separation. Remove the template “Project ready” experience entirely.
Processing architecture
Add a browser processing pipeline module set, grouped by behavior rather than the exact folder structure from the spec if that produces cleaner boundaries:
image ingest: validate type, enforce max 1000 photos, accept drag/drop, <input multiple>, and folder upload via webkitdirectory
preprocess: decode with createImageBitmap where available, resize to max dimension 640, preserve aspect ratio, draw to canvas, produce ImageBitmap or ImageData for inference
detect: ONNX Runtime Web session for BlazeFace-equivalent detector, returning { imageId, faces: [{ boundingBox }] }
embed: crop each detected face with padding, resize to model input, normalize, run ArcFace ONNX, return { faceId, imageId, embedding, boundingBox }
cluster: cosine-distance DBSCAN over embeddings, plus deterministic person_N IDs
group: map clusters back to unique photo lists and derive representative thumbnail per person
export: create ZIPs with JSZip and original file names
Run the ML pipeline in a dedicated Web Worker to keep the UI responsive. The main thread owns file selection, view state, previews, and downloads; the worker owns preprocessing, inference, clustering, and progress events.
Reuse one detector session and one embedder session for the entire run. Process images sequentially inside the worker for the initial MVP to match the performance target with predictable memory use.
Add client-side exact-duplicate collapsing before inference using file fingerprinting. Default to name + size + lastModified as a fast first-pass key and SHA-256 of file bytes only for collisions. Keep one canonical file in results/downloads and surface duplicate counts in the UI.
UI behavior
Upload section:
Supports click-to-select files, select folder, and drag/drop
Validates formats jpg, jpeg, png
Shows count, duplicate count, and rejection reasons before processing
Processing section:
Shows current phase, processed image count, detected face count, elapsed time, and per-image failures
Allows cancel/reset, but not pause/resume in v1
Results section:
Person cards show representative face thumbnail, cluster label (Person 1, Person 2, ...), unique photo count, and duplicate badge if applicable
Clicking a card opens gallery view with grid preview, lightbox-style larger preview, per-photo selection toggles, and “Select all / Clear / Download selected”
Photos with multiple people appear in multiple person galleries
Images with no detected faces are shown in a separate “No faces found” bucket for transparency, but are excluded from person downloads
No manual merge/split tools in v1. The results UI is review-and-download only.
Public interfaces and state
Standardize app-level types in a shared types module:
UploadedPhoto
PreprocessedPhoto
DetectedFace
FaceEmbedding
FaceCluster
PersonGroup
ProcessingProgress
Worker message contract:
start-processing with validated uploaded photo metadata
progress with phase, counts, current image name, timings, and non-fatal warnings
completed with personGroups, unclusteredFaces, noFacePhotos, and aggregate metrics
failed with normalized error payload
ZIP naming:
Full group download: person_1_photos.zip
Selection-based download: person_1_selected_photos.zip
Preserve original filenames inside ZIP; if collisions occur, append (1), (2), etc.
Dependencies and runtime choices
Add:
onnxruntime-web
jszip
Keep DBSCAN implemented locally to avoid extra weight and to control cosine-distance behavior and cluster labeling.
Keep the app deployable to static hosting; do not rely on SSR for any data or model work.
Test Plan
Unit tests or focused module tests for:
resize logic preserving aspect ratio and max dimension
duplicate detection and canonical photo selection
cosine similarity and DBSCAN clustering behavior
cluster-to-photo grouping when one image belongs to multiple people
ZIP filename collision handling
Browser integration scenarios:
upload mixed valid and invalid files
upload a folder with nested photos
images with no faces
images with multiple faces
exact duplicate images
selection-based download from a gallery
full reset and re-run with a new batch
Acceptance targets:
no network upload of user photos
models load once per session
UI remains interactive during processing
100-photo run completes within target on a modern laptop assuming production build and reasonable model sizes
Assumptions
v1 uses bundled local model files in public/models/.
Folder upload is required in addition to multi-file upload.
Duplicate photos are collapsed into one canonical photo in results and downloads.
Gallery selection controls download output; default action still supports one-click “Select all”.
Manual cluster merge/split is out of scope for v1.
Web Worker + sequential inference is the default implementation strategy unless later profiling proves it misses the stated performance targets.
