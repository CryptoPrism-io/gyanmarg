# Polymind revamp design

Date: 2026-12-03. Branch: `fix/perf-ux`. Evidence: `scratchpad/polymind-diag/` (code health, live UX walk with 224 screenshots, code-quality audit).

## Intent

The owner called the app "stupid slow, laggy and not user friendly" and asked for a revamp. His direction, fixed:

- Delete quizzes.
- Friction-free flow and fast access to everything. Stop anything that slows the flow.
- A loader shows fun facts, numbers and quotes while the app loads. Once open, every tap is instant.

## The flow

Open app, loader (facts, numbers, quotes), Library, Module, Reader, next lesson, and so on. Nothing else stands between a reader and the next lesson: no sign-in gate, no paywall, no beta form, no level-up or achievement modals, no dashboard stop.

## Goals

- Cold open to Library under 3 s on a phone over 4G. Every tap after that under 100 ms to first paint, with content already cached.
- Works fully offline after the first visit's background download.
- One reader, one layout wrapper, two stores, four screens.
- Existing users keep all progress. Keys `gyanmarg-progress`, `gyanmarg-user` and `gyanmarg-spaced-repetition-v3` are never renamed or cleared.

## Non-goals

- No new content. No change to lesson text except removing quiz blocks and fixing the 3 swallowed lessons and 31 duplicate ids.
- No payments. The client-only paywall goes. Monetisation is a later, server-enforced project.
- No marketing site inside the app. Landing, science, books, blog, how-to, brand kit and changelog leave the SPA.

## Anti-goals

- A loader that blocks for the full 25 MB. The loader waits for the core set only. The rest downloads in the background.
- Losing a user's completed lessons, XP or streak.
- Sync that overwrites cloud progress with an empty local copy.

## Decisions

These are calls I made from the evidence. The owner may override any of them.

1. **Reader.** ReelsCardStack's scroll-snap shell (live, rated 7/10) plus ReelReader's richer slide types (image, quote, table), with one lesson-to-cards parser and one markdown renderer. ReelReader, TinderCardStack, TinderCard and SwipeableLesson are deleted.
2. **Screens.** `/` Library (module grid, "continue" row, search). `/m/:moduleId` Module (levels and lessons). `/m/:moduleId/:lessonId` Reader with next lesson inline. `/settings` (theme, optional sign-in, export). `/privacy`, `/terms`. Old URLs (`/pathway/...`, `/dashboard`, `/profile`, `/explore`, `/lab/*`, `/preview/*`) redirect to the nearest new screen.
3. **Deleted.** Flashcards and review UI and data, Explore and its 72 visualizations, Challenges, Lab, Preview, the gates, the celebration modals, leaderboard and fake users, Landing and marketing pages, Dashboard, VisualLab, dead barrel-hidden components, 96 MB of orphan images.
4. **Gamification.** XP and streak stay as quiet numbers in the Library header and the Reader's end card. No modals.
5. **State.** Two Zustand stores: `progress` (key `gyanmarg-progress`) and `prefs` (key `gyanmarg-user`). Each has `version: 1` and a `migrate` that unions the two existing completed-lesson arrays. Key names live in one `keys.ts`.
6. **Sync.** Optional Google sign-in from Settings. Merge by union on every sync, never replace. Never `window.location.reload()`. No notification prompt.
7. **Content loading.** The build emits one JSON file per level, not one TS chunk per module. A small titles-only index loads with the shell.
8. **Loader and prefetch.** The inline `#app-loader` in `index.html` rotates real facts, counts ("76 modules", lesson count from the index) and quotes from `data/quotes.ts`. It stays until the shell, the index and the module cover images are ready. Then, on idle: the last-read module, then everything else, cached by the service worker. In the Reader: the next lesson and its image are always prefetched.
9. **Theme.** Dark only until light is finished properly.
10. **Analytics.** Plausible only, because its host is the owner's. GA4 and Razorpay checkout scripts are removed from `index.html`.

## Approaches considered

- **Patch in place.** Fix the bugs found, keep the screens. Rejected because the core path has two of everything and the friction is wired into the open-lesson handler. Patching keeps the 68.7k lines.
- **Rewrite from scratch in a new app.** Rejected because the content, types, loader, reader shell and store shapes are good and carry user data.
- **Subtract, then rebuild the core in place (chosen).** Delete first, so the rebuild starts from a small base. Then rewrite the four screens on the kept parts.

## Phases

Each phase ends green (`tsc -b`, `npm run build`, smoke test) and measured with `scripts/bench-routes.cjs`.

1. **Subtract.** Delete everything in decision 3. Add redirects. Keep the current Library, Module and Reader working.
2. **Strip quizzes and fix content.** Script removes `quiz:` blocks and `type: 'quiz'` lessons, fixes the swallowed and duplicate ids, and regenerates the index.
3. **Core rebuild.** App shell, the four screens, the merged reader, the two stores with migrate, the sync fix.
4. **Loader, per-level data and prefetch.** Fun-fact loader, per-level JSON, service-worker precache, idle prefetch.
5. **Verify.** Bench all routes. Run a live walk-through on desktop and phone. Get a blind jury score.

## Left to the builder

Visual styling inside the existing dark gold brand (`gyanmarg-brand` skill). Exact skeleton shapes. Exact redirect targets for minor old routes.

## Addendum, 3 Dec: reading modes and reader choices

The owner picked these from ten live mockups (`~/polymind-reader-modes/index.html`). The reader offers each as a choice in Settings.

- **Modes:** Reels (default), Book pages, One long article, Endless feed, Stories, Focus, Listen, Speed read. Not built: Key ideas, Chat tutor.
- **Defaults:** quiz checks off, XP and streak on, celebrations off, auto-next on, endless on, text size 105%.
- **Quizzes return as an option.** They are restored from git history (`bea7c8c^`) into a separate per-module quiz file that loads only when the reader turns quiz checks on. Lesson content stays quiz-free.
- **Endless.** When a module ends, the reader continues into a related module, chosen from the same category first, then from modules the reader has started.
- **Goal.** Keep people reading: every mode ends by flowing into the next lesson, never at a dead end.

## Addendum, 3 Dec: visual direction is Folio, with an inverse light mode

The owner picked direction A, Folio (`~/polymind-design-directions/a-folio.html`): modules as cloth-bound spines sized by lesson count, every cover a brass-on-ink plate, a desktop reader laid out as a book spread, Newsreader plus the system font, gold becomes brass. The "You" dashboard (reading, things to remember, your path) is part of the build.

Light mode is the literal inverse of dark, by the owner's direction. Covers are inverted, so brass-on-ink plates become blue-on-paper cyanotype prints, and the palette is the RGB inverse of the dark tokens:

| Token | Dark | Light (inverse) |
|---|---|---|
| bg | #17140F | #E8EBF0 |
| surface | #1F1B15 | #E0E4EA |
| text | #EAE2D2 | #151D2D |
| text-2 | #A79C88 | #586377 |
| rule | #3A3328 | #C5CCD7 |
| accent | #C9A15E | #365EA1 |
| cloth-1 | #5A2622 | #A5D9DD |
| cloth-2 | #223D30 | #DDC2CF |
| cloth-3 | #222C43 | #DDD3BC |
| cloth-4 | #6E5121 | #91AEDE |
| cloth-5 | #2E2C29 | #D1D3D6 |

Contrast on bg, light mode: text 14.1:1, text-2 5.1:1, accent 5.4:1 (all pass AA). Theme follows the OS by default with a Light / Auto / Dark choice in Settings and the quick sheet.
