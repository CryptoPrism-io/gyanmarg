# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Polymind** (Gyanmarg) — Learning app that turns 45+ ebooks into short lessons read as swipeable cards. Flow: Library, module, lesson, next lesson.

**Live**: https://ai-polymind.web.app

## Development Commands

All commands run from `app/`:

```bash
cd app
npm install          # Install dependencies
npm run dev          # Dev server at http://localhost:5173
npm run build        # TypeScript check + Vite production build
npm run lint         # ESLint
npm run preview      # Preview production build
```

**Deployment**: Push to `master` (paths `app/**`, `firebase.json`, `firestore.rules`) triggers GitHub Actions. One build, two targets:

- **Firebase Hosting** (`ai-polymind`) serves `index.html` and `public/` — keyless WIF, no service-account key.
- **S3 + CloudFront** (`gyanmarg-prod` / `E1XLQPBNNEVOB8`) serves all hashed assets — keyless AWS OIDC.

The project is on the Firebase **Spark** plan, which caps Hosting transfer per day. The ~105 MB payload (839 webp) would exhaust that in ~180 cold visits, so `vite.config.ts` rewrites built-asset URLs to CloudFront via `renderBuiltUrl` when `VITE_ASSET_BASE` is set. Firebase then serves ~2 KB per visit.

Two things this depends on — don't break them:

- **`public/` must stay same-origin.** A service worker can only control the origin it's served from, so `sw.js` has to come from Firebase; a cross-origin `manifest.json` breaks PWA install. This is why the config uses `renderBuiltUrl` rather than `base`.
- **CloudFront must return `Access-Control-Allow-Origin` *and* `Vary: Origin`.** ES modules are always fetched with CORS semantics cross-origin, so a missing header white-screens the whole app — React never mounts. This needs **all three** of the following. A response headers policy alone is **not** sufficient: it only emits the header when the request carries `Origin`, so CloudFront happily serves a cached no-CORS copy to a browser that did send one.
  1. CORS on the bucket — `aws s3api put-bucket-cors --bucket gyanmarg-prod`
  2. Origin request policy `Managed-CORS-S3Origin` (`88a5eaf4-…`) so `Origin` reaches S3
  3. A cache policy with `Origin` in the cache key (`gyanmarg-assets-cache-origin-aware`, `1ea49a2f-…`) — this is what produces `Vary: Origin`

  Verify with a **real browser**, never `curl`. `curl -I` with an `Origin` header returned `Access-Control-Allow-Origin: *` while production was white-screened, because curl happened to hit a cache variant that had it. The only trustworthy check is that `document.getElementById('root').children.length > 0`.

Assets are deployed **before** the HTML that references them, and the asset sync is additive (no `--delete`) so a cached `index.html` can't be left pointing at deleted objects.

## Tech Stack

React 19, TypeScript (strict), Vite 7.2, TailwindCSS 3.4, Zustand 4.5, Framer Motion (visualizations only), React Router DOM 7.1, Lucide React, Firebase (optional sign-in).

## Architecture

### Path Aliases (vite.config.ts + tsconfig.app.json)

`@/` → `src/`, `@/components`, `@/features`, `@/store`, `@/data`, `@/types`, `@/hooks`, `@/lib`, `@/styles`

### Layout

- `src/app/` — `App.tsx` (routes and redirects), `Shell.tsx` (the one layout: header with quiet XP and streak, search, settings; the reader gets the full viewport), `SearchDialog.tsx`
- `src/screens/` — `Library`, `Module`, `Reader`, `Settings`, `PrivacyPolicy`, `TermsOfService`, `NotFound`
- `src/reader/` — `useCardStack.ts` (lesson to `Card[]`, only through `splitIntoCards` in `lib/lessonCards.ts`), `layouts.ts` (one layout per `ReaderMode`; every mode but reels is a lazy chunk), the eight layouts (`ReelStack`, `PageStack`, `Article`, `Feed`, `Stories`, `Focus`, `Listen`, `SpeedRead`), `EndCard.tsx` (shared end card and auto-next countdown), `slides.tsx`, `QuizCard.tsx`, `lessonSource.ts` (cards for a lesson other than the open one), `plainText.ts` (cards as sentences for Listen and Speed read), `Markdown.tsx`, `Viz.tsx`. Every layout takes the same props (`ReaderLayoutProps`) and ends in the end card's next stop
- `src/lib/catalog.ts` — lookups over the lesson index: shelves, lesson places, next stop, resume point

### Routing (src/app/App.tsx)

One `Shell` layout route wraps every screen. No route is gated, and no route transition remounts the page.

- `/` Library, `/m/:moduleId` module, `/m/:moduleId/:lessonId` reader, `/settings`, `/privacy`, `/terms`
- Redirects: `/pathway/:m/:level/:lesson`, `/lab/:mode/:m/:lesson`, `/preview/:m/:lesson` go to `/m/:m/:lesson`; `/pathway/:m` to `/m/:m`; `/pathway`, `/dashboard`, `/explore` and other retired paths to `/`; `/profile`, `/saved`, `/review` to `/settings`
- Unknown paths render `screens/NotFound`

### State Management

Two Zustand stores in `src/state/`, each `version: 1` with a `migrate` that reads every older shape (`state/migrate.ts`). Key names live in `state/keys.ts`.

| Store | Key | Purpose |
|-------|-----|---------|
| `useProgress` | `gyanmarg-progress` | completed lessons (one list), XP, level, streak, last read, starred cards, bookmarks |
| `usePrefs` | `gyanmarg-user` | name, favourite modules, `reader` (mode, quizzes, showXp, showStreak, celebrations, autoNext, endless, fontScale) |

`gyanmarg-spaced-repetition-v3` has no store any more (flashcards were removed), but existing users still have it. Never clear or rename it; sync and export still carry it. `node scripts/check-migration.mts` proves the old shapes migrate.

Sync (`src/sync/`) is opt-in from Settings, merges by union, updates the stores in place and never reloads the page.

### Gamification

- 500 XP per level and a daily streak, shown as quiet numbers the reader can hide in Settings
- No modals: nothing may interrupt "next lesson"

## Content System

### Module Registry: 76 modules, 37 available

Defined in `app/src/data/modules.ts` (metadata only; lesson content loads per module via `data/pathway-loader.ts` and the `usePathway` hook). Each module has an `isAvailable` flag — `true` means it has full pathway content, `false` shows as "Coming Soon".

**14 Categories**: Mind & Performance, Technology & Code, Wealth & Power, Finance & Markets, Spirit & Body, Synthesis & Mastery, Science & Universe, Creative Arts, Strategy & Systems, History & Culture, Practical Mastery, Relationships & Society, Ancient Wisdom, Bharat Wisdom.

### Pathway Content Types

```typescript
type LessonType = 'intro' | 'concept' | 'exercise' | 'reflection' | 'challenge';

interface PathwayLesson {
  id: string;              // e.g., "eq-001", "gita-042"
  title: string;
  type: LessonType;
  duration: number;        // minutes
  xpReward: number;
  content: {
    overview: string;
    mainContent: string;   // markdown
    keyTakeaway: string;
    actionItem?: string;
  };
}

interface PathwayLevel {
  id: string;              // e.g., "eq-level1", "gita-level5"
  title: string;
  description: string;
  icon: string;            // emoji
  color: string;           // tailwind class
  lessons: PathwayLesson[];
  unlockRequirement: number; // XP: 0, 500, 1000, 1500...
}
```

### Pathway File Pattern (two files per module)

1. `data/pathways/{module-id}-lessons.ts` — exports named arrays: `{prefix}LessonsLevel1[]`, `{prefix}LessonsLevel2[]`, etc.
2. `data/pathways/{module-id}.ts` — imports lesson arrays, exports `PathwayLevel[]` as default

**ID conventions**: Level IDs `{prefix}-level{n}`, Lesson IDs `{prefix}-{nnn}`. Typically 8 lessons/level. Lessons have no quizzes; `node scripts/strip-quizzes.mts` removes any that generated content brings back.

Quiz checks are optional (Settings, off by default). They live apart from lesson content in `data/quizzes/{module-id}.json`, rebuilt by `scripts/extract-quizzes.mts`, and load lazily through `lib/quizzes.ts` only when the reader turns them on. Options are shuffled with the lesson id as seed, because the source data favours the longest option and never the last.

### Image System (`lib/moduleImages.ts`)

- Module images: `assets/ai-images/modules/module-{id}.webp`
- Level images: `assets/ai-images/levels/level-{prefix}-{n}.webp`
- `moduleImages` record maps module ID → import, `levelImages` maps level ID → import
- Fallback: missing level image → module image → personalDevelopment default

## Adding a New Module (Checklist)

1. **Create** `data/pathways/{module-id}-lessons.ts` — export `PathwayLesson[]` arrays per level
2. **Create** `data/pathways/{module-id}.ts` — import lessons, export `PathwayLevel[]` default
3. **Update** `data/modules.ts` — add module config with `isAvailable: true` (metadata only, no pathway import)
4. **Update** `data/pathway-loader.ts` — add one `'module-id': () => import('./pathways/...')` line to the registry
5. **Run** `node scripts/gen-pathway-index.mts` — regenerates `data/pathway-index.generated.ts` (counts, titles, XP, search); `--check` verifies it matches the content and fails on a repeated lesson id or a lesson that swallowed the next one
6. **Update** `lib/moduleImages.ts` — import + register module image and all level images
7. **Create** image files in `assets/ai-images/levels/` and `assets/ai-images/modules/`

## Utility Scripts (`app/scripts/`)

| Script | Purpose |
|--------|---------|
| `check-cards.mts` | Proves splitting lessons into cards loses no text |
| `check-migration.mts` | Proves stored progress from older versions survives |
| `smoke-routes.cjs` | Every screen, redirect, a full lesson read in each of the 8 reading modes and quiz checks on and off, at desktop and phone width, against `vite preview` (`--modes` runs only the modes) |
| `bench-routes.cjs` | Cold-load timing per route on a throttled phone |
| `generate-ai-images.py` | Generate module/level images via Gemini API |
| `compress-images.py` | Batch compress images |
| `convert-to-webp.mjs` | Convert images to WebP |
| `generate-icons.cjs` | Generate PWA icon assets |

## Design System

**Dark theme only** (tokens in `src/index.css`): base `rgb(18 17 16)`, elevated `rgb(30 28 26)`, gold accent `#C5A368` / `#E6C183`, sage `#98D3B9`

**Typography**: Playfair Display (serif headings), Inter (body), Outfit (display)

## Known Gotchas

- Generated TS lesson content often has **unescaped apostrophes** in single-quoted strings — always check after generating
- Chunk/temp files (L1L2, L3L4 patterns) get compiled by Vite — delete them after use
- The `gyanmarg-*` localStorage prefix is legacy from early naming — don't change it, breaks existing users

## Important Rules

- NEVER use dummy/synthetic data without explicit user permission
- ALWAYS prefer editing existing files over creating new ones
- Persist all user progress via Zustand stores
- Keep XP and streak as quiet numbers; no celebration modals, gates or paywalls
- Keep lesson content in `data/pathways/` — never hardcode
