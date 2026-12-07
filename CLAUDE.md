# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Polymind** (Gyanmarg) — Free reading app of short lessons (72 readable modules, 5,173 lessons) read as cards in 9 reading modes. Flow: Library, module, lesson, next lesson.

**Live**: https://d38xyhaonwcjz3.cloudfront.net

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

**Deployment**: Push to `master` (paths `app/**`, `.github/workflows/deploy.yml`) runs `.github/workflows/deploy.yml`. S3 (`gyanmarg-prod`) behind CloudFront (`E1XLQPBNNEVOB8`, https://d38xyhaonwcjz3.cloudfront.net) serves everything: `index.html`, `public/` and the hashed assets. AWS access is keyless OIDC (`gha-gyanmarg-deploy`). Firebase Hosting (`ai-polymind.web.app`) is no longer deployed; Firebase is used for Google sign-in only.

- `npm run build` is `tsc -b`, `vite build`, then `scripts/gen-precache.mjs`, which writes `dist/precache.json` and stamps the build version into `dist/sw.js`. A build without that step ships a worker that never caches anything for offline.
- The build sets `VITE_ASSET_BASE` to the CloudFront URL, and `vite.config.ts` writes built-asset URLs against it through `renderBuiltUrl`. CloudFront is the site's own origin now, so this is same-origin; `public/` files keep root-relative URLs because a service worker only controls the origin it is served from.
- Hashed assets go up first with a one-year immutable cache, additive (no `--delete`), so a cached `index.html` never points at deleted files. Then `index.html`, `sw.js`, `precache.json` and the other `public/` files go up with `max-age=0,must-revalidate`, and CloudFront invalidates them. `dist/.vite/` (the build manifest) is never uploaded.
- If assets are ever served from another origin again, CloudFront must return `Access-Control-Allow-Origin` *and* `Vary: Origin` (bucket CORS, the `Managed-CORS-S3Origin` origin request policy, and a cache policy with `Origin` in the key), or ES modules white-screen the app. Check with a real browser that `document.getElementById('root').children.length > 0`, never with `curl`.

### Loading and offline

- `index.html` holds the loader (`#app-loader`). `src/boot/loader.ts` rotates facts, numbers and quotes from `data/loader-facts.generated.json` and drives the bar. `src/boot/core.ts` loads the core set: the titles index, the route's screen, and the URL's or last-read module with its cover plate. The loader closes when the core set is in and React has mounted: at least 1.2 s on a first visit, no minimum once a service worker controls the page, and never later than 6 s.
- After it closes, `src/boot/background.ts` registers `public/sw.js`, warms every Library cover, and asks the worker to download the rest of the build (`precache.json`, in order: scripts, cover plates, level plates) into the `polymind-assets` cache. Quiz chunks are included only when quiz checks are on. It stops on Save-Data or 2G and resumes on the next visit. Lesson chunks are stored by the worker, never run on the page until opened.
- A new build ships a new `VERSION` in `sw.js`. The new worker installs once the new boot files are stored, then deletes the old `polymind-shell-*` cache and every cached asset the new `precache.json` does not list.

## Tech Stack

React 19, TypeScript (strict), Vite 7.2, TailwindCSS 3.4, Zustand 4.5, React Router DOM 7.1, Lucide React, Firebase (optional sign-in). framer-motion is still in package.json but nothing imports it.

## Architecture

### Path Aliases (vite.config.ts + tsconfig.app.json)

`@/` → `src/`, `@/components`, `@/features`, `@/store`, `@/data`, `@/types`, `@/hooks`, `@/lib`, `@/styles`

### Layout

- `src/app/` — `App.tsx` (routes and redirects), `Shell.tsx` (the one layout; the reader gets the full viewport), `nav/Nav.tsx` (top bar: wordmark, theme, settings, and from md up the Library and You links, search with ⌘K and Continue reading; below md a bottom tab bar of Library, Continue, Search and You; `nav/useContinue.ts` loads the catalog on demand so the entry chunk stays free of the titles index), `SearchDialog.tsx`, `theme.ts` (applies the palette, Night after sunset and the reading settings to `<html>`; `useTheme` for anything that picks a picture by theme; `useThemeToggle` flips between the last light palette and Night)
- `src/screens/` — `Library` (shelves of cloth spines; `library/FirstVisit` opens it for a reader with nothing finished and no lesson to return to, starting `STARTER` in `lib/catalog.ts`), `Module` (title page and contents, one level plate per level), `Reader` (top bar: back to the module, lesson title, Lesson N of M, Aa and close, with a progress line fed by the card the layout reports), `You` (three tabs over `useInsights`, the tab kept in `?tab=`; `you/ReadingTab`, `you/RememberTab` with Review 5, `you/PathTab`; lesson takeaways download only while Things to remember is open), `Settings`, `PrivacyPolicy`, `TermsOfService`, `NotFound`
- `src/reader/` — `useCardStack.ts` (lesson to `Card[]`, only through `splitIntoCards` in `lib/lessonCards.ts`), `layouts.ts` (one layout per `ReaderMode`; every mode but reels is a lazy chunk), the nine layouts (`ReelStack`, `PageStack`, `Article`, `Feed`, `Stories`, `Focus`, `Listen`, `SpeedRead`, `ReadTwice`), `QuickSettings.tsx` (the "Aa" sheet over the reader: mode, speed, review time, auto-next, palette and text size, with links to Settings › Reading and › Appearance; keys s, Esc, [ ], - =), `session.ts` (layouts report their card, so a mode switch keeps the place, and read `held`, so timed modes stand still while the sheet is open), `rsvp.ts` and `RsvpWord.tsx` (the word-at-a-time display Speed read and Read twice share), `EndCard.tsx` (shared end card and auto-next countdown; Share this idea, one short lesson beside a long next stop, and `InstallLine.tsx`, which reads the install prompt `index.html` keeps and snoozes 14 days in `gyanmarg-install-dismissed`), `slides.tsx`, `QuizCard.tsx`, `lessonSource.ts` (cards for a lesson other than the open one), `plainText.ts` (cards as sentences for Listen and Speed read), `Markdown.tsx`, `Viz.tsx` (registers only reachable visualizations; `scripts/check-viz-reach.mts`), `Verso.tsx` (left page of the desktop reels spread), `useWide.ts` (spread breakpoint, 1024px). Reels, Book pages and Stories set their opening card differently through `Slide`'s `look`; Book pages shows a two-page spread on wide screens. Every layout takes the same props (`ReaderLayoutProps`) and ends in the end card's next stop
- `src/screens/settings/` — Settings in the iPhone Settings pattern. `Settings.tsx` is a list of pages, each with its own URL (`/settings`, `/settings/appearance`, `/settings/appearance/spacing`, and so on), so browser Back works; old `/settings?g=look|read|focus|learn|data` links redirect to the matching page. Below md the list and a page take turns (pushed and popped, the Back button named after the page above); from md up the list stays on the left and the page opens on the right (Appearance when none is chosen). The root: account card (only when sign-in is configured; signed out it signs in from there), Setups, Appearance, Reading, Focus and accessibility, Motivation, Library, Your data, each row with its current value. `registry.tsx` is the single source: `PAGES` (title, path, parent, row value, sections with titles, footnotes and links to deeper pages) and `SETTINGS` (24 entries: page, section, label, keywords, value text, control; `paced-note` renders as a footnote). Search at the top matches labels and keywords and shows rows that open the page holding the setting (`#set-<id>` marks it). Presets are the Setups checkmark list (`state/presets.ts` `PRESETS` and `matchPreset`, else "Custom"). Appearance starts with the live preview (`Preview.tsx`), palette swatches and the text-size stepper; Font and Spacing and width sit one level down. Speed and review time show only for the modes that use them. Reset is alone at the bottom of Your data, in red, and asks first. `controls.tsx` has the grouped-list pieces (`Section`, `LinkRow`, `SwitchRow`, `CheckList`, `RangeRow`, `Stepper`, `PalettePicker`); `sync/useAccount.ts` is the sign-in and sync hook it shares with the top bar's account button. The reader's Aa sheet (`reader/QuickSettings.tsx`) keeps mode, speed, review time, auto-next, palette and text size, and its Mode and Palette sections link to Settings › Reading and Settings › Appearance
- `src/lib/insights/` — pure selectors for `/you`, loaded only by that route: `reading.ts` (totals, streaks, calendar, time of day, modes, pace), `notes.ts` (takeaways by module, saved cards, review picker), `path.ts` (balance too easy / just right / too hard and the comfort, just-right and stretch picks), `useInsights.ts` (the hook; takeaways load per module when asked for)
- `src/lib/catalog.ts` — lookups over the titles index (`data/pathway-titles.generated.ts`): shelves, lesson places, next stop, resume point
- `src/boot/` — `loader.ts`, `core.ts`, `background.ts` (see Loading and offline)

### Routing (src/app/App.tsx)

One `Shell` layout route wraps every screen. No route is gated, and no route transition remounts the page.

- `/` Library, `/m/:moduleId` module, `/m/:moduleId/:lessonId` reader, `/you` (reading stats, notes, flow path), `/settings/*` (the list and its pages), `/privacy`, `/terms`
- Redirects: `/pathway/:m/:level/:lesson`, `/lab/:mode/:m/:lesson`, `/preview/:m/:lesson` go to `/m/:m/:lesson`; `/pathway/:m` to `/m/:m`; `/pathway`, `/dashboard`, `/explore` and other retired paths to `/`; `/profile`, `/saved`, `/review` to `/settings`
- Unknown paths render `screens/NotFound`

### State Management

Two Zustand stores in `src/state/`, progress at `version: 2` and prefs at `version: 1`, each with a `migrate` that reads every older shape (`state/migrate.ts`). Key names and versions live in `state/keys.ts`.

| Store | Key | Purpose |
|-------|-----|---------|
| `useProgress` | `gyanmarg-progress` | completed lessons (one list), XP, level, streak, last read, starred cards, bookmarks, reading log, review dates |
| `usePrefs` | `gyanmarg-user` | name, favourite modules, `reader` (mode, palette, lightPalette, nightAfterSunset, font, fontScale, lineHeight, letterSpacing, measure, ruler, underlineKeyTerms, reduceMotion, quizzes, showXp, showStreak, celebrations, autoNext, endless, wpm, reviewSeconds). The old `theme` reads as a palette (dark Night, light cyanotype, auto Sepia). Presets and `matchPreset` are in `state/presets.ts` |

`gyanmarg-spaced-repetition-v3` has no store any more (flashcards were removed), but existing users still have it. Never clear or rename it; sync and export still carry it. `node scripts/check-migration.mts` proves the old shapes migrate. The prefs store runs every load through `toPrefsData`, because a version 1 key saved before a field existed skips `migrate`.

The reading log (`state/readingLog.ts`) holds one entry per lesson visit: start and end, visible seconds, cards seen, mode, words, finished or not. It keeps the newest 2,000 and sums older visits into tallies by day, module, mode and time of day, so totals stay exact. Export, import and sync union it by visit (`lessonId@startedAt`).

Sync (`src/sync/`) is opt-in from the top bar or the Settings account card, merges by union, updates the stores in place and never reloads the page.

### Analytics

`src/lib/analytics.ts` is off unless the build sets `VITE_ANALYTICS` (`plausible:<script url>|<domain>` or `goatcounter:<count url>`; CI reads the repo variable `VITE_ANALYTICS`). Cookieless. Page views on route change (`Shell.tsx`), `lesson_started`, `lesson_completed`, `share_sent {kind, format, target}`, and `return_day {days_since_first}`. Every event carries `ref`, the first `?ref=` or `utm_source` the browser arrived with (`gyanmarg-ref`).

### Gamification

- 500 XP per level and a daily streak, shown as quiet numbers the reader can hide in Settings
- No modals: nothing may interrupt "next lesson"
- Badges (`src/gamify/`): one typed table `achievements.ts` of pure rules over progress (86 badges, one per readable module with its plate). Earned dates live in `gyanmarg-badges`; they are derived, so the key can be rebuilt. Checked when an end card is reached on a first reading and when You opens. New badges show as one quiet line on the end card. The Badges tab is `/you?tab=badges`
- Sharing (`src/share/`): `openShare(payload)` from `share/open.ts` opens the one sheet (`ShareHost` in `Shell.tsx`). `cards.ts` draws story 1080x1920, post 1080x1080 and link 1200x630 cards as HTML; `draw.ts` turns them into PNG with html-to-image. Facebook and link previews use the static pages in `public/s/<slug>/` from `scripts/gen-share-pages.mjs` (run locally on Node 22.18+, commit the output)
- Invite links (`src/share/invite.ts`): every share carries `inviteUrl(...)`, a `/s/<slug>/index.html?k=&n=&d=&ls=&h=&r=&t=&m=&l=&ref=share-<kind>-<target>` link. The static share page keeps its og image and forwards the query to `/invite`, which opens the starter lesson (or a cliffhanger's own lesson) with a one-line banner from `gapLine` ("Asha is 30 days ahead. Day 1 starts now."). Only a first name (prefs `shareName`, on by default) and numbers ride in the link. Cards print a QR of the link (`qrcode-generator`) and, once the site has its own domain, the short address `/r/<name>`
- Cliffhanger hooks: `src/data/hooks/<moduleId>.json` (`{ lessonId: hook }`, 4,988 written from each lesson's own text), loaded by `lib/hooks.ts`; `node scripts/check-hooks.mts` rejects a hook whose numbers, names or quotes aren't in its lesson or that doesn't end as a question
- Leagues (`src/league/`, server in `infra/polymind-api/src/league.mjs`): weekly, opt-in, signed-in only, up to 30 readers per league, top 5 up and bottom 5 down. XP is worked out on the server from the synced reading log (`lesson-xp.json`, regenerated by `infra/polymind-api/scripts/gen-lesson-xp.mjs`). The League tab is `/you?tab=league`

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

### Image System (plates)

- Covers and level pictures are printed at build time by `scripts/gen-plates.mjs` as two-ink plates: brass on ink for dark, the exact RGB inverse (blue-on-paper cyanotype) for light. Run it after adding art; `--check` fails on a missing plate.
- Sources: `assets/ai-images/modules/` and `assets/ai-images/levels/`, named per module and level id in `scripts/plate-sources.json`. Per-cover crops live in the script.
- Output: `assets/plates/{moduleId}-{dark|light}.webp` (4:5) and `assets/plates/levels/{levelId}-{dark|light}.webp` (3:2), read through `lib/plates.ts` (`coverPlate`) and `lib/levelPlates.ts` (`levelPlate`, falls back to the cover). `vite.config.ts` never inlines plates.

## Adding a New Module (Checklist)

1. **Create** `data/pathways/{module-id}-lessons.ts` — export `PathwayLesson[]` arrays per level
2. **Create** `data/pathways/{module-id}.ts` — import lessons, export `PathwayLevel[]` default
3. **Update** `data/modules.ts` — add module config with `isAvailable: true` (metadata only, no pathway import)
4. **Update** `data/pathway-loader.ts` — add one `'module-id': () => import('./pathways/...')` line to the registry
5. **Run** `node scripts/gen-pathway-index.mts` — regenerates `data/pathway-titles.generated.ts` (what the app reads: level and lesson titles, level descriptions, minutes) and `data/pathway-index.generated.ts` (every summary field, for the scripts); `--check` verifies both match the content and fails on a repeated lesson id or a lesson that swallowed the next one
6. **Run** `node scripts/gen-loader-facts.mts` — regenerates the loader's facts; `--check` fails when they are stale
7. **Create** image files in `assets/ai-images/levels/` and `assets/ai-images/modules/` and name them in `scripts/plate-sources.json`
8. **Run** `node scripts/gen-plates.mjs` and commit the plates

## Utility Scripts (`app/scripts/`)

| Script | Purpose |
|--------|---------|
| `gen-pathway-index.mts` | Writes the titles index and the full index; `--check` for staleness |
| `gen-lesson-books.mts` | Writes `data/lesson-books.generated.ts`: which of its module's books each lesson names (titles, aliases and authors from `scripts/book-authors.json`; one-word or plain-phrase titles count only in *italics* or quotes) and prints coverage; `--check` for staleness. Read through `lib/lessonBooks.ts` |
| `gen-loader-facts.mts` | Writes `data/loader-facts.generated.json` (300 facts, numbers, quotes); `--check` for staleness. Needs Node 22.6+ (type stripping), so run it locally and commit the JSON: CI runs Node 20 and never runs it |
| `gen-precache.mjs` | Run by `npm run build`: `dist/precache.json` and the stamped `dist/sw.js` |
| `check-entry-chunk.mjs` | Fails if the entry chunk imports anything but vendor chunks |
| `check-cards.mts` | Proves splitting lessons into cards loses no text |
| `check-takeaways.mts` | Checks every `keyTakeaway` (end-card pull quote, quote shares, Things to remember). Fails on a takeaway shared with another lesson, a copy of its own overview, or one under 40 characters or cut off mid-sentence. Warns, with word-overlap scores, when a takeaway fits a neighbouring lesson better than its own or copies a neighbour's overview, and on template filler; judged-fine warnings go in its `REVIEWED` list |
| `check-migration.mts` | Proves stored progress from older versions survives, and the reading log through export, import and sync |
| `check-insights.mts` | Proves the `/you` numbers and the flow path against synthetic reading logs |
| `gen-plates.mjs` | Prints cover and level plates for both themes; `--check` for missing ones |
| `check-plates.mjs` | Measures every dark plate: share of the frame the artwork fills (6% to 60%) and how far its centre of mass sits from the middle. `gen-plates.mjs` uses the same rule to retry a plate with the crop moved to the artwork, mid-tones lifted, dark-on-dark art read as distance from its background, or a tighter zoom, and keeps the best attempt |
| `check-viz-reach.mts` | Fails if a registered visualization is unreachable or a reachable one is missing |
| `smoke-routes.cjs` | The browser smoke suite against `vite preview` of a fresh build (`docs/smoke-suite.md`). `--quick` is the core in under a minute: every screen at phone width, each of the 9 reading modes opened, moved and finished from its last card into the next lesson, the share sheet drawing one 1080x1920 PNG, one invite link with its banner, Settings root and one page, one light and one dark palette. No flag is the full suite and the pre-deploy gate (about 2 minutes, every check once): invite cards, every Library view, palettes (Sepia on a dark and a light device, older stored themes, a choice painted before the app script), the You screen (seeded and new, Night at desktop and Sepia on a phone), the settings tree at 1440 and 375, every reading mode read end to end at desktop and finished from its last card on a phone, article auto-next, the feed, quiz checks, the quick settings sheet at both widths (Read twice with `window.__readerTimeScale` shortening its timers), every screen, redirects, a full lesson into the next one, nav, presets, an old store, badges, the League tab against a mocked API, sharing, first run and invite links. Sections run in their own browser contexts, 4 at a time (`--jobs N`), and print in a fixed order. Section flags (`--cards --library --palettes --you --settings --modes --main --gamify --league --share --firstrun --invite`) combine. CI runs the full suite on every pull request that touches `app/**` (`.github/workflows/smoke.yml`, no secrets) and uploads `app/smoke-shots` on failure |
| `gen-seo.mjs` | Writes the `<!-- seo -->` block in `index.html` (description, canonical, og and twitter tags, JSON-LD), `public/robots.txt` and `public/sitemap.xml` from `scripts/site.json` and the titles index; `--check` for staleness. A new domain is one edit to `site.json`, then this script and `gen-share-pages.mjs` |
| `gen-share-pages.mjs` | Writes the static share pages and 1200x630 preview images in `public/s/`; `--check` fails if one is missing |
| `bench-routes.cjs` | Cold-load timing per route on a throttled phone |
| `generate-ai-images.py` | Generate module/level images via Gemini API |
| `compress-images.py` | Batch compress images |
| `convert-to-webp.mjs` | Convert images to WebP |
| `generate-icons.cjs` | Generate PWA icon assets |

## Design System

**Folio** (spec: `docs/superpowers/specs/2026-12-03-polymind-revamp-design.md`, last addendum). Tokens are CSS variables in `src/index.css` (`--pm-*`), one block per palette on `<html data-palette>` (Sepia default, Folio light cyanotype, Night, high contrast dark and light), mapped to Tailwind colours `bg`, `surface`, `surface-2`, `ink`, `head`, `ink-2`, `ink-3`, `rule`, `accent`, `accent-ink`, `danger` (alpha works: `bg-ink/[0.06]`). Four colour roles: `ink` body, `head` headings and bold, `accent` numbers, key terms, links, quote rules and labels, `ink-2` soft meta. `ink-3` is below AA for text: rules and decoration only. Shared classes: `.btn`, `.btn-ghost`, `.icon-btn`, `.row-link` with `.row-title`, `.plate`, `.spine`, `.drop-cap`. No hex colours in components.

**Typography**: Newsreader (self-hosted latin subset in `assets/fonts/`, roman 400 to 500 and italic 400) for the app, the system UI font (`font-sans`) for small controls. Reading text uses the reader's face (Lexend default, Atkinson Hyperlegible or Newsreader, all self-hosted) through `.r-col` (typeface, 19px times `--reader-scale`, line length) and `.r-text` (plus line height and letter spacing). No tracked uppercase.

**Palette**: stored as `reader.palette`. An inline script in `index.html` sets `data-palette`, `data-theme` (dark or light, for plates) and `theme-color` before first paint, including Night after sunset (19:00 to 06:00).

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
