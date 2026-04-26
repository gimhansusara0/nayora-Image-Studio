"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Clock, Loader2 } from "lucide-react";
import { BottomNav } from "@/components/BottomNav";
import { PageTransition } from "@/components/PageTransition";
import { createClient } from "@/lib/supabase/client";
import { getPublicGenerationUrl } from "@/lib/storage/client";
import type { GenerationRow } from "@/lib/supabase/types";

export default function HistoryPage() {
  const [rows, setRows] = useState<GenerationRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;

    const load = async () => {
      const { data } = await supabase
        .from("generations")
        .select("*")
        .eq("status", "complete")
        .order("created_at", { ascending: false })
        .limit(200);
      if (cancelled) return;
      setRows((data as GenerationRow[]) ?? []);
      setLoading(false);
    };

    load();

    // Realtime: refresh when any generation completes
    const channel = supabase
      .channel("history")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "generations" },
        () => {
          if (!cancelled) load();
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, []);

  return (
    <>
      <PageTransition>
        <main className="flex flex-1 flex-col pt-safe pb-nav">
          <header className="px-5 pt-6">
            <p className="text-sm font-medium text-white/50">All time</p>
            <h1 className="font-display text-4xl tracking-tight text-cream-50">
              History
            </h1>
            {!loading && rows.length > 0 && (
              <p className="mt-1 text-xs text-white/40">
                {rows.length} {rows.length === 1 ? "image" : "images"}
              </p>
            )}
          </header>

          {loading ? (
            <div className="flex flex-1 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-iris-400" />
            </div>
          ) : rows.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
              <Clock className="h-10 w-10 text-iris-400/50" strokeWidth={1.5} />
              <p className="mt-3 max-w-[14rem] text-sm text-white/50">
                Your creations will live here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 px-5 pt-6">
              {rows.map((r) => (
                <Link
                  key={r.id}
                  href={`/view/${r.id}`}
                  className="group relative aspect-square overflow-hidden rounded-xl hairline active:scale-[0.98] transition-transform"
                >
                  {r.image_path && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={getPublicGenerationUrl(r.image_path)}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  )}
                  {r.is_favorite && (
                    <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-rose-500/90 text-[10px]">
                      ♥
                    </span>
                  )}
                </Link>
              ))}
            </div>
          )}
        </main>
      </PageTransition>
      <BottomNav />
    </>
  );
}
