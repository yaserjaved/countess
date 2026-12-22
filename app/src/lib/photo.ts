"use client";

import type { LocalPhoto, PhotoQuality } from "./local/drafts";

const MAX_EDGE = 3000;
const JPEG_QUALITY = 0.9;
const QUALITY_EDGE = 512;
const PREVIEW_EDGE = 1024;

// Tuned to flag only photos the counter will clearly struggle with; borderline photos pass.
const TOO_DARK = 38;
// Share of blown-out pixels. Mean brightness can't be used: an invoice is mostly white paper.
const TOO_CLIPPED = 0.45;
const TOO_BLURRY = 28;

/** Upright (EXIF applied), at most 3000 px on the long edge, JPEG 0.9, with a quality check.
 *  Documents skip the glare check: white paper is supposed to be bright. */
export async function preparePhoto(file: Blob, kind: "invoice" | "delivery" = "delivery"): Promise<LocalPhoto> {
  const image = await decode(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(image.width, image.height));
  const width = Math.round(image.width * scale);
  const height = Math.round(image.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This phone can't prepare photos (no canvas)");
  ctx.drawImage(image.source, 0, 0, width, height);
  image.release();

  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't save the photo"))), "image/jpeg", JPEG_QUALITY),
  );
  const quality = measure(canvas, kind);
  const preview = await shrink(canvas, PREVIEW_EDGE, 0.8);
  canvas.width = canvas.height = 0; // free the memory now; iOS keeps canvases around

  return {
    id: crypto.randomUUID(),
    data: await blob.arrayBuffer(),
    preview: await preview.arrayBuffer(),
    width,
    height,
    quality,
    createdAt: Date.now(),
  };
}

async function shrink(source: HTMLCanvasElement, edge: number, quality: number): Promise<Blob> {
  const scale = Math.min(1, edge / Math.max(source.width, source.height));
  const small = document.createElement("canvas");
  small.width = Math.round(source.width * scale);
  small.height = Math.round(source.height * scale);
  small.getContext("2d")!.drawImage(source, 0, 0, small.width, small.height);
  const blob = await new Promise<Blob>((resolve, reject) =>
    small.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't save the preview"))), "image/jpeg", quality),
  );
  small.width = small.height = 0;
  return blob;
}

/** Decode through an <img>: browsers apply the EXIF orientation when drawing it, so the canvas
 *  holds the photo the way it looked on screen. */
async function decode(file: Blob) {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  try {
    await img.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error("This file isn't a photo we can open");
  }
  return {
    source: img,
    width: img.naturalWidth,
    height: img.naturalHeight,
    release: () => URL.revokeObjectURL(url),
  };
}

function measure(source: HTMLCanvasElement, kind: "invoice" | "delivery"): PhotoQuality {
  const scale = Math.min(1, QUALITY_EDGE / Math.max(source.width, source.height));
  const w = Math.max(1, Math.round(source.width * scale));
  const h = Math.max(1, Math.round(source.height * scale));
  const small = document.createElement("canvas");
  small.width = w;
  small.height = h;
  const ctx = small.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(source, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  const gray = new Float32Array(w * h);
  let sum = 0;
  let clipped = 0;
  for (let i = 0, p = 0; p < gray.length; i += 4, p++) {
    const y = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    gray[p] = y;
    sum += y;
    if (y >= 250) clipped++;
  }
  const brightness = sum / gray.length;

  // Variance of the Laplacian: low when nothing in the photo has a crisp edge.
  let lapSum = 0;
  let lapSq = 0;
  let n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const lap = 4 * gray[p] - gray[p - 1] - gray[p + 1] - gray[p - w] - gray[p + w];
      lapSum += lap;
      lapSq += lap * lap;
      n++;
    }
  }
  const mean = n ? lapSum / n : 0;
  const sharpness = n ? lapSq / n - mean * mean : 0;
  small.width = small.height = 0;

  let reason: string | null = null;
  if (brightness < TOO_DARK) reason = "Too dark to count. Turn on a light or use the flash.";
  else if (kind === "delivery" && clipped / gray.length > TOO_CLIPPED) reason = "Too much glare. Step out of the light.";
  else if (sharpness < TOO_BLURRY) reason = "Blurry. Hold still and tap to focus.";

  return {
    brightness: Math.round(brightness),
    sharpness: Math.round(sharpness),
    ok: reason === null,
    reason,
  };
}
