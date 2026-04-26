# Studio

A small, installable image generation app for one specific person. Built with Next.js 15, Supabase, and the kie.ai API (GPT-image-2).

**Status: complete (v1).** Generate, edit, batch chained generation, search, favorites, history, settings — all working. TypeScript clean.

---

## Features

- **Home** — greeting, latest image hero, quick recipe rail
- **Generate** (text-to-image) — prompt, aspect ratio, resolution pills with kie's constraint enforcement (1:1 ↔ 4K, auto ↔ 1K), live result via Supabase Realtime
- **Edit** (image-to-image) — up to 16 reference images, HEIC auto-conversion, in-order ref display
- **Batch** (multi-outfit / multi-pose) — chained generation with photography-session continuity prompt; each step uses the previous output as input
- **Search** — fuzzy prompt history search via PostgreSQL `pg_trgm`
- **Favorites** — heart toggle anywhere, dedicated page + quick bottom sheet
- **History** — 2-column grid of all generations
- **Settings** — name editor, avatar upload, live month + all-time counts
- **Callback architecture** — close the app while generating; image appears when you come back
- **EXIF/C2PA stripping** — re-encodes through canvas at download time, no embedded metadata in shared files
- **Cancel button** — terminates from your perspective (kie can't actually abort, but the UI stops waiting)
- **PWA** — installable on iPhone via Safari "Add to Home Screen"
- **Pinned, audited dependencies** — every version locked, no compromised packages, all published before the Apr 19 Vercel breach window

---

## ⚠️ Install carefully

Given recent npm supply chain incidents:

1. **Lockfile is committed** — exact versions audited at build time.
2. **No caret/tilde ranges** — exact pins only.
3. **No axios** — uses native `fetch`.
4. **No compromised packages** in tree (`chalk@4.1.2`, `debug@4.4.3` — both safe).

```bash
unzip studio.zip
cd aunts-app

npm ci --ignore-scripts   # deterministic install, postinstall hooks disabled
npm rebuild               # selectively rerun trusted postinstalls
```

`npm ci` (not `npm install`) ensures versions exactly match the lockfile.

---

## Set up Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. **SQL editor** → paste in `supabase/migrations/001_init.sql` and run it. This creates:
   - All tables (`profile`, `generations`, `recipes`)
   - All indexes (including `pg_trgm` for fuzzy prompt search)
   - All three storage buckets (`generations`, `refs`, `avatars`)
   - All RLS policies + storage policies
   - Recipe seed data
   - The `profile_stats` view for live counts
3. **Realtime** → enable replication for the `generations` table so realtime updates work:
   - Database → Replication → toggle on `generations`
4. **Project Settings → API** → copy these into `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only, never commit)

---

## Set up environment variables

```bash
cp .env.example .env.local
```

Fill in:

```dotenv
KIE_API_KEY=<your kie.ai API key>
NEXT_PUBLIC_SUPABASE_URL=<from supabase>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<from supabase>
SUPABASE_SERVICE_ROLE_KEY=<from supabase>
NEXT_PUBLIC_APP_URL=http://localhost:3000
CALLBACK_SECRET=<openssl rand -hex 32>
```

For `CALLBACK_SECRET` (any of these works):

```bash
openssl rand -hex 32
# or
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
# or
python3 -c "import secrets; print(secrets.token_hex(32))"
```

---

## Run it

```bash
npm run dev
```

Open <http://localhost:3000>.

### Testing kie callbacks locally

kie can't reach `localhost`. To test real generations, expose your local server:

```bash
npx cloudflared tunnel --url http://localhost:3000
```

Copy the printed `https://...trycloudflare.com` URL into `NEXT_PUBLIC_APP_URL` in `.env.local`, then restart `npm run dev`. kie will now be able to deliver callbacks.

### Installing on iPhone

1. Open the public URL in **Safari** (Chrome on iPhone can't install PWAs)
2. Share → "Add to Home Screen"
3. Launch from home — fullscreen, no browser chrome

---

## Deploy to Vercel

1. Push to GitHub (`.gitignore` excludes secrets).
2. Import the repo in Vercel.
3. Add all env vars from `.env.local` in **Project Settings → Environment Variables**.
4. Set `NEXT_PUBLIC_APP_URL` to your Vercel URL.
5. **Project Settings → General → Node.js Version** → 22.

---

## How it works

### Generation lifecycle

```
1. Tap Generate
   └─> POST /api/generate
       ├─> Insert row in `generations` (status=pending)
       ├─> POST to kie /createTask with HMAC-signed callback URL
       └─> Update row → status=queued, store kie_task_id
   └─> Client subscribes to that row via Supabase Realtime

2. [She closes the app, locks her phone, whatever]

3. kie finishes → POST to /api/kie-callback?row=X&sig=Y
   ├─> Verify HMAC signature (rejects forgeries)
   ├─> Fetch image from kie's CDN (their URLs expire in 24h, must download fast)
   ├─> Upload to Supabase Storage at generations/{rowId}.{ext}
   ├─> Update row → status=complete, image_path set
   └─> If batch step, kick off next chained generation

4. Realtime fires → her UI updates instantly (or shows the image when she reopens)
```

### Batch chained generation

```
She uploads 1 character + N outfits.

Step 0: kie(prompt + character + outfit_0)        → result_0
Step 1: kie(prompt + result_0 + outfit_1 + sys)   → result_1
Step 2: kie(prompt + result_1 + outfit_2 + sys)   → result_2
...

The "sys" is appended to her prompt automatically:
"The first image is the previous photo from this same session — keep her face,
 hair, and identity exactly the same. The second image is the new outfit she's
 now wearing. Adjust her pose and the background slightly so this looks like
 another shot from the same photography session."

Each step is its own row in `generations`, all sharing a `batch_id`.
The callback handler chains them — no client-side polling.
```

---

## File map

```
app/
  api/
    generate/route.ts        Create generation, kick off kie task
    kie-callback/route.ts    Receive completion, store image, chain batch
    cancel/route.ts          Mark row(s) cancelled
    upload-ref/route.ts      Multipart upload to refs bucket
    upload-avatar/route.ts   Multipart upload to avatars bucket
    search/route.ts          Fuzzy prompt history search
    favorite/route.ts        Toggle favorite flag
    profile/route.ts         GET profile + stats / POST update
  view/[id]/page.tsx         Single image viewer (read-only, with fav/download)
  generate/page.tsx          Generate / Edit (with Batch sub-mode)
  history/page.tsx           Grid of all complete generations
  favorites/page.tsx         Grid of favorited images
  settings/page.tsx          Name, avatar, monthly + all-time counts
  page.tsx                   Home
  layout.tsx                 PWA meta, fonts, viewport
  globals.css                Design tokens, gradient bg, grain overlay

components/
  BottomNav.tsx              4-item nav + center FAB
  PageTransition.tsx         framer-motion route transitions
  generate/
    GeneratePanel.tsx        t2i flow
    EditPanel.tsx            i2i + batch flow
    AspectSelect.tsx         Aspect ratio dropdown
    ResolutionPills.tsx      Resolution with constraint enforcement
    RefUploader.tsx          Multi-pick uploader (HEIC-aware) + SingleRefUploader
    ResultViewer.tsx         Live status, click-to-zoom, fav/download
    BatchResultViewer.tsx    Grid of batch results with progress
  home/
    HomeHero.tsx             Hero card (latest image or empty state)
    ProfileChip.tsx          Avatar (Supabase-backed, localStorage cache)
    RecipeRail.tsx           Horizontal recipe carousel
    HomeSheets.tsx           Search + Favorites bottom sheets
  ui/
    Pills.tsx                PillGroup + Segmented
    BottomSheet.tsx          Drag-to-dismiss bottom sheet

lib/
  kie/
    client.ts                Typed t2i + i2i wrappers, error mapping
    callback.ts              HMAC-signed callback URLs
  supabase/
    client.ts                Browser client
    server.ts                RSC client + service-role admin client
    types.ts                 Table row interfaces
  storage/
    server.ts                Server upload helper (download + store)
    client.ts                Public URL builders
  hooks/
    useGeneration.ts         Single row + batch row realtime hooks
  image/
    utils.ts                 HEIC convert, EXIF strip, download helpers
  recipes.ts                 Recipe ID → prompt template
  utils.ts                   classname joiner

supabase/
  migrations/001_init.sql    Schema, RLS, storage buckets, recipes seed
```

---

## Known limits

1. **kie URLs expire in 24h** — handled by callback architecture (we always download fast). If a callback is missed (kie outage), recovery would need a periodic sweep against `getTaskDetails`. Not implemented in v1; if you ever notice a row stuck in `queued` for >5 min, just hit Cancel and try again.
2. **EXIF stripping is at download time, not upload** — the in-storage copy may keep provenance metadata, but the file she downloads/shares is clean. Server-side stripping would need `sharp` which would re-enable postinstall script execution; we chose security over completeness.
3. **No auth** — single-user app. RLS allows all anon CRUD. If you ever multi-user this, schema-side it's just adding a `user_id` column to `generations` + tightening policies.
4. **kie has no real cancel endpoint** — the Cancel button stops the UI from waiting, but the kie task continues to completion (and consumes points). No way around this with the current API.

---

## Drop history

- **Drop 1** (foundation): scaffold, design system, nav, home, schema, kie wrapper
- **Drop 2** (this drop, complete): generate/edit/batch, callbacks, search, favorites, history, settings, view page

If you want recipe management UI, profile customization beyond name/avatar, or a periodic recovery sweep for missed callbacks, that'd be Drop 3.
