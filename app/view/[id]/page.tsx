"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Heart, Download, Loader2, AlertCircle } from "lucide-react";
import { PageTransition } from "@/components/PageTransition";
import { createClient } from "@/lib/supabase/client";
import { getPublicGenerationUrl } from "@/lib/storage/client";
import { downloadStripped } from "@/lib/image/utils";
import { cn } from "@/lib/utils";
import type { GenerationRow } from "@/lib/supabase/types";

interface ViewPageProps {
  params: Promise<{ id: string }>;
}

export default function ViewPage({ params }: ViewPageProps) {
  const { id } = use(params);
  const [row, setRow] = useState<GenerationRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [favLoading, setFavLoading] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    supabase
      .from("generations")
      .select("*")
      .eq("id", id)
      .single()
      .then(({ data }) => {
        setRow(data as GenerationRow | null);
        setLoading(false);
      });
  }, [id]);

  const toggleFavorite = async () => {
    if (!row) return;
    setFavLoading(true);
    const newVal = !row.is_favorite;
    setRow({ ...row, is_favorite: newVal });
    try {
      await fetch("/api/favorite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rowId: row.id, favorite: newVal }),
      });
    } catch {
      setRow({ ...row, is_favorite: !newVal });
    } finally {
      setFavLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!row?.image_path) return;
    const url = getPublicGenerationUrl(row.image_path);
    await downloadStripped(url, `studio-${row.id.slice(0, 8)}.jpg`);
  };

  return (
    <PageTransition>
      <main className="flex flex-1 flex-col pt-safe pb-safe">
        <header className="flex items-center justify-between px-5 pt-4">
          <Link
            href="/history"
            aria-label="Back"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-ink-700/70 hairline active:scale-95 transition-transform"
          >
            <ArrowLeft className="h-4 w-4 text-white/70" strokeWidth={2} />
          </Link>

          {row && row.image_path && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={toggleFavorite}
                disabled={favLoading}
                aria-label="Favorite"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-ink-700/70 hairline active:scale-95 transition-transform"
              >
                <Heart
                  className={cn("h-4 w-4", row.is_favorite ? "text-rose-400" : "text-white/70")}
                  fill={row.is_favorite ? "currentColor" : "none"}
                  strokeWidth={2}
                />
              </button>
              <button
                type="button"
                onClick={handleDownload}
                aria-label="Download"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-ink-700/70 hairline active:scale-95 transition-transform"
              >
                <Download className="h-4 w-4 text-white/70" strokeWidth={2} />
              </button>
            </div>
          )}
        </header>

        {loading ? (
          <div className="flex flex-1 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-iris-400" />
          </div>
        ) : !row ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <AlertCircle className="h-10 w-10 text-rose-400/50" strokeWidth={1.5} />
            <p className="mt-3 text-sm text-white/50">Image not found.</p>
          </div>
        ) : (
          <div className="flex flex-1 flex-col px-5 pt-4">
            {row.image_path && (
              <div className="overflow-hidden rounded-card hairline-strong">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={getPublicGenerationUrl(row.image_path)}
                  alt=""
                  className="h-auto w-full"
                />
              </div>
            )}

            <div className="mt-5 rounded-card bg-ink-700/50 p-4 hairline">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/40 mb-2">
                Prompt
              </p>
              <p className="text-sm leading-relaxed text-white/80">{row.prompt}</p>

              <div className="mt-4 flex flex-wrap gap-2 text-xs text-white/50">
                {row.aspect_ratio && (
                  <span className="rounded-full bg-ink-600 px-2.5 py-1">{row.aspect_ratio}</span>
                )}
                {row.resolution && (
                  <span className="rounded-full bg-ink-600 px-2.5 py-1">{row.resolution}</span>
                )}
                <span className="rounded-full bg-ink-600 px-2.5 py-1">
                  {new Date(row.created_at).toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>
        )}
      </main>
    </PageTransition>
  );
}
