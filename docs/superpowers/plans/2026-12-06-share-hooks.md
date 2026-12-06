# Share hooks Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Share cards that make the sharer feel ahead and pull the viewer in: brag-and-gap cards, cliffhanger quote cards, a QR way in, and invite links that open a lesson with a "N days ahead" banner.

**Architecture:** One invite model (`src/share/invite.ts`) builds and parses invite links that ride the existing static share pages, which forward their query string to a new `/invite` route. Cards (`src/share/cards.ts`) gain an `invite` block (QR, optional printed address) and two new layouts. Hooks are a generated per-module data file loaded lazily, guarded by a checker script.

**Tech Stack:** React 19, TypeScript strict, Vite 7, Zustand, html-to-image 1.11.13. One new dependency allowed: `qrcode-generator` (MIT), exact pinned version.

**Spec:** `docs/superpowers/specs/2026-12-06-share-hooks-design.md`

## Global Constraints

- No fake numbers or urgency: every figure comes from the sharer's stored progress or the content index.
- Gap lines name the sharer's lead and never insult the viewer.
- Links carry only a first name (first word of prefs `name` or the Google display name) and numbers; never email, surname or uid.
- No sign-in, install prompt or survey before the invite's lesson opens.
- Folio tokens, square corners, no tracked uppercase, no modals; nothing interrupts "next lesson"; entry chunk vendor-only.
- Site address from `app/scripts/site.json` (and `SITE` in `src/share/meta.ts`, which must read the same value); printed address only when the site is not a `cloudfront.net` host.

## Review Focus

1. A first name with spaces, accents, emoji or 40 characters: invite link encodes it, banner shows at most the first word, trimmed to 20 characters, HTML-safe.
2. An invite whose numbers are missing, zero, negative or not numbers: banner falls back to "Yogesh sent you this lesson." (or "Someone sent you this lesson."), never "NaN days" or "0 days ahead".
3. An invite pointing at a lesson or module that no longer exists: opens the starter lesson with the banner.
4. A reader who already has progress opens an invite: same lesson, banner without "Day 1".
5. Sharing offline: the card with QR still draws, Copy link still works.

---

### Task 1: Invite links and the landing (owner: agent "invite")

**Files:**
- Create: `app/src/share/invite.ts`, `app/src/screens/Invite.tsx`, `app/src/reader/InviteBanner.tsx`
- Modify: `app/src/app/App.tsx` (route `/invite`), `app/src/screens/Reader.tsx` (render banner), `app/scripts/gen-share-pages.mjs` (forward `location.search` and `location.hash` to `/invite` when a query is present, else keep today's target), `app/src/share/meta.ts` (`SITE` from site.json value via a build-time import or a shared constant), `app/src/lib/analytics.ts` callers (events)

**Interfaces (Produces):**
```ts
export type InviteKind = 'badge' | 'streak' | 'week' | 'league' | 'quote';
export interface InviteFacts { days?: number; lessons?: number; hours?: number; rank?: number; tier?: string; module?: string }
export interface Invite { kind: InviteKind; name: string | null; facts: InviteFacts; moduleId?: string; lessonId?: string; ref: string }
export function inviteUrl(i: Invite): string;        // absolute, on /s/<slug>/?…  (slug: finished-<moduleId> when moduleId readable, else read)
export function parseInvite(search: string): Invite | null;
export function gapLine(i: Invite, returning: boolean): string; // "Yogesh is 30 days ahead. Day 1 starts now." etc.
```
Query keys: `k` kind, `n` name, `d` days, `ls` lessons, `h` hours, `r` rank, `t` tier, `m` module, `l` lesson, `ref`.

- [ ] Smoke subset `--invite` (1440 and 375): opening `/s/read/?k=streak&n=Asha&d=30&ref=share-streak-whatsapp` lands on the starter lesson (`wb-5`) with banner text "Asha is 30 days ahead. Day 1 starts now."; `/s/finished-stoicism/?k=quote&l=stoic-003&n=Asha` lands on `stoic-003` card 0 with "Asha sent you this idea. The answer is a few cards in."; each Review Focus case 1–4 asserts its expected banner; the banner is dismissible and never covers lesson text; old `/s/finished-stoicism/index.html` without a query still lands on `/m/stoicism`; no page errors.
- [ ] Run it, see it fail.
- [ ] Implement. `analytics.track('invite_opened', { kind })` on landing and `invite_lesson_finished` when that lesson completes.
- [ ] Run `--invite`, then `node scripts/gen-share-pages.mjs` and `--check`.
- [ ] Commit.

### Task 2: Cards with the way in, brag-and-gap and cliffhanger layouts (owner: agent "cards")

**Files:**
- Modify: `app/src/share/types.ts` (add optional `lessonId` and `hook` to `QuoteShare`; add optional `streakDays` to `BadgeShare`), `app/src/share/cards.ts`, `app/src/share/draw.ts` if needed, `app/package.json` (`qrcode-generator`, pinned)

**Interfaces:**
- Consumes: `inviteUrl` (Task 1) through a new card argument, not an import inside cards.ts, so `scripts/gen-share-pages.mjs` keeps importing cards.ts with no app dependencies.
- Produces: `cardHtml(subject, format, plates, date, invite?: { url: string; address?: string; name: string | null })`.

- [ ] Card render test via `--share` additions: for badge, week, league, streak-badge and quote-with-hook at story, post and link sizes, the PNG has the right size and the DOM before drawing contains a QR `svg` and (with a non-cloudfront site) the printed address; brag cards show the win, proof, gap line ("<name> is N days ahead." or "A Polymind reader is N days ahead." when name is null) and "Start yours in 3 minutes." with minutes from the starter lesson; quote with `hook` shows the hook and "The answer: N minutes on Polymind"; quote without `hook` shows today's full-quote layout plus the QR.
- [ ] Run, see fail; implement in Folio style (match the shipped cards); run; save every kind × format to `/Users/yogeshsahu/polymind-gamification/cards-v2/` and look at each.
- [ ] Commit.

### Task 3: The sheet: name switch, Tease or Full, lesson ids (owner: agent "invite", after Task 1)

**Files:**
- Modify: `app/src/share/ShareSheet.tsx`, `app/src/share/meta.ts`, `app/src/state/prefs.ts` + `app/src/state/migrate.ts` (prefs: `shareName: boolean`, default true; keep `name`), `app/src/screens/you/RememberTab.tsx` and `app/src/reader/EndCard.tsx` (pass `lessonId`), `app/src/gamify/store.ts` (streak badges pass `streakDays`)

- [ ] Smoke in `--share`: the sheet shows "Your first name is in this link." beside a switch that is on by default; turning it off removes `n=` from Copy link and the name from the card, and is remembered on the next open; with no name stored the sheet asks once and stores it; a quote with a hook offers Tease (default) and Full quote; one without offers only Full quote; Copy link equals `inviteUrl(...)` with `ref=share-<kind>-copy`; `check-migration` passes with `shareName` defaulting to true for old prefs.
- [ ] Run, fail, implement, run, commit.

### Task 4: Hooks data and the checker (owner: agents "hooks-1..N", in parallel with Tasks 1–3)

**Files:**
- Create: `app/src/data/hooks/<moduleId>.json` (`{ "<lessonId>": "<hook>" }`), `app/src/lib/hooks.ts` (`loadHooks(moduleId): Promise<Record<string,string>>`, lazy like `lib/quizzes.ts`), `app/scripts/check-hooks.mts`

- [ ] `check-hooks.mts` rejects a hook when: it is over 140 characters or under 20; it contains a number, a capitalised name or a quoted phrase that does not appear in that lesson's text (case-insensitive); it states an answer instead of posing a question or half-idea (must end with `?` or `…`); the lesson has no takeaway. Prints per-module pass/fail counts and exits non-zero on any failure.
- [ ] Hooks written for every lesson with a takeaway in readable modules, from that lesson's own text only (agents read each lesson). A hook the agent can't make answerable from the lesson is left out (that lesson falls back to Full quote).
- [ ] `node scripts/check-hooks.mts` passes; write a random 50-hook sample with their lesson takeaways to `docs/week1/hook-sample.md` for the owner's read.
- [ ] Commit per batch of modules.

### Task 5: Integrate, verify, document (lead)

- [ ] Merge Tasks 1–4 on `feat/share-hooks`; `npx tsc -b`, `npm run build`, `check-entry-chunk`, `check-migration`, `check-hooks`, `gen-share-pages --check`, `gen-seo --check`; smoke `--invite --share --gamify --league --firstrun` and the full run.
- [ ] Update CLAUDE.md (invite links, hooks, new scripts and smoke flags).
- [ ] Owner reviews `cards-v2/` and the hook sample before any deploy.
