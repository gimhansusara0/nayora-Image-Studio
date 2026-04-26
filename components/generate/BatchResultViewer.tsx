"use client";

import { useState } from "react";
import { Loader2, Download, X, AlertCircle } from "lucide-react";
import { useBatch } from "@/lib/hooks/useGeneration";
import { downloadStripped } from "@/lib/image/utils";
import { getPublicGenerationUrl } from "@/lib/storage/client";
import { cn } from "@/lib/utils";
import type { GenerationRow } from "@/lib/supabase/types";

interface BatchResultViewerProps {
  batchId: string | null;
  onCancel?: () => void;
}

export function BatchResultViewer({ batchId, onCancel }: BatchResultViewerProps) {
  const { rows, loading } = useBatch({ batchId });
  const [expanded, setExpanded] = useState<string | null>(null);

  if (!batchId) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-card bg-ink-700/40 hairline">
        <p className="text-xs text-white/40">Your batch will appear here</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-card bg-ink-700/40 hairline">
        <Loader2 className="h-6 w-6 animate-spin text-iris-400" />
      </div>
    );
  }

  const completeCount = rows.filter((r) => r.status === "complete").length;
  const failCount = rows.filter((r) => r.status === "failed" || r.status === "cancelled").length;
  const inProgress = rows.length - completeCount - failCount;

  const handleDownloadAll = async () => {
    const completes = rows.filter((r) => r.status === "complete" && r.image_path);
    for (let i = 0; i < completes.length; i++) {
      const r = completes[i];
      const url = getPublicGenerationUrl(r.image_path!);
      await downloadStripped(url, `studio-batch-${i + 1}.jpg`);
      // Small delay so browsers don't choke
      await new Promise((res) => setTimeout(res, 300));
    }
  };

  return (
    <>
      <div className="rounded-card bg-ink-700/40 hairline p-3">
        {/* Progress header */}
        <div className="flex items-center justify-between px-2 pb-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/50">
              Batch
            </p>
            <p className="text-sm font-medium text-white/80">
              {completeCount} of {rows.length} done
              {inProgress > 0 && <span className="text-white/50"> · {inProgress} working</span>}
              {failCount > 0 && <span className="text-rose-400/80"> · {failCount} failed</span>}
            </p>
          </div>
          {inProgress > 0 && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-full bg-ink-600/70 px-3 py-1.5 text-xs font-semibold text-white/70 hairline active:scale-95"
            >
              Stop
            </button>
          )}
          {inProgress === 0 && completeCount > 0 && (
            <button
              type="button"
              onClick={handleDownloadAll}
              className="flex items-center gap-1.5 rounded-full bg-cream-50 px-3 py-1.5 text-xs font-semibold text-ink-900 active:scale-95"
            >
              <Download className="h-3 w-3" strokeWidth={3} />
              All
            </button>
          )}
        </div>

        {/* Grid of tiles */}
        <div className="grid grid-cols-3 gap-2">
          {rows.map((row) => (
            <BatchTile key={row.id} row={row} onClick={() => row.image_path && setExpanded(row.image_path)} />
          ))}
        </div>
      </div>

      {expanded && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/95 p-4"
          onClick={() => setExpanded(null)}
        >
          <button
            type="button"
            onClick={() => setExpanded(null)}
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white"
            aria-label="Close"
          >
            <X className="h-5 w-5" strokeWidth={2} />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={getPublicGenerationUrl(expanded)}
            alt=""
            className="max-h-full max-w-full rounded-card object-contain"
          />
        </div>
      )}
    </>
  );
}

function BatchTile({ row, onClick }: { row: GenerationRow; onClick: () => void }) {
  const isComplete = row.status === "complete" && row.image_path;
  const isFail = row.status === "failed" || row.status === "cancelled";
  const isWorking = !isComplete && !isFail;

  return (
    <button
      type="button"
      onClick={isComplete ? onClick : undefined}
      disabled={!isComplete}
      className={cn(
        "relative aspect-square overflow-hidden rounded-xl hairline transition-transform",
        isComplete && "active:scale-95",
      )}
    >
      {/* Index badge */}
      <span className="absolute left-1 top-1 z-10 flex h-5 min-w-5 items-center justify-center rounded-full bg-black/60 px-1 text-[10px] font-bold text-white">
        {(row.batch_index ?? 0) + 1}
      </span>

      {isComplete ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={getPublicGenerationUrl(row.image_path!)}
          alt=""
          className="h-full w-full object-cover"
        />
      ) : isFail ? (
        <div className="flex h-full w-full items-center justify-center bg-ink-700">
          <AlertCircle className="h-5 w-5 text-rose-400/60" strokeWidth={1.5} />
        </div>
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-ink-700">
          {isWorking && row.status === "pending" ? (
            <span className="h-2 w-2 rounded-full bg-white/30" />
          ) : (
            <Loader2 className="h-4 w-4 animate-spin text-iris-400" />
          )}
        </div>
      )}
    </button>
  );
}
