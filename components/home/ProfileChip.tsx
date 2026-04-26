"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { User } from "lucide-react";
import { getPublicAvatarUrl } from "@/lib/storage/client";

const CACHE_KEY = "studio:avatar-path:v1";

export function ProfileChip() {
  const [avatarPath, setAvatarPath] = useState<string | null>(null);

  useEffect(() => {
    // Show cached path immediately for instant render
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) setAvatarPath(cached);

    // Then refresh from server
    fetch("/api/profile")
      .then((r) => r.json())
      .then((data) => {
        const path = data?.profile?.avatar_path ?? null;
        setAvatarPath(path);
        if (path) {
          localStorage.setItem(CACHE_KEY, path);
        } else {
          localStorage.removeItem(CACHE_KEY);
        }
      })
      .catch(() => {
        // Network error — keep cached value
      });
  }, []);

  return (
    <Link
      href="/settings"
      aria-label="Settings"
      className="relative h-11 w-11 overflow-hidden rounded-full bg-ink-700 hairline-strong active:scale-95 transition-transform"
    >
      <span
        className="pointer-events-none absolute -inset-0.5 rounded-full opacity-60 blur-sm"
        style={{ background: "var(--grad-iris)" }}
        aria-hidden
      />
      <span className="relative block h-full w-full overflow-hidden rounded-full">
        {avatarPath ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={getPublicAvatarUrl(avatarPath)}
            alt=""
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="flex h-full w-full items-center justify-center bg-ink-700">
            <User className="h-5 w-5 text-white/50" strokeWidth={2} />
          </span>
        )}
      </span>
    </Link>
  );
}
