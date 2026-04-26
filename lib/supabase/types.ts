// Mirror of the Supabase schema. Keep in sync with supabase/migrations/001_init.sql.

export type GenerationStatus =
  | "pending" // Row created, kie task not yet submitted
  | "queued" // Submitted, waiting in kie queue
  | "generating" // kie is actively producing
  | "complete" // Image saved to Supabase Storage
  | "failed" // kie returned fail or our handler errored
  | "cancelled"; // User-terminated

export type GenerationMode = "t2i" | "i2i" | "batch_outfit";

export interface GenerationRow {
  id: string;
  created_at: string;
  prompt: string;
  mode: GenerationMode;
  aspect_ratio: string | null;
  resolution: string | null;
  status: GenerationStatus;
  kie_task_id: string | null;
  image_path: string | null;
  ref_image_paths: string[] | null;
  batch_id: string | null;
  batch_index: number | null;
  parent_generation_id: string | null;
  is_favorite: boolean;
  fail_reason: string | null;
}

export interface RecipeRow {
  id: string;
  title: string;
  prompt_template: string;
  default_aspect: string | null;
  default_resolution: string | null;
  icon: string | null;
  sort_order: number;
}

export interface ProfileRow {
  id: number; // Always 1 — singleton row
  name: string | null;
  avatar_path: string | null;
  created_at: string;
}
