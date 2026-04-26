"use client";

import { cn } from "@/lib/utils";

interface PillGroupProps<T extends string> {
  options: ReadonlyArray<{ value: T; label: string; disabled?: boolean; hint?: string }>;
  value: T;
  onChange: (value: T) => void;
  size?: "sm" | "md";
}

export function PillGroup<T extends string>({
  options,
  value,
  onChange,
  size = "md",
}: PillGroupProps<T>) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            disabled={opt.disabled}
            onClick={() => !opt.disabled && onChange(opt.value)}
            title={opt.hint}
            className={cn(
              "rounded-full font-semibold transition-all active:scale-95",
              size === "sm" ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm",
              active
                ? "bg-cream-50 text-ink-900 shadow-soft"
                : "bg-ink-700/70 text-white/70 hairline hover:bg-ink-600/70",
              opt.disabled && "opacity-30 cursor-not-allowed",
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

interface SegmentedProps<T extends string> {
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}

/** Two-pill toggle for Generate / Edit at the top of the page */
export function Segmented<T extends string>({ options, value, onChange }: SegmentedProps<T>) {
  return (
    <div className="relative inline-flex rounded-full bg-ink-700/70 p-1 hairline">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cn(
              "relative z-10 px-5 py-2 text-sm font-semibold transition-colors",
              active ? "text-ink-900" : "text-white/60",
            )}
          >
            {active && (
              <span
                className="absolute inset-0 -z-10 rounded-full bg-cream-50"
                aria-hidden
              />
            )}
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
