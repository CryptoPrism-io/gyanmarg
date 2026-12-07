# Browser smoke suite

`app/scripts/smoke-routes.cjs` drives Google Chrome through Playwright against `vite preview` of a fresh build and fails on any failed check or page error.

```bash
cd app
npm run build && npx vite preview --port 4173
node scripts/smoke-routes.cjs http://localhost:4173                 # full suite, the pre-deploy gate
node scripts/smoke-routes.cjs http://localhost:4173 --quick         # the core, under a minute
node scripts/smoke-routes.cjs http://localhost:4173 --modes --you   # section flags combine
node scripts/smoke-routes.cjs http://localhost:4173 shots --jobs 2  # screenshots in ./shots, 2 sections at a time
```

CI runs the full suite on every pull request that touches `app/**` or the workflow (`.github/workflows/smoke.yml`). It builds with no secrets, and on failure it uploads `app/smoke-shots` (the screenshots, plus one `failed-<section>-<n>.png` per open page of a section that stopped) and the preview log.

## What `--quick` covers

Six sections, all at phone width (390x844), in under a minute:

| Section | Checks |
|---|---|
| `quick-screens` | Every screen in `SCREENS` (Library, a module, a lesson, Settings, You, Privacy, Terms, two not-found pages, a second module) shows its heading |
| `quick-modes-1`, `quick-modes-2` | Each of the 9 reading modes opens stoic-001. Reels, Book pages, Article, Stories, Focus and Read twice take a few steps and the progress line moves. Speed read flashes words. Listen lays out sentences. Each then reopens at its last card (`?card=`), steps to the end card, records the lesson and opens stoic-002 from Next. The feed scrolls into stoic-002 and records stoic-001 |
| `quick-share` | The quote of the day opens the share sheet, and Save image gives a 1080x1920 story PNG |
| `quick-invite` | A streak invite link lands on the starter lesson with "Asha is 30 days ahead. Day 1 starts now." |
| `quick-settings` | The Settings list shows its 7 rows, and Appearance opens in place of the list |
| `quick-palettes` | A new reader on a light device paints Sepia, and a stored Night paints dark on a dark device |

Every quick section also fails on a page error. `--quick` is a fast check while you work. It does not replace the full suite before a deploy.

## The full suite

No flag runs every section once. Each flag selects a group:

| Flag | Sections |
|---|---|
| `--cards` | `cards`: every invite card kind at story, post and link size through the real draw path |
| `--library` | `library-390`, `library-440`, `library-1440` |
| `--palettes` | `palettes-dark-desktop`, `palettes-light-phone` |
| `--you` | `you-dark-desktop` (Night), `you-light-phone` (Sepia) |
| `--settings` | `settings-desktop`, `settings-phone375`: the settings tree |
| `--modes` | `modes-read-reels-to-stories`, `modes-read-focus-to-twice` (desktop full reads), `modes-flows-desktop` (article auto-next, the feed), `modes-quizzes-desktop`, `modes-skim-phone-1`, `modes-skim-phone-2`, `sheet-desktop`, `sheet-phone` (the quick settings sheet) |
| `--main` | `main-desktop`, `main-phone`: every screen, redirects (desktop), a full lesson into the next one, level and module ends, Continue, nav, You after reading, XP off, presets, search and Reset (desktop), an old store |
| `--gamify` | `gamify-desktop`, `gamify-phone-375` |
| `--league` | `league-desktop`, `league-phone-375` |
| `--share` | `share-desktop`, `share-phone375` (the cards are `--cards` now, not run again) |
| `--firstrun` | `firstrun-desktop`, `firstrun-phone375` |
| `--invite` | `invite-desktop`, `invite-phone375` |

Before this change, the run with no flag left out badges, the League tab, sharing, first run and invite links. They ran only under their own flags. The full run now includes them, so one run with no flag is the whole gate.

## How parallelism works

- One Chrome process. Each section opens its own browser contexts, so storage, cookies, routes, offline mode and downloads never leak between sections. Steps that depend on an earlier step's localStorage stay in order inside one section. For example, `main-*` reads a lesson and then checks Continue, nav and You against that reading.
- `runSections` starts up to `--jobs N` sections at once (default 4). It starts the longest first, using `est`, the measured seconds per section in `SECTIONS`.
- `check()` writes to the running section's buffer through `AsyncLocalStorage`, so the check functions need no extra argument. A section's lines print as one block under `-- name (seconds, start offset)`, in the order the sections are listed. This happens once every section above it has finished. The output reads the same whichever section finishes first.
- `failures` is one counter in the process, which runs on one thread, so the count and the exit code stay exact. A section that throws counts as one failure (`[section] stopped: ...`). The runner then screenshots its open pages and closes its contexts, and the other sections carry on.
- All contexts share one system clipboard, so the share sections take turns through `withClipboard`.
- The last line splits the time into launch, sections and close, and names the five slowest sections.

### Flakes fixed

Running sections side by side loads the machine, which showed three races in the old waits. Each now waits on state, not on time:

1. **A key press before the reel can take it.** The reel adds its key listener in an effect after it mounts. `readToEnd` now first waits for the layout to report its opening card (`layoutReady`: the reader's progress line is above 0). The report and the listener run in the same commit.
2. **A key press between the reel's render and its effects.** The reel's `aria-valuenow` changes when it renders. Its key listener, which holds the current card, is replaced in an effect after that render. A press sent in the gap reaches the old listener, which scrolls to the card already shown, and the press is lost. `readToEnd` used to wait a fixed 450 ms per card. It now waits for the progress line to reach the card. The line moves only after those effects have run.
3. **A wheel over the loader.** `#app-loader` is a fixed overlay that covers the page for at least 1.2 s on every load, because the smoke blocks the service worker. A wheel event goes to the element under the pointer, so it reached the loader and the article never scrolled. The phone skim now waits for the article to mount and for the loader to detach before it wheels. Key presses go to the window, so they were not affected.

## Checks removed or merged

Each check below still runs at least once per full run unless the reason says it was dropped. No behaviour lost its last check.

| Removed or merged | Where it still runs | Reason |
|---|---|---|
| Palettes: Sepia for a new reader on each of the 10 screens, on a dark and a light device, at desktop and phone (40 checks) | Sepia on the Library and in the reader on each device scheme (4 checks). Every screen's heading is still checked at both widths in `main-*` | The palette is set on `<html>` by the inline script and `theme.ts`. Nothing differs per screen, and the reader is the one full-viewport layout |
| Palettes: the whole per-scheme flow at both widths (stored dark, light and auto themes, Night from Settings, early paint, high contrast light, Sepia in the reading sheet: 7 checks x 4) | Once per scheme: the dark device at desktop, the light device on a phone (7 x 2) | Painting does not depend on width. No palette CSS sits under a width media query |
| Palettes: "a lesson in book pages reads to its Next button" (4 runs) | `modes-read-reels-to-stories` reads Book pages end to end at desktop. `modes-skim-phone-1` opens, moves and finishes it on a phone | A repeat of the modes check |
| You screen: Night and Sepia at both widths (4 runs of 19 checks) | Night at desktop, Sepia on a phone (2 runs) | The checks are about data, tabs and the You link, not palette. Both widths and both themes are still covered |
| Modes on a phone: a full read of every mode, plus "the next lesson replaces the last one" for each mode | Desktop reads every mode end to end and checks the replacement. A phone opens each mode, takes a few steps, reopens it at its last card, finishes and opens stoic-002 | The owner's rule: one full read per mode, on desktop. The phone pass adds two checks per mode ("a few steps move the reader on" and "opened at its last card ... steps on to the Next button"), which also cover the `?card=` opening path in every layout |
| Article with auto-next, feed into other modules, a feed post opening at its card, at phone width | Desktop (`modes-flows-desktop`). The phone skim still checks that the feed runs into stoic-002 and records the lesson | Reader logic that does not depend on width |
| Quiz checks on and off, the explanation, "the quiz never blocks Next", at phone width | Desktop (`modes-quizzes-desktop`). On a phone, `sheet-phone` still answers a quiz card in Read twice and runs on to the end card | Quiz visibility is a pref and does not depend on width |
| Redirects at phone width (12 checks) | Desktop (`main-desktop`) | Router only. No route depends on width |
| Settings presets, search, Reset and its confirm, "sync hidden without sign-in", the Appearance preview size, at phone width (about 20 checks) | Desktop (`main-desktop`). At 375, `settings-phone375` still walks every page for 44px targets and no sideways scroll, picks a setup, opens a search result and checks Your data | The logic does not depend on width. The phone layout of every settings page is still checked by the tree |
| `checkSettings`: "Read twice shows speed and review time" and "Reels hides speed and review time and says where they went" | Merged into the settings tree's per-mode check, which already covered speed and review time for all 9 modes. It now also checks the "where they went" note for the 7 unpaced modes (new check, at both widths) | Two checks covered one rule |
| `--share` also ran the invite cards | `--cards` (and the full run) | Cards ran twice in a `--share` run |

Check counts on this build (the full run, PASS plus FAIL lines):

| Run | Checks |
|---|---|
| Before: no flag | 778 (no badges, League, sharing, first run or invite) |
| Before: every check reachable by some flag, counted once | 1,066 |
| After: no flag | 939 (every group) |
| After: `--quick` | 59 |

The 127 fewer checks are the repeats in the table above: palettes −56, You −38, and phone modes, redirects, presets and quizzes −35. The new phone skim and settings-note checks add +2.

## Timings

On a 10-core Apple Silicon Mac, Chrome headless, against `vite preview` of the same build. The before and after runs were on the same build on 7 Dec 2026, with a load average around 9 to 10 from other work on the machine. The sections' own times show it: `main-desktop` took 38 s on a quiet run and 52 s on a loaded one.

| Run | Before | After (`--jobs 4`) |
|---|---|---|
| Full, no flag | 457 s (778 checks, 5 groups missing) | 121 to 147 s over 4 runs (939 checks, every group) (939 checks, every group) |
| Full, plus the 5 groups only flags reached | 660 s (457 + 49 + 19 + 48 + 45 + 42) | same as above |
| `--quick` | n/a | 48 s (59 checks) |
| `--modes` | 282 s (it also ran the palette pass) | 68 s |
| `--you` | 122 s | 6 s |
| `--library` | 21 s | 5 s |
| `--gamify` | 49 s | 8 s |
| `--league` | 19 s | 8 s |
| `--share` | 48 s (cards included) | 10 s |
| `--cards` | 19 s | 10 s |
| `--firstrun` | 45 s | 15 s |
| `--settings` | 48 s | 58 s |
| `--invite` | 42 s | 27 s |
| `--palettes` (new) | (part of no-flag and `--modes`) | 7 s |
| `--main` (new) | (part of no-flag) | 40 s |

The longest sections now set the floor: `modes-read-focus-to-twice` (about 50 s; Focus steps one block at a time and Read twice plays its timers) and `modes-skim-phone-2`. Raising `--jobs` above 4 helps only until those two sections are the only ones left running.
