"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Search, Loader2 } from "lucide-react";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { getPublicGenerationUrl } from "@/lib/storage/client";
import { createClient } from "@/lib/supabase/client";
import type { GenerationRow } from "@/lib/supabase/types";

interface SearchResult {
  id: string;
  prompt: string;
  image_path: string | null;
  created_at: string;
  mode: string;
  is_favorite: boolean;
}

export function HomeSheets() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sheet = searchParams.get("sheet");

  const close = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("sheet");
    const qs = params.toString();
    router.replace(qs ? `/?${qs}` : "/");
  }, [router, searchParams]);

  return (
    <>
      <SearchSheet open={sheet === "search"} onClose={close} />
      <FavoritesSheet open={sheet === "favorites"} onClose={close} />
    </>
  );
}

// ----- Search -----

function SearchSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!open) {
      setQuery("");
      setResults([]);
      return;
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (query.trim().length === 0) {
      setResults([]);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`);
        const data = await res.json();
        setResults(data.results ?? []);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, open]);

  return (
    <BottomSheet open={open} onClose={onClose} title="Search prompts" heightFraction={0.85}>
      <div className="px-5 pb-5 space-y-4">
        <label className="relative block">
          <Search
            className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-white/40"
            strokeWidth={2}
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            placeholder="What were you looking for?"
            className="w-full rounded-full bg-ink-600/70 py-3 pl-11 pr-4 text-sm text-white placeholder:text-white/40 hairline focus:outline-none focus:ring-2 focus:ring-iris-400"
          />
        </label>

        {loading && (
          <div className="flex justify-center py-4">
            <Loader2 className="h-5 w-5 animate-spin text-iris-400" />
          </div>
        )}

        {!loading && query.trim().length > 0 && results.length === 0 && (
          <p className="text-center text-sm text-white/40 py-8">No matches.</p>
        )}

        <div className="space-y-2">
          {results.map((r) => (
            <Link
              key={r.id}
              href={`/view/${r.id}`}
              onClick={onClose}
              className="flex items-center gap-3 rounded-card bg-ink-600/50 p-3 hairline active:scale-[0.98] transition-transform"
            >
              {r.image_path ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={getPublicGenerationUrl(r.image_path)}
                  alt=""
                  className="h-14 w-14 shrink-0 rounded-xl object-cover"
                />
              ) : (
                <div className="h-14 w-14 shrink-0 rounded-xl bg-ink-700" />
              )}
              <p className="line-clamp-2 flex-1 text-xs text-white/70">{r.prompt}</p>
            </Link>
          ))}
        </div>
      </div>
    </BottomSheet>
  );
}

// ----- Favorites -----

function FavoritesSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [favs, setFavs] = useState<GenerationRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    const supabase = createClient();
    supabase
      .from("generations")
      .select("*")
      .eq("is_favorite", true)
      .eq("status", "complete")
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data }) => {
        setFavs((data as GenerationRow[]) ?? []);
        setLoading(false);
      });
  }, [open]);

  return (
    <BottomSheet open={open} onClose={onClose} title="Favorites" heightFraction={0.85}>
      <div className="px-5 pb-5">
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-iris-400" />
          </div>
        ) : favs.length === 0 ? (
          <p className="text-center text-sm text-white/40 py-12">
            No favorites yet. Tap the heart on any image to save it.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {favs.map((f) => (
              <Link
                key={f.id}
                href={`/view/${f.id}`}
                onClick={onClose}
                className="aspect-square overflow-hidden rounded-xl hairline active:scale-[0.98] transition-transform"
              >
                {f.image_path && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={getPublicGenerationUrl(f.image_path)}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                )}
              </Link>
            ))}
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
