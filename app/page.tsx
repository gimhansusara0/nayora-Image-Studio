import { Suspense } from "react";
import { Search, Heart } from "lucide-react";
import Link from "next/link";
import { BottomNav } from "@/components/BottomNav";
import { PageTransition } from "@/components/PageTransition";
import { HomeHero } from "@/components/home/HomeHero";
import { RecipeRail } from "@/components/home/RecipeRail";
import { ProfileChip } from "@/components/home/ProfileChip";
import { HomeSheets } from "@/components/home/HomeSheets";
import { createClient } from "@/lib/supabase/server";
import { getPublicGenerationUrl } from "@/lib/storage/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let profileName = "Aunty";
  let recentImageUrl: string | null = null;

  try {
    const supabase = await createClient();
    const [{ data: profile }, { data: recent }] = await Promise.all([
      supabase.from("profile").select("name").eq("id", 1).single(),
      supabase
        .from("generations")
        .select("image_path")
        .eq("status", "complete")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);
    if (profile?.name) profileName = profile.name;
    if (recent?.image_path) recentImageUrl = getPublicGenerationUrl(recent.image_path);
  } catch {
    // First run, no Supabase yet — show defaults
  }

  return (
    <>
      <PageTransition>
        <main className="flex flex-1 flex-col pt-safe pb-nav">
          <header className="flex items-center justify-between px-5 pt-4">
            <ProfileChip />
            <div className="flex items-center gap-2">
              <Link
                href="/?sheet=search"
                aria-label="Search prompts"
                scroll={false}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-ink-700/70 hairline active:scale-95 transition-transform"
              >
                <Search className="h-4 w-4 text-white/70" strokeWidth={2} />
              </Link>
              <Link
                href="/?sheet=favorites"
                aria-label="Quick favorites"
                scroll={false}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-ink-700/70 hairline active:scale-95 transition-transform"
              >
                <Heart className="h-4 w-4 text-white/70" strokeWidth={2} />
              </Link>
            </div>
          </header>

          <section className="px-5 pt-7">
            <p className="text-sm font-medium text-white/50">Hi,</p>
            <h1
              className="font-display text-5xl leading-[0.95] tracking-tight text-cream-50"
              style={{ fontVariationSettings: "'opsz' 144, 'SOFT' 50" }}
            >
              {profileName}
            </h1>
          </section>

          <section className="px-5 pt-7">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-white/40">
              Today
            </p>
            <div className="mt-3">
              <HomeHero recentImageUrl={recentImageUrl} />
            </div>
          </section>

          <section className="pt-8">
            <div className="flex items-center justify-between px-5">
              <h2 className="font-display text-2xl text-cream-50">Quick recipes</h2>
            </div>
            <div className="mt-3">
              <RecipeRail />
            </div>
          </section>
        </main>
      </PageTransition>

      <BottomNav />

      <Suspense fallback={null}>
        <HomeSheets />
      </Suspense>
    </>
  );
}
