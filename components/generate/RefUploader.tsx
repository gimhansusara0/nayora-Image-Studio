"use client";

import { useRef, useState } from "react";
import { Upload, X, Loader2 } from "lucide-react";
import { ensureJpeg } from "@/lib/image/utils";
import { cn } from "@/lib/utils";

export interface RefImage {
  /** Local object URL for preview */
  previewUrl: string;
  /** Server path returned by /api/upload-ref */
  serverPath: string;
}

interface RefUploaderProps {
  refs: RefImage[];
  onChange: (refs: RefImage[]) => void;
  maxCount?: number;
  /** Optional override label, e.g. "Outfits" */
  label?: string;
  helper?: string;
}

export function RefUploader({
  refs,
  onChange,
  maxCount = 16,
  label = "Reference images",
  helper,
}: RefUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePick = () => inputRef.current?.click();

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);

    const remaining = maxCount - refs.length;
    if (remaining <= 0) {
      setError(`Maximum ${maxCount} images.`);
      return;
    }

    const toProcess = Array.from(files).slice(0, remaining);
    if (files.length > remaining) {
      setError(`Only ${remaining} more allowed — keeping the first ${remaining}.`);
    }

    setUploading(true);
    try {
      const newRefs: RefImage[] = [];
      for (const rawFile of toProcess) {
        try {
          const file = await ensureJpeg(rawFile);
          const formData = new FormData();
          formData.append("file", file);
          const res = await fetch("/api/upload-ref", { method: "POST", body: formData });
          if (!res.ok) {
            const j = await res.json().catch(() => ({}));
            throw new Error(j.error ?? "Upload failed");
          }
          const { path } = (await res.json()) as { path: string };
          newRefs.push({ previewUrl: URL.createObjectURL(file), serverPath: path });
        } catch (err) {
          setError(err instanceof Error ? err.message : "Upload failed");
        }
      }
      onChange([...refs, ...newRefs]);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const handleRemove = (idx: number) => {
    const next = [...refs];
    URL.revokeObjectURL(next[idx].previewUrl);
    next.splice(idx, 1);
    onChange(next);
  };

  return (
    <div>
      <div className="flex items-baseline justify-between mb-2">
        <span className="text-xs font-semibold uppercase tracking-[0.14em] text-white/50">
          {label}
        </span>
        <span className="text-xs font-medium text-white/40">
          {refs.length} / {maxCount}
        </span>
      </div>

      {helper && <p className="text-xs text-white/50 mb-2">{helper}</p>}

      <div className="grid grid-cols-4 gap-2">
        {refs.map((ref, idx) => (
          <div
            key={ref.serverPath}
            className="group relative aspect-square overflow-hidden rounded-xl hairline"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ref.previewUrl} alt="" className="h-full w-full object-cover" />
            <span className="absolute left-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-black/60 px-1 text-[10px] font-bold text-white">
              {idx + 1}
            </span>
            <button
              type="button"
              onClick={() => handleRemove(idx)}
              aria-label="Remove image"
              className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white"
            >
              <X className="h-3 w-3" strokeWidth={3} />
            </button>
          </div>
        ))}

        {refs.length < maxCount && (
          <button
            type="button"
            onClick={handlePick}
            disabled={uploading}
            className={cn(
              "flex aspect-square items-center justify-center rounded-xl bg-ink-700/50 hairline transition-colors active:scale-95",
              !uploading && "hover:bg-ink-600/70",
            )}
          >
            {uploading ? (
              <Loader2 className="h-5 w-5 animate-spin text-iris-400" />
            ) : (
              <Upload className="h-5 w-5 text-white/50" strokeWidth={2} />
            )}
          </button>
        )}
      </div>

      {error && <p className="mt-2 text-xs text-rose-400">{error}</p>}

      <input
        ref={inputRef}
        type="file"
        accept="image/*,.heic,.heif"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
    </div>
  );
}

interface SingleRefUploaderProps {
  ref: RefImage | null;
  onChange: (ref: RefImage | null) => void;
  label?: string;
}

export function SingleRefUploader({ ref: refImage, onChange, label = "Character" }: SingleRefUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePick = () => inputRef.current?.click();

  const handleFile = async (file: File) => {
    setError(null);
    setUploading(true);
    try {
      const jpeg = await ensureJpeg(file);
      const formData = new FormData();
      formData.append("file", jpeg);
      const res = await fetch("/api/upload-ref", { method: "POST", body: formData });
      if (!res.ok) throw new Error("Upload failed");
      const { path } = (await res.json()) as { path: string };
      onChange({ previewUrl: URL.createObjectURL(jpeg), serverPath: path });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div>
      <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-white/50 mb-2">
        {label}
      </span>

      {refImage ? (
        <div className="relative aspect-[3/4] w-32 overflow-hidden rounded-xl hairline">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={refImage.previewUrl} alt="" className="h-full w-full object-cover" />
          <button
            type="button"
            onClick={() => onChange(null)}
            aria-label="Remove"
            className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/70 text-white"
          >
            <X className="h-3.5 w-3.5" strokeWidth={3} />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={handlePick}
          disabled={uploading}
          className="flex aspect-[3/4] w-32 flex-col items-center justify-center gap-2 rounded-xl bg-ink-700/50 hairline transition-colors active:scale-95 hover:bg-ink-600/70"
        >
          {uploading ? (
            <Loader2 className="h-5 w-5 animate-spin text-iris-400" />
          ) : (
            <>
              <Upload className="h-5 w-5 text-white/50" strokeWidth={2} />
              <span className="text-xs text-white/50">Pick image</span>
            </>
          )}
        </button>
      )}

      {error && <p className="mt-2 text-xs text-rose-400">{error}</p>}

      <input
        ref={inputRef}
        type="file"
        accept="image/*,.heic,.heif"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
      />
    </div>
  );
}
