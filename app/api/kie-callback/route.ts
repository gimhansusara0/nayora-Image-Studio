import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { verifyCallbackSignature } from "@/lib/kie/callback";
import { buildCallbackUrl } from "@/lib/kie/callback";
import {
  createImageToImageTask,
  parseResultUrls,
  type AspectRatio,
  type Resolution,
} from "@/lib/kie/client";
import { downloadAndStore, getPublicGenerationUrl, getPublicRefUrl } from "@/lib/storage/server";
import { buildStructuredBatchPrompt } from "@/lib/recipes";
import type { GenerationMode } from "@/lib/supabase/types";

export const runtime = "nodejs";
export const maxDuration = 60; // We may download a multi-MB image

/**
 * kie's callback payload — based on what we know from their docs.
 * We're defensive here because the exact shape isn't fully documented;
 * we extract what we need and tolerate variations.
 */
interface KieCallbackPayload {
  code?: number;
  msg?: string;
  data?: {
    taskId?: string;
    state?: string;
    resultJson?: string;
    failCode?: string;
    failMsg?: string;
    info?: {
      resultUrls?: string[];
    };
    resultUrls?: string[];
  };
  // Some providers flatten the structure
  taskId?: string;
  state?: string;
  resultUrls?: string[];
  resultJson?: string;
}

export async function POST(req: NextRequest) {
  // 1. Extract & verify signature
  const url = new URL(req.url);
  const rowId = url.searchParams.get("row");
  const sig = url.searchParams.get("sig");

  if (!rowId || !sig) {
    return NextResponse.json({ error: "Missing row or sig" }, { status: 400 });
  }
  if (!verifyCallbackSignature(rowId, sig)) {
    console.warn("[/api/kie-callback] Invalid signature for row", rowId);
    return NextResponse.json({ error: "Invalid signature" }, { status: 403 });
  }

  // 2. Parse payload
  let payload: KieCallbackPayload;
  try {
    payload = (await req.json()) as KieCallbackPayload;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // 3. Pull out resultUrls and state (defensive — try several shapes)
  const state = payload.data?.state ?? payload.state;
  const resultUrls =
    payload.data?.info?.resultUrls ??
    payload.data?.resultUrls ??
    payload.resultUrls ??
    (payload.data?.resultJson ? parseResultUrls(payload.data.resultJson) : []) ??
    (payload.resultJson ? parseResultUrls(payload.resultJson) : []) ??
    [];

  const failMsg = payload.data?.failMsg ?? payload.msg;

  const supabase = createAdminClient();

  // 4. Look up the row — and check if we've already processed this callback.
  // kie can retry callbacks; we must be idempotent.
  const { data: row, error: rowErr } = await supabase
    .from("generations")
    .select("id, status, mode, batch_id, batch_index, prompt, aspect_ratio, resolution")
    .eq("id", rowId)
    .single();

  if (rowErr || !row) {
    console.error("[/api/kie-callback] Row not found:", rowId, rowErr);
    return NextResponse.json({ error: "Row not found" }, { status: 404 });
  }

  if (row.status === "complete" || row.status === "cancelled") {
    // Already done — just ack so kie stops retrying
    return NextResponse.json({ ok: true, alreadyProcessed: true });
  }

  // 5. Handle failure path
  const isFail = state === "fail" || (resultUrls.length === 0 && state !== "success");
  if (isFail) {
    await supabase
      .from("generations")
      .update({
        status: "failed",
        fail_reason: failMsg ?? "kie returned no result",
      })
      .eq("id", rowId);

    // If part of a batch, mark all subsequent pending rows as cancelled
    if (row.batch_id) {
      await supabase
        .from("generations")
        .update({ status: "cancelled", fail_reason: "Batch interrupted by failure" })
        .eq("batch_id", row.batch_id)
        .eq("status", "pending");
    }

    return NextResponse.json({ ok: true, failed: true });
  }

  // 6. Success path — download the image and store it
  const imageUrl = resultUrls[0];
  if (!imageUrl) {
    await supabase
      .from("generations")
      .update({ status: "failed", fail_reason: "Empty resultUrls" })
      .eq("id", rowId);
    return NextResponse.json({ ok: true, failed: true });
  }

  let storedPath: string;
  try {
    storedPath = await downloadAndStore({ imageUrl, rowId });
  } catch (err) {
    console.error("[/api/kie-callback] Download/store failed:", err);
    await supabase
      .from("generations")
      .update({
        status: "failed",
        fail_reason: err instanceof Error ? err.message : "Storage error",
      })
      .eq("id", rowId);
    return NextResponse.json({ ok: true, failed: true });
  }

  await supabase
    .from("generations")
    .update({ status: "complete", image_path: storedPath })
    .eq("id", rowId);

  // 7. If this is a batch step, kick off the next one
  if (row.batch_id && row.mode === "batch_outfit") {
    await advanceBatch({
      supabase,
      batchId: row.batch_id,
      currentIndex: row.batch_index ?? 0,
      currentImagePath: storedPath,
      basePrompt: row.prompt,
      mode: row.mode as GenerationMode,
      aspectRatio: row.aspect_ratio as AspectRatio | null,
      resolution: row.resolution as Resolution | null,
    });
  }

  return NextResponse.json({ ok: true });
}

/**
 * Advance the batch chain by kicking off the next pending row using
 * the just-completed image as input.
 */
async function advanceBatch(opts: {
  supabase: ReturnType<typeof createAdminClient>;
  batchId: string;
  currentIndex: number;
  currentImagePath: string;
  basePrompt: string;
  mode: GenerationMode;
  aspectRatio: AspectRatio | null;
  resolution: Resolution | null;
}) {
  const { supabase, batchId, currentIndex, currentImagePath, basePrompt, aspectRatio, resolution } = opts;

  // Find the next pending row
  const { data: nextRow } = await supabase
    .from("generations")
    .select("id, ref_image_paths")
    .eq("batch_id", batchId)
    .eq("batch_index", currentIndex + 1)
    .eq("status", "pending")
    .maybeSingle();

  if (!nextRow) return; // Batch complete

  const nextRef = nextRow.ref_image_paths?.[0];
  if (!nextRef) {
    await supabase
      .from("generations")
      .update({ status: "failed", fail_reason: "Missing batch ref" })
      .eq("id", nextRow.id);
    return;
  }

  // Parse the structured prompt (stored as JSON in the prompt column)
  let structured: { instruction: string; outfitDetails: string; environment: string } | null = null;
  try {
    const parsed = JSON.parse(basePrompt);
    if (parsed?.type === "structured_batch") {
      structured = {
        instruction: parsed.instruction,
        outfitDetails: parsed.outfitDetails,
        environment: parsed.environment,
      };
    }
  } catch {
    // Old/freeform batch — fall back to using basePrompt as-is
  }

  // Build subsequent-step prompt: drop environment, keep instruction + details + continuity
  const stepPrompt = structured
    ? buildStructuredBatchPrompt({
        instruction: structured.instruction,
        outfitDetails: structured.outfitDetails,
        environment: structured.environment,
        isFirst: false,
      })
    : basePrompt;

  const prevUrl = getPublicGenerationUrl(currentImagePath);
  const nextRefUrl = getPublicRefUrl(nextRef);

  try {
    const taskId = await createImageToImageTask({
      callBackUrl: buildCallbackUrl(nextRow.id),
      input: {
        prompt: stepPrompt,
        input_urls: [prevUrl, nextRefUrl],
        aspect_ratio: aspectRatio ?? undefined,
        resolution: resolution ?? undefined,
      },
    });

    await supabase
      .from("generations")
      .update({
        kie_task_id: taskId,
        status: "queued",
        ref_image_paths: [`generations/${currentImagePath}`, nextRef],
      })
      .eq("id", nextRow.id);
  } catch (err) {
    console.error("[advanceBatch] Failed to start next step:", err);
    await supabase
      .from("generations")
      .update({
        status: "failed",
        fail_reason: err instanceof Error ? err.message : "Batch advance failed",
      })
      .eq("id", nextRow.id);
  }
}
