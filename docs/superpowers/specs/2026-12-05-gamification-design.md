# Gamification: badges, share cards, weekly leagues

Date: 2026-12-05. Branch: `feat/gamification` (integration). Report the owner approved: `~/polymind-gamification/index.html`.

## Intent

The owner wants XP, badges, a leaderboard, and sharing to Instagram, WhatsApp and Facebook, with share images that look amazing. He approved leagues and one new npm package (`html-to-image`) for drawing the images.

Sources, reused as patterns and not installed: trophyso/ui (MIT, component designs), ActiDoo/gamification-engine (MIT, achievement and leaderboard model), fvergaracl/GAME (Apache 2.0, fair scoring; later release).

## Rules that stay (from CLAUDE.md)

- No modals and nothing that interrupts "next lesson". A new badge is one quiet line on the end card, with a Share button. The full moment shows only when the reader turned celebrations on, and still never blocks the next stop.
- XP and streak stay quiet numbers the reader can hide.
- No dummy data. Leaderboards show only real, opted-in readers. An empty league says so.
- Folio tokens only, no hex in components, square corners, no tracked uppercase, Newsreader plus `font-sans`.
- Never rename or clear a `gyanmarg-*` key. New persisted state uses a new key.
- The entry chunk stays vendor-only (`check-entry-chunk`). Gamification code loads lazily.

## Parts and owners

| Part | Owns | Must not edit |
|---|---|---|
| A. Badges | `src/gamify/**`, a Badges section on `/you` (a 4th tab "Badges"), the badge line in `reader/EndCard.tsx` | share, league, infra |
| B. Share | `src/share/**` (except `types.ts` and `open.ts`, which are the contract), `ShareHost` mounted once in `app/Shell.tsx`, a Share button on saved cards in RememberTab and on quote of the day, a "Share your week" action on ReadingTab, static Facebook pages under `public/s/`, `package.json` (`html-to-image`, exact pinned version) | gamify, league, infra |
| C. League server | `infra/polymind-api/**` | `app/**` except reading `app/src/league/types.ts` and the pathway index |
| D. League client | `src/league/**` (except `types.ts`), a 5th tab "League" on `/you` | gamify, share internals, infra |

`src/screens/You.tsx` is touched by A and D. Each adds one entry to `TABS`; the merge keeps both.

## Contracts (committed before any agent starts)

- `app/src/share/types.ts`: `SharePayload` = badge | week | quote | league. Every payload carries what its card draws.
- `app/src/share/open.ts`: `openShare(payload)` opens the single share sheet.
- `app/src/league/types.ts`: `LeagueView`, `LeagueMember`, `JoinLeague`, `TIERS`, and the routes `GET|PUT|DELETE /leagues/me`.

## Badges (A)

- One typed table `src/gamify/achievements.ts`. Each badge: id, name, description, icon (lucide component or `plate` for module badges), and a pure rule `(ctx) => { progress, goal }` over `ProgressData` plus the titles index.
- Set: First page (1 lesson), streaks 3/7/30/100, lessons 10/100/500, a "Finished <module>" badge per available module (its plate is the art), Polymath (lessons in 5 categories), Night owl (10 lessons visited after 22:00), Early light (10 before 07:00), Quick eye (a Speed read session at 350+ wpm), Second look (25 lessons in Read twice), Keeper (10 Review 5 rounds, from `reviewedAt`), Stretch (later release, leave out).
- Earned dates in a new persisted key `gyanmarg-badges` (`{ earnedAt: Record<id, iso> }`), filled when a rule first passes. Rules are derived from progress, so the key can be rebuilt; it only remembers when.
- Badge shelf: square seals in Folio, locked ones dimmed with progress ("34 of 100").

## Share (B)

- Cards drawn as hidden DOM at their real size, then PNG via `html-to-image`. Story 1080x1920, post 1080x1080, link 1200x630. Fonts must be embedded and loaded before drawing.
- Look: the approved mockups in the report (brass seal around the module plate in Night, week chart in Sepia, quote in cyanotype with the plate fading in, league podium in Night). Adapt to app rules: no tracked uppercase, square corners.
- Sheet: square panel from the bottom (phone) or centred (desktop), format choice, then Instagram, WhatsApp, Facebook, Save, Copy link. Phones with `navigator.canShare({ files })` share the PNG through the OS sheet (that's how Instagram works). WhatsApp fallback `https://wa.me/?text=`. Facebook on desktop: `https://www.facebook.com/sharer/sharer.php?u=<page>` where `<page>` is a static share page.
- Static share pages: `public/s/<slug>/index.html` with `og:image` (1200x630 JPEG) and a redirect into the app, for each module badge and for the generic "Read with me". Images rendered once with Playwright and committed. Exclude `/s/` from `precache.json`.

## Leagues (C server, D client)

- Opt-in, signed-in readers only. The shown name is chosen at join (default first name plus surname initial), 2 to 24 characters, trimmed, no URLs.
- Week = ISO week, Monday 00:00 UTC. Leagues of up to 30 at the same tier. Top 5 move up a tier, bottom 5 move down, at the week boundary.
- XP is worked out on the server only: lessons whose first completed reading-log session falls in the week, times that lesson's `xpReward` from the pathway index (a generated `lesson-xp.json` inside the Lambda package), capped at 1,500 XP per UTC day. The client's own XP number is never trusted.
- The score updates whenever the reader's doc is written through the existing `PATCH|POST /users/me`, and on `GET /leagues/me`.
- No scheduled job. Week rollover is lazy and idempotent: the first league request of a new week settles last week's result for that reader from the stored final ranks and places them in a league for the new week.
- New DynamoDB table `polymind-leagues`, retained and point-in-time recovery on, like the users table. CORS adds DELETE.
- Leaving deletes the reader's league entries.

## Not in this release

Fair XP bonuses, reminders (Web Push), dynamic per-user Facebook images.

## Verification

Every part: `npx tsc -b`, `npm run build`, the existing gates, and new smoke steps in `scripts/smoke-routes.cjs` (a `--gamify` subset). Server: `npm test` in `infra/polymind-api` with new tests for XP, the daily cap, rollover, promotion and leaving. Nothing is pushed or deployed by agents.
