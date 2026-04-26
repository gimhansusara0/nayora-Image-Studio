import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  let body: { rowId?: string; batchId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const supabase = createAdminClient();

  if (body.batchId) {
    // Cancel everything in this batch that hasn't completed
    const { error } = await supabase
      .from("generations")
      .update({ status: "cancelled", fail_reason: "Cancelled by user" })
      .eq("batch_id", body.batchId)
      .in("status", ["pending", "queued", "generating"]);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (body.rowId) {
    const { error } = await supabase
      .from("generations")
      .update({ status: "cancelled", fail_reason: "Cancelled by user" })
      .eq("id", body.rowId)
      .in("status", ["pending", "queued", "generating"]);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "rowId or batchId required" }, { status: 400 });
}
