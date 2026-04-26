"use client";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") ?? "";

export function getPublicGenerationUrl(path: string): string {
  return `${SUPABASE_URL}/storage/v1/object/public/generations/${path}`;
}

export function getPublicRefUrl(path: string): string {
  return `${SUPABASE_URL}/storage/v1/object/public/refs/${path}`;
}

export function getPublicAvatarUrl(path: string): string {
  return `${SUPABASE_URL}/storage/v1/object/public/avatars/${path}`;
}
