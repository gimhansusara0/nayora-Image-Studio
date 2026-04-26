"use client";

import { PillGroup } from "@/components/ui/Pills";
import type { AspectRatio, Resolution } from "@/lib/kie/client";

const POINTS: Record<Resolution, number> = { "1K": 6, "2K": 10, "4K": 16 };

interface ResolutionPillsProps {
  aspectRatio: AspectRatio;
  value: Resolution;
  onChange: (value: Resolution) => void;
}

export function ResolutionPills({ aspectRatio, value, onChange }: ResolutionPillsProps) {
  // Constraint enforcement per kie docs:
  //  - aspect_ratio = 'auto' → only 1K
  //  - aspect_ratio = '1:1' → 4K not supported
  const autoOnly1K = aspectRatio === "auto";
  const disable4K = aspectRatio === "1:1" || autoOnly1K;
  const disable2K = autoOnly1K;

  // Auto-correct invalid combos
  if (disable4K && value === "4K") onChange("1K");
  if (disable2K && value === "2K") onChange("1K");

  const options = [
    { value: "1K" as Resolution, label: `1K · ${POINTS["1K"]} pts` },
    {
      value: "2K" as Resolution,
      label: `2K · ${POINTS["2K"]} pts`,
      disabled: disable2K,
      hint: disable2K ? "Pick a non-Auto aspect ratio" : undefined,
    },
    {
      value: "4K" as Resolution,
      label: `4K · ${POINTS["4K"]} pts`,
      disabled: disable4K,
      hint: disable4K
        ? aspectRatio === "1:1"
          ? "Square doesn't support 4K"
          : "Pick a non-Auto aspect ratio"
        : undefined,
    },
  ] as const;

  return (
    <div>
      <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-white/50 mb-2">
        Resolution
      </span>
      <PillGroup options={options} value={value} onChange={onChange} />
    </div>
  );
}
