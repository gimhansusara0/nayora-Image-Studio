"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Home, Heart, Clock, Settings, Plus } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home, side: "left" as const },
  { href: "/favorites", label: "Favorites", icon: Heart, side: "left" as const },
  { href: "/history", label: "History", icon: Clock, side: "right" as const },
  { href: "/settings", label: "Settings", icon: Settings, side: "right" as const },
];

export function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();

  // Hide on inner pages (generate, etc.) — those use a back button instead
  const ROOT_ROUTES = ["/", "/favorites", "/history", "/settings"];
  if (!ROOT_ROUTES.includes(pathname)) return null;

  const left = NAV_ITEMS.filter((i) => i.side === "left");
  const right = NAV_ITEMS.filter((i) => i.side === "right");

  return (
    <nav
      aria-label="Primary"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 mx-auto flex max-w-md justify-center pb-safe"
    >
      <div className="pointer-events-auto relative mx-4 mb-3 flex w-full items-center justify-between rounded-full bg-ink-700/90 px-2 py-2 shadow-soft hairline">
        {/* Left cluster */}
        <div className="flex flex-1 justify-around">
          {left.map((item) => (
            <NavItem key={item.href} item={item} active={pathname === item.href} />
          ))}
        </div>

        {/* Center spacer for FAB */}
        <div className="w-16 shrink-0" aria-hidden />

        {/* Right cluster */}
        <div className="flex flex-1 justify-around">
          {right.map((item) => (
            <NavItem key={item.href} item={item} active={pathname === item.href} />
          ))}
        </div>

        {/* FAB — pops above the nav */}
        <button
          onClick={() => router.push("/generate")}
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 active:scale-95 transition-transform"
          aria-label="Create new image"
        >
          <span className="relative block h-14 w-14 rounded-full" style={{ background: "var(--grad-iris)" }}>
            <span className="absolute inset-0 rounded-full shadow-fab" />
            <span className="relative flex h-full w-full items-center justify-center">
              <Plus className="h-6 w-6 text-white" strokeWidth={2.5} />
            </span>
          </span>
        </button>
      </div>
    </nav>
  );
}

function NavItem({
  item,
  active,
}: {
  item: (typeof NAV_ITEMS)[number];
  active: boolean;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      className="flex h-12 w-12 flex-col items-center justify-center gap-0.5 rounded-full transition-colors"
      aria-label={item.label}
      aria-current={active ? "page" : undefined}
    >
      <Icon
        className={`h-5 w-5 transition-colors ${
          active ? "text-iris-400" : "text-white/40"
        }`}
        strokeWidth={active ? 2.5 : 2}
        fill={active && item.label === "Favorites" ? "currentColor" : "none"}
      />
      {active && (
        <span className="h-1 w-1 rounded-full bg-iris-400" aria-hidden />
      )}
    </Link>
  );
}
