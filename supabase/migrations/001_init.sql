-- ============================================================
-- Studio - initial schema
-- Run this in Supabase SQL editor (single file, top to bottom).
-- Single-user app (no auth in v1).
-- ============================================================

create extension if not exists pg_trgm;

-- ============================================================
-- Tables
-- ============================================================

create table if not exists public.profile (
  id integer primary key default 1,
  name text,
  avatar_path text,
  created_at timestamptz not null default now(),
  constraint profile_singleton check (id = 1)
);

insert into public.profile (id, name) values (1, 'Aunty')
on conflict (id) do nothing;

create table if not exists public.generations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  prompt text not null,
  mode text not null check (mode in ('t2i', 'i2i', 'batch_outfit', 'batch_pose')),
  aspect_ratio text,
  resolution text,
  status text not null default 'pending'
    check (status in ('pending','queued','generating','complete','failed','cancelled')),
  kie_task_id text,
  image_path text,
  ref_image_paths text[],
  batch_id uuid,
  batch_index integer,
  parent_generation_id uuid references public.generations(id) on delete set null,
  is_favorite boolean not null default false,
  fail_reason text
);

create index if not exists generations_created_at_idx on public.generations (created_at desc);
create index if not exists generations_status_idx on public.generations (status);
create index if not exists generations_batch_idx on public.generations (batch_id, batch_index);
create index if not exists generations_kie_task_idx on public.generations (kie_task_id);
create index if not exists generations_favorite_idx on public.generations (is_favorite) where is_favorite = true;
create index if not exists generations_prompt_trgm_idx on public.generations using gin (prompt gin_trgm_ops);

create table if not exists public.recipes (
  id text primary key,
  title text not null,
  prompt_template text not null,
  default_aspect text,
  default_resolution text,
  icon text,
  sort_order integer not null default 0
);

insert into public.recipes (id, title, prompt_template, default_aspect, default_resolution, sort_order) values
  ('sl-character',
   'Sri Lankan Character',
   'A photorealistic portrait of a Sri Lankan {gender}, {age}, wearing traditional {clothing}. Soft natural lighting, kind expression, detailed texture.',
   '3:4', '1K', 1),
  ('make-character',
   'Make a Character',
   'An original character: {description}. Studio photography style, soft three-point lighting, neutral background.',
   '3:4', '1K', 2),
  ('swap-outfit',
   'Swap Outfit',
   'Change the clothing of the character in image 1 to match the outfit shown in image 2. Keep the face, hair, and pose consistent. Photorealistic, well-lit.',
   '3:4', '1K', 3),
  ('swap-bulk',
   'Bulk Outfits',
   'Change her outfit to the one shown in the next reference image. Keep her face and identity consistent. Adjust pose and background slightly so it looks like part of a single photography session.',
   '3:4', '1K', 4)
on conflict (id) do update set
  title = excluded.title,
  prompt_template = excluded.prompt_template,
  default_aspect = excluded.default_aspect,
  default_resolution = excluded.default_resolution,
  sort_order = excluded.sort_order;

-- ============================================================
-- Stats view (for Settings page)
-- ============================================================

create or replace view public.profile_stats as
select
  (select count(*) from public.generations
   where status = 'complete' and created_at >= date_trunc('month', now())) as month_count,
  (select count(*) from public.generations
   where status = 'complete') as all_time_count;

-- ============================================================
-- Row Level Security
-- ============================================================

alter table public.profile enable row level security;
alter table public.generations enable row level security;
alter table public.recipes enable row level security;

drop policy if exists "anon full profile" on public.profile;
create policy "anon full profile" on public.profile
  for all using (true) with check (true);

drop policy if exists "anon full generations" on public.generations;
create policy "anon full generations" on public.generations
  for all using (true) with check (true);

drop policy if exists "anon read recipes" on public.recipes;
create policy "anon read recipes" on public.recipes
  for select using (true);

-- ============================================================
-- Storage buckets
-- Run this AFTER running the rest of this file.
-- These commands create the three buckets directly.
-- ============================================================

insert into storage.buckets (id, name, public)
values
  ('generations', 'generations', true),
  ('refs', 'refs', true),
  ('avatars', 'avatars', true)
on conflict (id) do update set public = excluded.public;

-- ============================================================
-- Storage policies
-- ============================================================

-- generations bucket: anyone can read; only service_role can write
-- (the kie callback handler uses service_role, so this is fine)
drop policy if exists "Public read generations" on storage.objects;
create policy "Public read generations" on storage.objects
  for select using (bucket_id = 'generations');

-- refs bucket: anyone can read, anon can write & delete (her ref images)
drop policy if exists "Public read refs" on storage.objects;
create policy "Public read refs" on storage.objects
  for select using (bucket_id = 'refs');

drop policy if exists "Anon write refs" on storage.objects;
create policy "Anon write refs" on storage.objects
  for insert with check (bucket_id = 'refs');

drop policy if exists "Anon delete refs" on storage.objects;
create policy "Anon delete refs" on storage.objects
  for delete using (bucket_id = 'refs');

-- avatars bucket: anyone can read, anon can write & update
drop policy if exists "Public read avatars" on storage.objects;
create policy "Public read avatars" on storage.objects
  for select using (bucket_id = 'avatars');

drop policy if exists "Anon write avatars" on storage.objects;
create policy "Anon write avatars" on storage.objects
  for insert with check (bucket_id = 'avatars');

drop policy if exists "Anon update avatars" on storage.objects;
create policy "Anon update avatars" on storage.objects
  for update using (bucket_id = 'avatars');
