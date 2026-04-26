"use client";

/**
 * Convert HEIC/HEIF (iPhone default) to JPEG.
 * Returns the original file untouched if it's not HEIC.
 *
 * heic2any touches `window` at module load, so it's dynamically imported
 * only on the client when actually needed (avoids SSR crash on Vercel).
 */
export async function ensureJpeg(file: File): Promise<File> {
  const isHeic =
    file.type === "image/heic" ||
    file.type === "image/heif" ||
    /\.heic$/i.test(file.name) ||
    /\.heif$/i.test(file.name);

  if (!isHeic) return file;

  const heic2any = (await import("heic2any")).default;

  const blob = (await heic2any({
    blob: file,
    toType: "image/jpeg",
    quality: 0.95,
  })) as Blob;

  const newName = file.name.replace(/\.(heic|heif)$/i, ".jpg");
  return new File([blob], newName, { type: "image/jpeg" });
}

/**
 * Re-encode an image through a canvas to strip ALL metadata
 * (EXIF, GPS, C2PA provenance, color profiles, etc).
 * The output is a clean JPEG with only pixels.
 */
export async function stripMetadataAsJpeg(blob: Blob, quality = 0.95): Promise<Blob> {
  const url = URL.createObjectURL(blob);
  try {
    const img = await loadImage(url);
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable");
    ctx.drawImage(img, 0, 0);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("toBlob failed"))),
        "image/jpeg",
        quality,
      );
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** Trigger a browser download for any URL. */
export async function downloadUrl(url: string, filename: string) {
  const res = await fetch(url);
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

/** Download a remote image with metadata stripped. */
export async function downloadStripped(url: string, filename: string) {
  const res = await fetch(url);
  const blob = await res.blob();
  const clean = await stripMetadataAsJpeg(blob);
  const objectUrl = URL.createObjectURL(clean);
  const a = document.createElement("a");
  a.href = objectUrl;
  a.download = filename.replace(/\.(png|webp|heic)$/i, ".jpg");
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
