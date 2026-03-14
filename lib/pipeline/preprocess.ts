const MAX_DIMENSION = 640;

export async function preprocessImage(
  file: File,
): Promise<{ bitmap: ImageBitmap; scale: number }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(
    MAX_DIMENSION / bitmap.width,
    MAX_DIMENSION / bitmap.height,
    1,
  );

  if (scale >= 1) {
    return { bitmap, scale: 1 };
  }

  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const resized = await createImageBitmap(bitmap, {
    resizeWidth: w,
    resizeHeight: h,
    resizeQuality: "medium",
  });
  bitmap.close();
  return { bitmap: resized, scale };
}

export function bitmapToCanvas(
  bitmap: ImageBitmap,
  width: number,
  height: number,
): OffscreenCanvas {
  const canvas = new OffscreenCanvas(width, height);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bitmap, 0, 0, width, height);
  return canvas;
}

export function imageDataToNCHW(
  imageData: ImageData,
  mean: number = 127,
  std: number = 128,
): Float32Array {
  const { data, width, height } = imageData;
  const chw = new Float32Array(3 * height * width);
  const pixels = height * width;

  for (let i = 0; i < pixels; i++) {
    chw[i] = (data[i * 4] - mean) / std;
    chw[pixels + i] = (data[i * 4 + 1] - mean) / std;
    chw[2 * pixels + i] = (data[i * 4 + 2] - mean) / std;
  }

  return chw;
}
