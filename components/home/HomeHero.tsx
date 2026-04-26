"use client";

import Link from "next/link";
import { Sparkles, Plus } from "lucide-react";

interface HomeHeroProps {
  recentImageUrl: string | null;
}

export function HomeHero({ recentImageUrl }: HomeHeroProps) {
  if (recentImageUrl) {
    // Recent image variant
    return (
      <Link
        href="/history"
        className="group relative block aspect-[4/3] w-full overflow-hidden rounded-card hairline-strong active:scale-[0.99] transition-transform"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={recentImageUrl}
          alt="Most recent creation"
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/60">
            Latest
          </p>
          <p className="mt-1 font-display text-2xl text-cream-50">Tap to view</p>
        </div>
      </Link>
    );
  }

  // Empty state — first-run experience
  return (
    <div
      className="relative aspect-[4/3] w-full overflow-hidden rounded-card hairline-strong"
      style={{
        background:
          "radial-gradient(ellipse at 30% 20%, rgba(139,109,240,0.35), transparent 60%), radial-gradient(ellipse at 80% 80%, rgba(90,135,245,0.25), transparent 60%), #15102e",
      }}
    >
      {/* Decorative glyphs */}
      <DecorativeGlyphs />

      <div className="relative flex h-full flex-col justify-end p-6">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-iris-400" strokeWidth={2.5} />
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-iris-400">
            Start here
          </p>
        </div>
        <h3 className="mt-2 font-display text-3xl leading-tight text-cream-50">
          Your first creation
          <br />
          is one tap away.
        </h3>
        <Link
          href="/generate"
          className="mt-4 inline-flex w-fit items-center gap-2 rounded-full bg-cream-50 px-5 py-2.5 text-sm font-semibold text-ink-900 active:scale-95 transition-transform"
        >
          <Plus className="h-4 w-4" strokeWidth={3} />
          New image
        </Link>
      </div>
    </div>
  );
}

function DecorativeGlyphs() {
  return (
    <svg
      className="absolute inset-0 h-full w-full opacity-40"
      viewBox="0 0 400 300"
      fill="none"
      aria-hidden
    >
      <defs>
        <radialGradient id="g1" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.6" />
          <stop offset="100%" stopColor="#a78bfa" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="320" cy="60" r="80" fill="url(#g1)" />
      <circle cx="60" cy="240" r="60" fill="url(#g1)" />
      {/* Hand-drawn-ish stroke marks */}
      <path
        d="M 280 180 Q 300 160 320 180 T 360 180"
        stroke="#a78bfa"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.5"
      />
      <path
        d="M 40 80 L 90 80 M 65 55 L 65 105"
        stroke="#7ba6ff"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.4"
      />
    </svg>
  );
}
