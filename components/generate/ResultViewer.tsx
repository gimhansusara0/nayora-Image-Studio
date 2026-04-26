"use client";

import { useState } from "react";
import { Loader2, Heart, Download, X, AlertCircle, ImageIcon } from "lucide-react";
import { useGeneration } from "@/lib/hooks/useGeneration";
import { downloadStripped } from "@/lib/image/utils";
import { getPublicGenerationUrl } from "@/lib/storage/client";
import { cn } from "@/lib/utils";

interface ResultViewerProps {
  rowId: string | null;
  onCancel?: () => void;
}

export function ResultViewer({ rowId, onCancel }: ResultViewerProps) {
  const { row, loading } = useGeneration({ rowId });
  const [expanded, setExpanded] = useState(false);
  const [favLoading, setFavLoading] = useState(false);
  const [localFav, setLocalFav] = useState<boolean | null>(null);

  if (!rowId) {
    return (
      <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-card bg-ink-700/40 hairline">
        <ImageIcon className="h-8 w-8 text-white/20" strokeWidth={1.5} />
        <p className="text-xs text-white/40">Your image will appear here</p>
      </div>
    );
  }

  if (loading || !row) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-card bg-ink-700/40 hairline">
        <Loader2 className="h-6 w-6 animate-spin text-iris-400" />
      </div>
    );
  }

  if (row.status === "failed" || row.status === "cancelled") {
    return (
      <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-card bg-ink-700/40 hairline px-6 text-center">
        <AlertCircle className="h-7 w-7 text-rose-400/70" strokeWidth={1.5} />
        <p className="text-sm font-semibold text-white/80">
          {row.status === "cancelled" ? "Cancelled" : "Generation failed"}
        </p>
        {row.fail_reason && (
          <p className="text-xs text-white/50 max-w-[18rem]">{row.fail_reason}</p>
        )}
      </div>
    );
  }

  if (row.status !== "complete" || !row.image_path) {
    // pending / queued / generating
    return (
      <div className="relative flex aspect-square w-full flex-col items-center justify-center gap-3 rounded-card bg-ink-700/40 hairline">
        <div className="relative h-12 w-12">
          <span
            className="absolute inset-0 animate-ping rounded-full opacity-40"
            style={{ background: "var(--grad-iris)" }}
          />
          <span
            className="relative flex h-12 w-12 items-center justify-center rounded-full"
            style={{ background: "var(--grad-iris)" }}
          >
            <Loader2 className="h-5 w-5 animate-spin text-white" strokeWidth={2.5} />
          </span>
        </div>
        <p className="text-sm font-medium text-white/70">{stateLabel(row.status)}</p>
        <p className="text-xs text-white/40">You can leave the app — it'll keep going.</p>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="mt-2 rounded-full bg-ink-600/70 px-4 py-1.5 text-xs font-semibold text-white/70 hairline active:scale-95"
          >
            Cancel
          </button>
        )}
      </div>
    );
  }

  // Complete!
  const url = getPublicGenerationUrl(row.image_path);
  const isFavorite = localFav ?? row.is_favorite;

  const toggleFavorite = async () => {
    setFavLoading(true);
    const newVal = !isFavorite;
    setLocalFav(newVal);
    try {
      await fetch("/api/favorite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rowId: row.id, favorite: newVal }),
      });
    } catch {
      setLocalFav(!newVal);
    } finally {
      setFavLoading(false);
    }
  };

  const handleDownload = async () => {
    const filename = `studio-${row.id.slice(0, 8)}.jpg`;
    await downloadStripped(url, filename);
  };

  return (
    <>
      <div className="relative aspect-square w-full overflow-hidden rounded-card hairline-strong">
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="block h-full w-full active:opacity-90"
          aria-label="View full size"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={url} alt="Generated" className="h-full w-full object-cover" />
        </button>

        {/* Floating actions */}
        <div className="absolute bottom-3 right-3 flex gap-2">
          <ActionButton onClick={toggleFavorite} disabled={favLoading} ariaLabel="Favorite">
            <Heart
              className={cn("h-4 w-4 transition-colors", isFavorite && "text-rose-400")}
              fill={isFavorite ? "currentColor" : "none"}
              strokeWidth={2}
            />
          </ActionButton>
          <ActionButton onClick={handleDownload} ariaLabel="Download">
            <Download className="h-4 w-4 text-white" strokeWidth={2} />
          </ActionButton>
        </div>
      </div>

      {/* Expanded overlay */}
      {expanded && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/95 p-4"
          onClick={() => setExpanded(false)}
        >
          <button
            type="button"
            onClick={() => setExpanded(false)}
            className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white"
            aria-label="Close"
          >
            <X className="h-5 w-5" strokeWidth={2} />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={url}
            alt="Generated full size"
            className="max-h-full max-w-full rounded-card object-contain"
          />
        </div>
      )}
    </>
  );
}

function ActionButton({
  onClick,
  disabled,
  ariaLabel,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  ariaLabel: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={ariaLabel}
      className="flex h-9 w-9 items-center justify-center rounded-full bg-black/60 backdrop-blur-sm hairline-strong active:scale-95 transition-transform disabled:opacity-50"
    >
      {children}
    </button>
  );
}

function stateLabel(status: string): string {
  switch (status) {
    case "pending":
      return "Setting up...";
    case "queued":
      return "Waiting in line...";
    case "generating":
      return "Drawing...";
    default:
      return "Working...";
  }
}
