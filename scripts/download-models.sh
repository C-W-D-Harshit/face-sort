#!/usr/bin/env bash
set -euo pipefail

MODELS_DIR="$(cd "$(dirname "$0")/../public/models" && pwd)"
mkdir -p "$MODELS_DIR"

echo "Downloading face detection model (UltraFace RFB-320, ~1.2MB)..."
curl -L --fail -o "$MODELS_DIR/face_detection.onnx" \
  "https://github.com/Linzaer/Ultra-Light-Fast-Generic-Face-Detector-1MB/raw/master/models/onnx/version-RFB-320.onnx"
echo "  Done."

echo "Downloading face embedding model (InsightFace ResNet50 w600k, ~166MB)..."
curl -L --fail -o "$MODELS_DIR/face_embedding.onnx" \
  "https://huggingface.co/Aitrepreneur/insightface/resolve/main/models/buffalo_l/w600k_r50.onnx"
echo "  Done."

echo ""
echo "Models downloaded to $MODELS_DIR"
ls -lh "$MODELS_DIR"/*.onnx
