"use client";

import { useEffect, useState } from "react";
import { Sparkles, RotateCcw } from "lucide-react";
import { AspectSelect } from "./AspectSelect";
import { ResolutionPills } from "./ResolutionPills";
import { ResultViewer } from "./ResultViewer";
import { BatchResultViewer } from "./BatchResultViewer";
import { RefUploader, SingleRefUploader, type RefImage } from "./RefUploader";
import { Segmented } from "@/components/ui/Pills";
import { RECIPE_PROMPTS, BATCH_DEFAULTS } from "@/lib/recipes";
import type { AspectRatio, Resolution } from "@/lib/kie/client";

type EditMode = "single" | "batch";

interface EditPanelProps {
  recipeId: string | null;
}

export function EditPanel({ recipeId }: EditPanelProps) {
  const recipe = recipeId ? RECIPE_PROMPTS[recipeId] : null;
  const initialEditMode: EditMode = recipeId === "swap-bulk" ? "batch" : "single";

  const [editMode, setEditMode] = useState<EditMode>(initialEditMode);

  // Single edit state
  const [prompt, setPrompt] = useState(recipe?.prompt ?? "");
  const [refs, setRefs] = useState<RefImage[]>([]);

  // Batch state — three structured fields
  const [batchInstruction, setBatchInstruction] = useState<string>(BATCH_DEFAULTS.instruction);
  const [batchOutfitDetails, setBatchOutfitDetails] = useState<string>(BATCH_DEFAULTS.outfitDetails);
  const [batchEnvironment, setBatchEnvironment] = useState<string>(BATCH_DEFAULTS.environment);
  const [character, setCharacter] = useState<RefImage | null>(null);
  const [batchRefs, setBatchRefs] = useState<RefImage[]>([]);

  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(
    (recipe?.aspect as AspectRatio) ?? "3:4",
  );
  const [resolution, setResolution] = useState<Resolution>(
    (recipe?.resolution as Resolution) ?? "1K",
  );

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rowId, setRowId] = useState<string | null>(null);
  const [batchId, setBatchId] = useState<string | null>(null);

  // Recipe → fill defaults on mount or recipe change
  useEffect(() => {
    if (recipe && recipe.prompt) {
      setPrompt(recipe.prompt);
      setAspectRatio((recipe.aspect as AspectRatio) ?? "3:4");
      setResolution((recipe.resolution as Resolution) ?? "1K");
    }
  }, [recipe]);

  const canSubmitSingle =
    prompt.trim().length > 0 && refs.length >= 1 && !submitting;

  const canSubmitBatch =
    batchInstruction.trim().length > 0 &&
    batchOutfitDetails.trim().length > 0 &&
    batchEnvironment.trim().length > 0 &&
    character !== null &&
    batchRefs.length >= 1 &&
    !submitting;

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      if (editMode === "single") {
        const res = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "i2i",
            prompt: prompt.trim(),
            aspect_ratio: aspectRatio,
            resolution,
            ref_image_paths: refs.map((r) => r.serverPath),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Failed to start");
        setRowId(data.rowId);
        setBatchId(null);
      } else {
        const res = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "batch_outfit",
            batch_instruction: batchInstruction.trim(),
            batch_outfit_details: batchOutfitDetails.trim(),
            batch_environment: batchEnvironment.trim(),
            aspect_ratio: aspectRatio,
            resolution,
            batch_character: character!.serverPath,
            batch_refs: batchRefs.map((r) => r.serverPath),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Failed to start");
        setBatchId(data.batchId);
        setRowId(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    if (editMode === "single") {
      setPrompt(recipe?.prompt ?? "");
      setRefs([]);
      setRowId(null);
    } else {
      setBatchInstruction(BATCH_DEFAULTS.instruction);
      setBatchOutfitDetails(BATCH_DEFAULTS.outfitDetails);
      setBatchEnvironment(BATCH_DEFAULTS.environment);
      setCharacter(null);
      setBatchRefs([]);
      setBatchId(null);
    }
    setError(null);
  };

  const handleCancel = async () => {
    if (rowId) {
      await fetch("/api/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rowId }),
      });
    } else if (batchId) {
      await fetch("/api/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ batchId }),
      });
    }
  };

  return (
    <div className="flex flex-col gap-5 px-5 pt-4 pb-12">
      {/* Single / Batch toggle */}
      <div className="flex justify-center">
        <Segmented
          options={[
            { value: "single", label: "Single" },
            { value: "batch", label: "Batch" },
          ]}
          value={editMode}
          onChange={(v) => setEditMode(v)}
        />
      </div>

      {editMode === "single" ? (
        <>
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
              placeholder="Describe what to do with the references…"
              rows={4}
              className="w-full resize-none rounded-card bg-ink-700/70 px-4 py-3 text-sm text-white placeholder:text-white/30 hairline focus:outline-none focus:ring-2 focus:ring-iris-400"
            />
          </div>

          <RefUploader
            refs={refs}
            onChange={setRefs}
            maxCount={16}
            helper="Up to 16 images. The first one is most important."
          />
        </>
      ) : (
        <>
          {/* Batch — three structured fields */}
          <div className="flex items-baseline justify-end -mb-3">
            <button
              type="button"
              onClick={handleReset}
              className="flex items-center gap-1 text-xs font-semibold text-white/40 active:text-white/70"
            >
              <RotateCcw className="h-3 w-3" strokeWidth={2.5} />
              Reset
            </button>
          </div>

          <BatchField
            label="Instruction"
            helper="The action to perform on each step."
            value={batchInstruction}
            onChange={setBatchInstruction}
            rows={2}
          />

          <BatchField
            label="Outfit details"
            helper="Describe the kind of clothing she'll upload (style, colors, fit)."
            value={batchOutfitDetails}
            onChange={setBatchOutfitDetails}
            rows={3}
          />

          <BatchField
            label="Environment"
            helper="Used for the first step only — sets the scene for the whole session."
            value={batchEnvironment}
            onChange={setBatchEnvironment}
            rows={3}
          />

          <SingleRefUploader ref={character} onChange={setCharacter} label="Character" />
          <RefUploader
            refs={batchRefs}
            onChange={setBatchRefs}
            maxCount={16}
            label="Outfits"
            helper="Each outfit is applied to the character in sequence. Pose & perspective shift automatically."
          />
        </>
      )}

      <AspectSelect value={aspectRatio} onChange={setAspectRatio} />
      <ResolutionPills aspectRatio={aspectRatio} value={resolution} onChange={setResolution} />

      {/* Result */}
      <div className="pt-2">
        <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-white/50 mb-2">
          Result
        </span>
        {editMode === "single" ? (
          <ResultViewer rowId={rowId} onCancel={handleCancel} />
        ) : (
          <BatchResultViewer batchId={batchId} onCancel={handleCancel} />
        )}
      </div>

      {error && (
        <p className="rounded-card bg-rose-500/10 px-4 py-3 text-sm text-rose-300 hairline">
          {error}
        </p>
      )}

      <button
        type="button"
        onClick={handleSubmit}
        disabled={editMode === "single" ? !canSubmitSingle : !canSubmitBatch}
        className="flex items-center justify-center gap-2 rounded-full py-4 text-base font-semibold text-white shadow-fab active:scale-95 transition-transform disabled:opacity-40 disabled:active:scale-100"
        style={{
          background:
            (editMode === "single" ? canSubmitSingle : canSubmitBatch)
              ? "var(--grad-iris)"
              : "rgba(139,109,240,0.4)",
        }}
      >
        <Sparkles className="h-5 w-5" strokeWidth={2.5} />
        {submitting
          ? "Starting..."
          : editMode === "single"
            ? "Edit"
            : `Run batch (${batchRefs.length})`}
      </button>
    </div>
  );
}

interface BatchFieldProps {
  label: string;
  helper: string;
  value: string;
  onChange: (v: string) => void;
  rows: number;
}

function BatchField({ label, helper, value, onChange, rows }: BatchFieldProps) {
  return (
    <div>
      <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-white/50 mb-1">
        {label}
      </span>
      <p className="text-xs text-white/40 mb-2">{helper}</p>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
        className="w-full resize-none rounded-card bg-ink-700/70 px-4 py-3 text-sm text-white placeholder:text-white/30 hairline focus:outline-none focus:ring-2 focus:ring-iris-400"
      />
    </div>
  );
}
