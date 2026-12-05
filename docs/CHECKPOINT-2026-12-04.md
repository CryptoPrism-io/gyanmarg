# Polymind checkpoint, 4 December 2026

Polymind (repo `CryptoPrism-io/gyanmarg`, app in `app/`) went from a slow, cluttered prototype to a fast, calm reading app in two days, 3 and 4 December 2026. Seven pull requests shipped to production. This file records what changed, the evidence for it, the decisions behind it, and what is still open, so the next session can start from here.

- **Live:** https://d38xyhaonwcjz3.cloudfront.net (S3 + CloudFront; `ai-polymind.web.app` only redirects there)
- **Master at checkpoint:** `42c3e3b` (merge of PR #35)
- **Since `1441008` (start of work):** 91 commits; `app/src` 2,263 files changed, +52,225 / −193,004 lines
- **Deploy:** a push to `master` touching `app/**` or the workflow runs `.github/workflows/deploy.yml`. PRs are opened from feature branches and merged only when the owner says so.

## Shipped, in order

| PR | Merged (UTC) | What it did |
|---|---|---|
| #29 | 3 Dec 05:02 | Revamp: per-module lesson loading, lossless card splitting, 8 reading modes, fun-fact loader, offline download, gates and dead features removed |
| #30 | 3 Dec 07:50 | Folio design, inverse "cyanotype" light mode, Aa quick settings, Read twice, reading log and the You dashboard |
| #31 | 3 Dec 08:05 | Library face-out cover on hover; light/dark switch in the header |
| #32 | 3 Dec 13:58 | Five reading palettes, reading aids, Settings v2, navigation v2, Library views, "Draws on" source books, better Listen voice, loader Reload fallback |
| #33 | 4 Dec 03:50 | Installed app (PWA): top bars clear of the iPhone status bar |
| #34 | 4 Dec 05:06 | Square corners everywhere |
| #35 | 5 Dec | Feed records lessons a fast scroll carries past the screen |

## Speed

Measured on a throttled phone (Fast 4G, 4x CPU, median of 3) with `app/scripts/bench-routes.cjs`.

| Screen | Before (1 Dec) | After |
|---|---|---|
| Open a lesson | 14,514 KB, LCP 14.0 s | about 0.6–0.7 MB, LCP about 1.0–1.3 s |
| Library | 14,502 KB, LCP 10.5 s | about 0.6 MB, LCP about 0.3–0.7 s |
| Profile / Settings | 12,942 KB, LCP 10.4 s | about 0.5 MB, LCP about 0.3 s |
| App entry chunk | — | 35 KB, vendor-only imports (`check-entry-chunk`) |

Causes found and fixed:
- `modules.ts` statically imported all 76 pathways (about 26 MB of lesson text). Lessons now load per module through `data/pathway-loader.ts`, with a titles-only index (`data/pathway-titles.generated.ts`).
- A 3.9 MB Material Symbols font loaded for 15 icons. It was replaced by lucide icons.
- Four font families (about 2.3 MB) were cut to Newsreader plus the chosen reading face (Lexend or Atkinson), self-hosted latin subsets.
- After the loader closes, the service worker downloads the rest of the build (precache list from `scripts/gen-precache.mjs`). The whole app works offline after the first visit (30 of 30 offline screens passed).

## Content correctness

- **Lossless cards.** The old splitter dropped blank lines and cut at every `.`, so list numbers like "5." ended cards. 2,759 of 5,529 lessons lost text (347,570 characters). `lib/lessonCards.ts` splits by markdown block, and `scripts/check-cards.mts` proves 0 characters are lost across all 5,397 lessons.
- **Lessons fixed.** 3 lessons that had swallowed their neighbours were restored. 31 duplicate lesson ids were made unique. `gen-pathway-index --check` guards both.
- **Quizzes.** 3,696 quiz blocks and 127 empty quiz lessons were removed from lesson text. 3,604 quizzes were restored as optional per-module data (`data/quizzes/*.json`), off by default. Options are shuffled with the lesson id as seed, because the source favoured the longest option (77%) and almost never D (1.7%).
- **Source books.** The lessons are not credited summaries of any book. The books are inspiration, linked by similarity only. `scripts/gen-lesson-books.mts` shows a book on a lesson when the lesson's text mentions it by title, alias or author (814 of 5,363 lessons); otherwise the module's related books show. The UI says "Draws on", never "summarised from" or "source". There is nothing to raise here.

## Product and design

- **Flow.** Fun-fact loader, then Library, Module, Reader, next lesson. No sign-in wall, paywall, beta form or celebration modals. Every lesson is open.
- **Reading modes (9).** Reels, Book pages, One long article, Endless feed, Stories, Focus, Listen, Speed read, Read twice (speed-read a card, then hold the full text a few seconds).
- **Aa quick sheet.** Mode, text size, palette and auto-next, without leaving the lesson. Keys: s, Esc, [ ], - =.
- **Folio design.** A private-library idea: cloth spines, title pages, two-ink printed plates (brass on ink, or blue-on-paper cyanotype in light palettes), Newsreader. Blind jury score went from 6.1 to 7.0.
- **Palettes.** Sepia (default), Folio Light (cyanotype), Night (the dark palette), High contrast light and High contrast dark. Four colour roles: body / heading and bold / accent / soft. Contrast was measured from the built CSS: body 8.1:1 (Night) to 17.8:1 (High contrast light).
- **Reading aids.** Lexend (default), Atkinson Hyperlegible or Newsreader. Text size (19 px base), line height 1.75, letter spacing, line width (66ch), reading ruler (line or focus), underlined key terms, reduce motion, Night after sunset.
- **Settings v2.** Six presets first (Polymind default, Calm reader, Speed reader, Low vision, Night reading, Dyslexia-friendly), then a searchable index of five groups, with a live lesson preview. Reset sits in a danger zone. Every setting is one row in `screens/settings/registry.tsx`.
- **Navigation v2.** On phones, a bottom tab bar (Library, Continue, Search, You). On desktop, a labelled top bar with Continue reading. In the reader, a bar with "‹ Module", lesson title, Lesson N of M, Aa, close and a progress line.
- **Library views.** Reading now at the top, then List (default on phones), Grid, Shelves, Stack or Spines (default on desktop). Filters: All, In progress, Finished. Quote of the day. On desktop, a face-out cover follows the hovered spine.
- **You dashboard (`/you`).** Reading stats, a 12-week calendar, review notes (takeaways) with Review 5, saved cards, and a flow path (too easy / just right / too hard, with comfort, just-right and stretch picks). It runs on a reading log in the progress store (v2).
- **Plates.** `scripts/gen-plates.mjs` prints 76 covers and 668 level pictures for both palettes, centring the artwork. Failing plates went from 195 to 16, and `check-plates.mjs` measures fill and centring. Hero plates have no border.
- **Square corners.** Every `rounded-*` utility resolves to 0 through the Tailwind theme.
- **Installed app.** Safe-area padding at the top. iOS status bar style is `default`.
- **Listen.** Ranks the device's voices and skips novelty voices; there is a voice picker.
- **Loader.** After 15 s with no app it shows "Taking longer than usual. Reload".

## Data safety

- Progress store v2 and prefs v1 each have a `migrate`. Old `gyanmarg-*` keys are never renamed or cleared, including `gyanmarg-spaced-repetition-v3`. `scripts/check-migration.mts` covers old shapes, export/import, sync merge and theme-to-palette mapping (Dark to Night, Light to Folio Light, Auto to Sepia).
- Sync is opt-in. It merges by union and never replaces cloud progress with an emptier copy.
- An upgrade test served the live build and then the new build on the same origin: no white screen, progress and stars kept, old caches cleaned.

## Quality gates (run before every release)

From `app/`: `npx tsc -b`, `npm run build` (runs `gen-precache`), then:
- `node scripts/check-cards.mts`
- `node scripts/gen-pathway-index.mts --check`
- `node scripts/gen-plates.mjs --check` and `node scripts/check-plates.mjs`
- `node scripts/check-viz-reach.mts`
- `node scripts/check-migration.mts`
- `node scripts/check-insights.mts`
- `node scripts/gen-lesson-books.mts --check`
- `node scripts/check-entry-chunk.mjs`
- `node scripts/smoke-routes.cjs http://localhost:<port>` against `npx vite preview`. This is about 516 steps across both widths, every palette, screen, mode and setting. Use `--modes`, `--you` or `--library` for subsets.

Last full run (5 Dec): 516 of 516.

## Decisions taken (and by whom)

- The owner set the direction: friction-free, fast, keep people reading forever, quizzes optional, fun-fact loader, picks from HTML demos.
- The owner chose: Folio design, the inverse light mode, the 8 reading modes plus Read twice, the five palettes (Folio Dark retired), Lexend as the default face, Settings layout "presets first plus index and search", the phone Library views, source books, and square corners.
- Delegated to me: navigation option B (phone tabs), the Calm and Speed preset contents (from the owner's own setups), and List as the most accessible phone default.

## Open items

1. **Feed check fixed (5 Dec, PR #35, live).** It was a real app bug, not a flaky test. A fast scroll skipped the 1px end-of-lesson marker, so lessons went unrecorded. Smoke now passes 516 of 516.
2. **Analytics is parked.** The Plausible server (cp-consolidated) has been stopped since 2 Nov. No visits are counted.
3. **Voice narration is parked** (owner: not P1).
   - The research picked Kokoro-82M (Apache 2.0, word timestamps, pronunciation lexicon). Voices: af_heart (US) and bf_emma (UK); hf_alpha is an Indian-timbre experiment.
   - Pilot page: `~/polymind-ui-choices/voices.html`. Kokoro measured 6x real time on the Mac with WER 0.1–1.0%.
   - The full library is about 706 h of audio. It needs the Predator PC (GPU), not the Mac: the Mac disk is 97% full and a run would take about 118 h of CPU.
4. **Rollback.** Do not redeploy an older master. Old builds do not know the new prefs (for example reader mode `twice`). Ship a forward fix instead.
5. **Small known gaps.** On browsers before Safari 16.2, `color-mix()` colours are missing. Lexend has no italic. Sync re-uploads the whole reading log.

## Where things live

- **Design docs:** `docs/superpowers/specs/2026-12-03-polymind-revamp-design.md` (with addenda) and `docs/superpowers/plans/2026-12-03-lazy-pathways.md`. Project guide: `CLAUDE.md`.
- **Owner-facing demos (local, not in the repo):** `~/polymind-ui-choices/` (index, nav, reading, settings, phone-library, voices, BUILD-CONTRACT.md, picks-*.md), `~/polymind-design-directions/` (Folio, Quiet, Atlas), `~/polymind-reader-modes/`.
- **Folio design guide prompt:** the copy in the session scratchpad is temporary. Save it as `docs/design/folio.md` if it should last.
- **Memory:** `project-polymind-fix.md` in the Claude memory folder.
