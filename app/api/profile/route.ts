import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET() {
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("profile")
    .select("name, avatar_path")
    .eq("id", 1)
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Stats from the view
  const { data: stats } = await supabase
    .from("profile_stats")
    .select("month_count, all_time_count")
    .single();

  return NextResponse.json({
    profile: data,
    stats: stats ?? { month_count: 0, all_time_count: 0 },
  });
}

export async function POST(req: NextRequest) {
  let body: { name?: string; avatar_path?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const update: Record<string, string> = {};
  if (typeof body.name === "string" && body.name.trim().length > 0) {
    update.name = body.name.trim().slice(0, 60);
  }
  if (typeof body.avatar_path === "string") {
    update.avatar_path = body.avatar_path;
  }
  if (Object.keys(update).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }

  const supabase = createAdminClient();
  const { error } = await supabase.from("profile").update(update).eq("id", 1);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
