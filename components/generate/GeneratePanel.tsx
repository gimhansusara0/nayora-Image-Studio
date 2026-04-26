"use client";

import { useEffect, useState } from "react";
import { Sparkles, RotateCcw } from "lucide-react";
import { AspectSelect } from "./AspectSelect";
import { ResolutionPills } from "./ResolutionPills";
import { ResultViewer } from "./ResultViewer";
import { RECIPE_PROMPTS } from "@/lib/recipes";
import type { AspectRatio, Resolution } from "@/lib/kie/client";

interface GeneratePanelProps {
  recipeId: string | null;
}

export function GeneratePanel({ recipeId }: GeneratePanelProps) {
  const recipe = recipeId ? RECIPE_PROMPTS[recipeId] : null;

  const [prompt, setPrompt] = useState(recipe?.prompt ?? "");
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(
    (recipe?.aspect as AspectRatio) ?? "auto",
  );
  const [resolution, setResolution] = useState<Resolution>(
    (recipe?.resolution as Resolution) ?? "1K",
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rowId, setRowId] = useState<string | null>(null);

  // Apply the recipe if it changes
  useEffect(() => {
    if (recipe) {
      setPrompt(recipe.prompt);
      setAspectRatio((recipe.aspect as AspectRatio) ?? "auto");
      setResolution((recipe.resolution as Resolution) ?? "1K");
    }
  }, [recipe]);

  const canSubmit = prompt.trim().length > 0 && !submitting;

  const handleGenerate = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "t2i",
          prompt: prompt.trim(),
          aspect_ratio: aspectRatio,
          resolution,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to start generation");
      setRowId(data.rowId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setPrompt("");
    setAspectRatio("auto");
    setResolution("1K");
    setRowId(null);
    setError(null);
  };

  const handleCancel = async () => {
    if (!rowId) return;
    await fetch("/api/cancel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rowId }),
    });
  };

  return (
    <div className="flex flex-col gap-5 px-5 pt-4 pb-12">
      {/* Prompt */}
      <div>
        <div className="flex items-baseline justify-between mb-2">
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-white/50">
            Prompt
          </span>
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1 text-xs font-semibold text-white/40 active:text-white/70"
          >
            <RotateCcw className="h-3 w-3" strokeWidth={2.5} />
            Reset
          </button>
        </div>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe the image you want…"
          rows={5}
          className="w-full resize-none rounded-card bg-ink-700/70 px-4 py-3 text-sm text-white placeholder:text-white/30 hairline focus:outline-none focus:ring-2 focus:ring-iris-400"
        />
      </div>

      <AspectSelect value={aspectRatio} onChange={setAspectRatio} />
      <ResolutionPills aspectRatio={aspectRatio} value={resolution} onChange={setResolution} />

      {/* Result */}
      <div className="pt-2">
        <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-white/50 mb-2">
          Result
        </span>
        <ResultViewer rowId={rowId} onCancel={handleCancel} />
      </div>

      {error && (
        <p className="rounded-card bg-rose-500/10 px-4 py-3 text-sm text-rose-300 hairline">
          {error}
        </p>
      )}

      {/* Generate button */}
      <button
        type="button"
        onClick={handleGenerate}
        disabled={!canSubmit}
        className="flex items-center justify-center gap-2 rounded-full py-4 text-base font-semibold text-white shadow-fab active:scale-95 transition-transform disabled:opacity-40 disabled:active:scale-100"
        style={{ background: canSubmit ? "var(--grad-iris)" : "rgba(139,109,240,0.4)" }}
      >
        <Sparkles className="h-5 w-5" strokeWidth={2.5} />
        {submitting ? "Starting..." : "Generate"}
      </button>
    </div>
  );
}
