"use client";

import { ChevronDown } from "lucide-react";
import type { AspectRatio } from "@/lib/kie/client";

const RATIOS: ReadonlyArray<{ value: AspectRatio; label: string; visual: string }> = [
  { value: "auto", label: "Auto", visual: "Default" },
  { value: "1:1", label: "Square", visual: "1:1" },
  { value: "9:16", label: "Tall", visual: "9:16" },
  { value: "16:9", label: "Wide", visual: "16:9" },
  { value: "3:4", label: "Portrait", visual: "3:4" },
  { value: "4:3", label: "Landscape", visual: "4:3" },
];

interface AspectSelectProps {
  value: AspectRatio;
  onChange: (value: AspectRatio) => void;
}

export function AspectSelect({ value, onChange }: AspectSelectProps) {
  return (
    <label className="relative block">
      <span className="block text-xs font-semibold uppercase tracking-[0.14em] text-white/50 mb-2">
        Aspect ratio
      </span>
      <div className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value as AspectRatio)}
          className="w-full appearance-none rounded-card bg-ink-700/70 px-4 py-3 pr-10 text-sm font-medium text-white hairline focus:outline-none focus:ring-2 focus:ring-iris-400"
        >
          {RATIOS.map((r) => (
            <option key={r.value} value={r.value} className="bg-ink-700 text-white">
              {r.label} · {r.visual}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/50"
          strokeWidth={2}
        />
      </div>
    </label>
  );
}
