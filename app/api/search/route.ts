import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim();
  if (!q) return NextResponse.json({ results: [] });

  const supabase = createAdminClient();

  // Use trigram similarity via ILIKE prefix + similarity ordering.
  // The pg_trgm GIN index on prompt makes ILIKE queries fast,
  // and we order by similarity for the "she can't remember exactly" case.
  const { data, error } = await supabase
    .from("generations")
    .select("id, prompt, image_path, created_at, mode, is_favorite")
    .eq("status", "complete")
    .ilike("prompt", `%${q}%`)
    .order("created_at", { ascending: false })
    .limit(40);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ results: data ?? [] });
}
