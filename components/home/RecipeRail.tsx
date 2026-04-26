"use client";

import Link from "next/link";
import { Plus } from "lucide-react";

// Drop 2: replace with Supabase query
const RECIPES = [
  {
    id: "sl-character",
    title: "Sri Lankan Character",
    blurb: "From scratch",
    accent: "from-amber-400/30 to-rose-400/20",
  },
  {
    id: "make-character",
    title: "Make a Character",
    blurb: "Original portrait",
    accent: "from-iris-500/30 to-cobalt-500/20",
  },
  {
    id: "swap-outfit",
    title: "Swap Outfit",
    blurb: "Change the look",
    accent: "from-emerald-400/25 to-cyan-400/15",
  },
  {
    id: "swap-bulk",
    title: "Bulk Outfits",
    blurb: "Many at once",
    accent: "from-fuchsia-400/30 to-iris-500/20",
  },
];

export function RecipeRail() {
  return (
    <div className="scrollbar-none flex gap-3 overflow-x-auto px-5 pb-2 [&::-webkit-scrollbar]:hidden">
      {RECIPES.map((recipe) => (
        <RecipeCard key={recipe.id} recipe={recipe} />
      ))}
      <div className="w-2 shrink-0" aria-hidden />
    </div>
  );
}

function RecipeCard({ recipe }: { recipe: (typeof RECIPES)[number] }) {
  return (
    <Link
      href={`/generate?recipe=${recipe.id}`}
      className="group relative flex h-32 w-56 shrink-0 flex-col justify-between overflow-hidden rounded-card p-4 hairline active:scale-[0.97] transition-transform"
    >
      {/* Tinted gradient background, recipe-specific */}
      <div
        className={`absolute inset-0 bg-gradient-to-br ${recipe.accent}`}
        aria-hidden
      />
      <div className="absolute inset-0 bg-ink-700/60" aria-hidden />

      {/* Content */}
      <div className="relative">
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/50">
          {recipe.blurb}
        </p>
        <h3 className="mt-1 font-display text-lg leading-tight text-cream-50">
          {recipe.title}
        </h3>
      </div>
      <div className="relative flex items-center justify-end">
        <span
          className="flex h-8 w-8 items-center justify-center rounded-full bg-cream-50 text-ink-900"
          aria-hidden
        >
          <Plus className="h-4 w-4" strokeWidth={3} />
        </span>
      </div>
    </Link>
  );
}
