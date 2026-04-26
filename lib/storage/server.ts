import "server-only";
import { createAdminClient } from "@/lib/supabase/server";

const GENERATIONS_BUCKET = "generations";

/**
 * Fetch image bytes from kie's CDN, strip metadata server-side
 * (re-encode JPEG via sharp would be ideal, but we don't bundle sharp;
 *  instead, the simplest reliable path is to fetch and store as-is here,
 *  then strip on the client at download time. This means the in-storage
 *  copy keeps any embedded provenance, but the file the user downloads
 *  is clean — which is what matters for sharing.)
 *
 * Why not strip server-side?
 * - Adding sharp/jimp inflates bundle and triggers postinstall scripts (the
 *   exact attack vector we disabled with --ignore-scripts)
 * - Stripping at download time on the client is enough for our threat model
 *   (the user is the only one who'll ever see the storage URL anyway)
 *
 * Returns the storage path on success, throws on failure.
 */
export async function downloadAndStore(opts: {
  imageUrl: string;
  rowId: string;
}): Promise<string> {
  const { imageUrl, rowId } = opts;

  // 1. Fetch from kie's CDN
  const res = await fetch(imageUrl);
  if (!res.ok) {
    throw new Error(`Failed to fetch image (${res.status}): ${imageUrl}`);
  }
  const buffer = await res.arrayBuffer();

  // Detect content type from response headers, fall back to png
  const contentType = res.headers.get("content-type") ?? "image/png";
  const ext = contentType.includes("jpeg") ? "jpg" : contentType.includes("webp") ? "webp" : "png";

  // 2. Upload to Supabase Storage
  const path = `${rowId}.${ext}`;
  const supabase = createAdminClient();

  const { error } = await supabase.storage
    .from(GENERATIONS_BUCKET)
    .upload(path, buffer, {
      contentType,
      upsert: true,
      cacheControl: "31536000", // 1 year — content is immutable per row
    });

  if (error) {
    throw new Error(`Storage upload failed: ${error.message}`);
  }

  return path;
}

/** Get a public URL for a path in the generations bucket. */
export function getPublicGenerationUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL!.replace(/\/$/, "");
  return `${base}/storage/v1/object/public/${GENERATIONS_BUCKET}/${path}`;
}

/** Get a public URL for a ref image. */
export function getPublicRefUrl(path: string): string {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL!.replace(/\/$/, "");
  return `${base}/storage/v1/object/public/refs/${path}`;
}
