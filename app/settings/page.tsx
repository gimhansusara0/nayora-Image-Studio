"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Edit2, Camera, Loader2, User } from "lucide-react";
import { BottomNav } from "@/components/BottomNav";
import { PageTransition } from "@/components/PageTransition";
import { ensureJpeg } from "@/lib/image/utils";
import { getPublicAvatarUrl } from "@/lib/storage/client";

interface ProfileData {
  name: string | null;
  avatar_path: string | null;
}

interface Stats {
  month_count: number;
  all_time_count: number;
}

export default function SettingsPage() {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [stats, setStats] = useState<Stats>({ month_count: 0, all_time_count: 0 });
  const [loading, setLoading] = useState(true);

  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [savingName, setSavingName] = useState(false);

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    try {
      const res = await fetch("/api/profile");
      const data = await res.json();
      setProfile(data.profile ?? { name: null, avatar_path: null });
      setStats(data.stats ?? { month_count: 0, all_time_count: 0 });
      setNameDraft(data.profile?.name ?? "");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSaveName = async () => {
    if (!nameDraft.trim()) {
      setEditingName(false);
      setNameDraft(profile?.name ?? "");
      return;
    }
    setSavingName(true);
    try {
      await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: nameDraft.trim() }),
      });
      setProfile((p) => (p ? { ...p, name: nameDraft.trim() } : { name: nameDraft.trim(), avatar_path: null }));
      setEditingName(false);
    } finally {
      setSavingName(false);
    }
  };

  const handleAvatarPick = () => avatarInputRef.current?.click();

  const handleAvatarUpload = async (file: File) => {
    setUploadingAvatar(true);
    try {
      const jpeg = await ensureJpeg(file);
      const formData = new FormData();
      formData.append("file", jpeg);
      const res = await fetch("/api/upload-avatar", { method: "POST", body: formData });
      const data = await res.json();
      if (res.ok) {
        setProfile((p) => (p ? { ...p, avatar_path: data.path } : { name: null, avatar_path: data.path }));
      }
    } finally {
      setUploadingAvatar(false);
      if (avatarInputRef.current) avatarInputRef.current.value = "";
    }
  };

  return (
    <>
      <PageTransition>
        <main className="flex flex-1 flex-col pt-safe pb-nav">
          <header className="px-5 pt-6">
            <p className="text-sm font-medium text-white/50">You</p>
            <h1 className="font-display text-4xl tracking-tight text-cream-50">
              Settings
            </h1>
          </header>

          {loading ? (
            <div className="flex flex-1 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-iris-400" />
            </div>
          ) : (
            <div className="space-y-3 px-5 pt-8">
              {/* Avatar */}
              <div className="flex items-center gap-4 rounded-card bg-ink-700/70 p-5 hairline">
                <button
                  type="button"
                  onClick={handleAvatarPick}
                  disabled={uploadingAvatar}
                  className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full bg-ink-600 hairline-strong active:scale-95 transition-transform"
                  aria-label="Change profile photo"
                >
                  {uploadingAvatar ? (
                    <span className="flex h-full w-full items-center justify-center">
                      <Loader2 className="h-5 w-5 animate-spin text-iris-400" />
                    </span>
                  ) : profile?.avatar_path ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={getPublicAvatarUrl(profile.avatar_path)}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center bg-ink-600">
                      <User className="h-7 w-7 text-white/40" strokeWidth={1.5} />
                    </span>
                  )}
                  <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-cream-50 text-ink-900">
                    <Camera className="h-3 w-3" strokeWidth={2.5} />
                  </span>
                </button>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*,.heic,.heif"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && handleAvatarUpload(e.target.files[0])}
                />

                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/40 mb-1">
                    Name
                  </p>
                  {editingName ? (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={nameDraft}
                        onChange={(e) => setNameDraft(e.target.value)}
                        autoFocus
                        maxLength={60}
                        onKeyDown={(e) => e.key === "Enter" && handleSaveName()}
                        className="flex-1 rounded-lg bg-ink-600 px-3 py-1.5 text-base font-display text-cream-50 hairline focus:outline-none focus:ring-2 focus:ring-iris-400"
                      />
                      <button
                        type="button"
                        onClick={handleSaveName}
                        disabled={savingName}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-iris-500 active:scale-95 disabled:opacity-50"
                        aria-label="Save"
                      >
                        {savingName ? (
                          <Loader2 className="h-4 w-4 animate-spin text-white" />
                        ) : (
                          <Check className="h-4 w-4 text-white" strokeWidth={2.5} />
                        )}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setEditingName(true)}
                      className="flex items-center gap-2 active:opacity-60"
                    >
                      <span className="font-display text-2xl text-cream-50">
                        {profile?.name ?? "Aunty"}
                      </span>
                      <Edit2 className="h-3.5 w-3.5 text-white/40" strokeWidth={2} />
                    </button>
                  )}
                </div>
              </div>

              {/* Stats */}
              <Stat label="This month" value={stats.month_count.toString()} />
              <Stat label="All time" value={stats.all_time_count.toString()} />
            </div>
          )}
        </main>
      </PageTransition>
      <BottomNav />
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-card bg-ink-700/70 p-5 hairline">
      <span className="text-sm text-white/60">{label}</span>
      <span className="font-display text-2xl text-cream-50">{value}</span>
    </div>
  );
}
