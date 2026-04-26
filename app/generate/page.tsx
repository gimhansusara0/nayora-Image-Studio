"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageTransition } from "@/components/PageTransition";
import { Segmented } from "@/components/ui/Pills";
import { GeneratePanel } from "@/components/generate/GeneratePanel";
import { EditPanel } from "@/components/generate/EditPanel";

type Mode = "generate" | "edit";

export default function GeneratePage() {
  return (
    <Suspense fallback={null}>
      <GeneratePageInner />
    </Suspense>
  );
}

function GeneratePageInner() {
  const searchParams = useSearchParams();
  const recipeId = searchParams.get("recipe");
  const initialMode: Mode =
    recipeId === "swap-outfit" || recipeId === "swap-bulk" ? "edit" : "generate";
  const [mode, setMode] = useState<Mode>(initialMode);

  return (
    <PageTransition>
      <main className="flex flex-1 flex-col pt-safe">
        <header className="flex items-center justify-between px-5 pt-4 pb-2">
          <Link
            href="/"
            aria-label="Back"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-ink-700/70 hairline active:scale-95 transition-transform"
          >
            <ArrowLeft className="h-4 w-4 text-white/70" strokeWidth={2} />
          </Link>
          <Segmented
            options={[
              { value: "generate", label: "Generate" },
              { value: "edit", label: "Edit" },
            ]}
            value={mode}
            onChange={setMode}
          />
          <div className="w-10" aria-hidden />
        </header>

        {mode === "generate" ? (
          <GeneratePanel recipeId={recipeId} />
        ) : (
          <EditPanel recipeId={recipeId} />
        )}
      </main>
    </PageTransition>
  );
}
