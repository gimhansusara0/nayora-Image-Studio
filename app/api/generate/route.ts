import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import {
  createTextToImageTask,
  createImageToImageTask,
  KieApiError,
  type AspectRatio,
  type Resolution,
} from "@/lib/kie/client";
import { buildCallbackUrl } from "@/lib/kie/callback";
import { getPublicRefUrl } from "@/lib/storage/server";
import { buildStructuredBatchPrompt } from "@/lib/recipes";
import type { GenerationMode } from "@/lib/supabase/types";

export const runtime = "nodejs";

interface GenerateBody {
  mode: GenerationMode;
  // For t2i / i2i: a single prompt string
  prompt?: string;
  // For batch: structured fields (replaces `prompt`)
  batch_instruction?: string;
  batch_outfit_details?: string;
  batch_environment?: string;

  aspect_ratio?: AspectRatio;
  resolution?: Resolution;

  ref_image_paths?: string[];
  batch_refs?: string[];
  batch_character?: string;
}

export async function POST(req: NextRequest) {
  let body: GenerateBody;
  try {
    body = (await req.json()) as GenerateBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const supabase = createAdminClient();

  try {
    if (body.mode === "t2i") {
      return await handleT2I(supabase, body);
    } else if (body.mode === "i2i") {
      return await handleI2I(supabase, body);
    } else if (body.mode === "batch_outfit") {
      return await handleBatch(supabase, body);
    } else {
      return NextResponse.json({ error: "Invalid mode" }, { status: 400 });
    }
  } catch (err) {
    if (err instanceof KieApiError) {
      return NextResponse.json(
        { error: err.toUserMessage(), code: err.code },
        { status: err.code === 402 ? 402 : 500 },
      );
    }
    console.error("[/api/generate] error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unknown error" },
      { status: 500 },
    );
  }
}

// ============================================================
// t2i
// ============================================================

async function handleT2I(
  supabase: ReturnType<typeof createAdminClient>,
  body: GenerateBody,
) {
  const prompt = body.prompt?.trim();
  if (!prompt) {
    return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
  }
  if (prompt.length > 20000) {
    return NextResponse.json({ error: "Prompt is too long" }, { status: 400 });
  }

  const { data: row, error: rowErr } = await supabase
    .from("generations")
    .insert({
      prompt,
      mode: "t2i",
      aspect_ratio: body.aspect_ratio ?? null,
      resolution: body.resolution ?? null,
      status: "pending",
    })
    .select("id")
    .single();

  if (rowErr || !row) {
    throw new Error(`Failed to create row: ${rowErr?.message}`);
  }

  const taskId = await createTextToImageTask({
    callBackUrl: buildCallbackUrl(row.id),
    input: {
      prompt,
      aspect_ratio: body.aspect_ratio,
      resolution: body.resolution,
    },
  });

  await supabase
    .from("generations")
    .update({ kie_task_id: taskId, status: "queued" })
    .eq("id", row.id);

  return NextResponse.json({ rowId: row.id, taskId });
}

// ============================================================
// i2i (single edit)
// ============================================================

async function handleI2I(
  supabase: ReturnType<typeof createAdminClient>,
  body: GenerateBody,
) {
  const prompt = body.prompt?.trim();
  if (!prompt) {
    return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
  }

  const refs = body.ref_image_paths ?? [];
  if (refs.length < 1 || refs.length > 16) {
    return NextResponse.json(
      { error: "Edit mode requires 1–16 reference images" },
      { status: 400 },
    );
  }

  const { data: row, error: rowErr } = await supabase
    .from("generations")
    .insert({
      prompt,
      mode: "i2i",
      aspect_ratio: body.aspect_ratio ?? null,
      resolution: body.resolution ?? null,
      ref_image_paths: refs,
      status: "pending",
    })
    .select("id")
    .single();

  if (rowErr || !row) {
    throw new Error(`Failed to create row: ${rowErr?.message}`);
  }

  const inputUrls = refs.map(getPublicRefUrl);

  const taskId = await createImageToImageTask({
    callBackUrl: buildCallbackUrl(row.id),
    input: {
      prompt,
      input_urls: inputUrls,
      aspect_ratio: body.aspect_ratio,
      resolution: body.resolution,
    },
  });

  await supabase
    .from("generations")
    .update({ kie_task_id: taskId, status: "queued" })
    .eq("id", row.id);

  return NextResponse.json({ rowId: row.id, taskId });
}

// ============================================================
// Batch (structured: instruction + outfit details + environment)
// ============================================================

async function handleBatch(
  supabase: ReturnType<typeof createAdminClient>,
  body: GenerateBody,
) {
  const instruction = body.batch_instruction?.trim();
  const outfitDetails = body.batch_outfit_details?.trim();
  const environment = body.batch_environment?.trim();
  const character = body.batch_character;
  const refs = body.batch_refs ?? [];

  if (!instruction || !outfitDetails || !environment) {
    return NextResponse.json(
      {
        error:
          "Batch requires three fields: instruction, outfit details, and environment.",
      },
      { status: 400 },
    );
  }
  if (!character) {
    return NextResponse.json(
      { error: "Batch requires a character image" },
      { status: 400 },
    );
  }
  if (refs.length < 1 || refs.length > 16) {
    return NextResponse.json(
      { error: "Batch requires 1–16 outfit images" },
      { status: 400 },
    );
  }

  // Encode the structured fields into the row's `prompt` column as JSON
  // so the callback handler can rebuild step N's prompt later.
  const structuredPrompt = JSON.stringify({
    type: "structured_batch",
    instruction,
    outfitDetails,
    environment,
  });

  // Pre-create all batch rows. Step 0 starts now, the rest are pending.
  const { data: batchRows, error: batchErr } = await supabase
    .from("generations")
    .insert(
      refs.map((refPath, index) => ({
        prompt: structuredPrompt,
        mode: "batch_outfit" as const,
        aspect_ratio: body.aspect_ratio ?? null,
        resolution: body.resolution ?? null,
        ref_image_paths: index === 0 ? [character, refPath] : [refPath],
        status: "pending" as const,
        batch_index: index,
      })),
    )
    .select("id, batch_index");

  if (batchErr || !batchRows || batchRows.length === 0) {
    throw new Error(`Failed to create batch rows: ${batchErr?.message}`);
  }

  const sortedRows = batchRows.sort(
    (a, b) => (a.batch_index ?? 0) - (b.batch_index ?? 0),
  );
  const batchId = crypto.randomUUID();
  await supabase
    .from("generations")
    .update({ batch_id: batchId })
    .in(
      "id",
      sortedRows.map((r) => r.id),
    );

  // Kick off step 0
  const firstRow = sortedRows[0];
  const inputUrls = [getPublicRefUrl(character), getPublicRefUrl(refs[0])];

  const firstStepPrompt = buildStructuredBatchPrompt({
    instruction,
    outfitDetails,
    environment,
    isFirst: true,
  });

  const taskId = await createImageToImageTask({
    callBackUrl: buildCallbackUrl(firstRow.id),
    input: {
      prompt: firstStepPrompt,
      input_urls: inputUrls,
      aspect_ratio: body.aspect_ratio,
      resolution: body.resolution,
    },
  });

  await supabase
    .from("generations")
    .update({ kie_task_id: taskId, status: "queued" })
    .eq("id", firstRow.id);

  return NextResponse.json({
    rowId: firstRow.id,
    batchId,
    totalSteps: refs.length,
  });
}
