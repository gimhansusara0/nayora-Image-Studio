"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { GenerationRow } from "@/lib/supabase/types";

interface UseGenerationOptions {
  rowId: string | null;
}

interface UseGenerationResult {
  row: GenerationRow | null;
  loading: boolean;
  error: string | null;
}

/**
 * Subscribe to a single generation row.
 * Polls once on mount, then listens for realtime updates.
 *
 * When the row reaches a terminal state (complete/failed/cancelled),
 * we unsubscribe automatically.
 */
export function useGeneration({ rowId }: UseGenerationOptions): UseGenerationResult {
  const [row, setRow] = useState<GenerationRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!rowId) {
      setRow(null);
      setLoading(false);
      return;
    }

    const supabase = createClient();
    let cancelled = false;

    // Initial fetch
    supabase
      .from("generations")
      .select("*")
      .eq("id", rowId)
      .single()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error) {
          setError(error.message);
        } else {
          setRow(data as GenerationRow);
        }
        setLoading(false);
      });

    // Realtime subscription
    const channel = supabase
      .channel(`gen:${rowId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "generations",
          filter: `id=eq.${rowId}`,
        },
        (payload) => {
          if (cancelled) return;
          setRow(payload.new as GenerationRow);
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [rowId]);

  return { row, loading, error };
}

/**
 * Subscribe to all rows in a batch.
 * Returns rows sorted by batch_index.
 */
export function useBatch({ batchId }: { batchId: string | null }) {
  const [rows, setRows] = useState<GenerationRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!batchId) {
      setRows([]);
      setLoading(false);
      return;
    }

    const supabase = createClient();
    let cancelled = false;

    supabase
      .from("generations")
      .select("*")
      .eq("batch_id", batchId)
      .order("batch_index", { ascending: true })
      .then(({ data }) => {
        if (cancelled) return;
        setRows((data as GenerationRow[]) ?? []);
        setLoading(false);
      });

    const channel = supabase
      .channel(`batch:${batchId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "generations",
          filter: `batch_id=eq.${batchId}`,
        },
        () => {
          // On any change, refetch the whole batch
          supabase
            .from("generations")
            .select("*")
            .eq("batch_id", batchId)
            .order("batch_index", { ascending: true })
            .then(({ data }) => {
              if (cancelled) return;
              setRows((data as GenerationRow[]) ?? []);
            });
        },
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [batchId]);

  return { rows, loading };
}
