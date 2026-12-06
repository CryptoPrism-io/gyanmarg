# Share cards that pull people in

Date: 2026-12-06. Status: design for approval. Builds on the share system shipped in PR #37 (`app/src/share/`) and the static share pages (`app/public/s/`, `scripts/gen-share-pages.mjs`).

## Intent

Today's share cards look good but bring nobody in: the image carries no address, the link lands on the Library rather than the idea, and badge, league and week cards talk only about the sharer.

The owner wants two feelings on every card:

- **The sharer feels ahead.** The card states something true about them that most people can't claim, so posting it feels like showing an achievement, not an ad.
- **The viewer feels left behind.** They see how far ahead the sharer is and how small the first step is, and one tap starts them.

The race is a feeling only: no account pairing, no head-to-head tracking (owner's choice, 6 Dec). Approaches chosen: **A, brag-and-gap cards** for badge, week, league and streak shares, and **C, cliffhanger cards** for quotes and ideas.

## Goals

- Every card carries a way in that works without a tap: a printed short address and a QR code on the image itself (Instagram stories can't carry a link otherwise).
- Every link opens a lesson within one tap, never the Library, and greets the newcomer with the gap ("Yogesh is 30 days ahead. Day 1 starts now.").
- Sharers feel proud: the card leads with their real win, big.
- Each card says how small the start is: "3 minutes", taken from the real starter lesson's length.
- Shares are countable per card type and per channel once analytics is on (`?ref=` per card kind and target).

## Non-goals

- No real race: no linking the two people, no shared leaderboard, no notifications to the sharer.
- No percentiles ("top 4%") yet. Too few readers sync for them to mean anything. A later release, once a few thousand readers sync.
- No server-generated per-person preview images for Facebook. Link previews stay the static per-module images; the gap message lives on the image the sharer posts and on the landing banner.
- No change to how readers earn XP, streaks or badges.

## Anti-goals (failure even if it works)

- **Fake numbers or fake urgency.** Every figure on a card comes from the sharer's own stored progress or from the content index. No invented comparisons, no "only today", no countdowns. (House rule from the launch plan.)
- **Shame aimed at the viewer.** The gap line names the sharer's lead, never insults the viewer ("You're falling behind, loser" is out; "Yogesh is 30 days ahead. Start yours." is in).
- **Leaking personal data.** The link carries only a first name the sharer approved and a few numbers. Never an email, surname or account id.
- **A wall for the newcomer.** No sign-in, install prompt or survey before the first lesson opens.
- **A cheap look.** The cards keep the printed-bookplate Folio style; hooks are typeset, not stickers.

## Constraints

- Static site on S3 + CloudFront, Lambda API exists but this design needs none of it.
- No domain yet. The printed address must work on the CloudFront URL today and switch to the domain with the `app/scripts/site.json` edit already in place.
- Entry chunk stays vendor-only; share code loads lazily (it already does).
- CLAUDE.md rules: Folio tokens, square corners, no tracked uppercase, no modals, nothing interrupts "next lesson".

## Approaches considered

- **A. Brag-and-gap cards (chosen).** Rework badge, week, league and a new streak card around: the sharer's win, the gap, the small start, the way in. Numbers come from the device. Ships without server work.
- **B. Real percentiles (later).** Server ranks the sharer among synced readers. Strongest status, but hollow with today's dozen readers and needs sign-in. Deferred.
- **C. Cliffhanger cards (chosen, for quotes).** A quote or idea card shows half an idea as a question; the link opens the lesson that answers it. Curiosity for people who don't care about streaks.

## The design

### 1. The way in, on every card

- **Printed address:** a short path on the site address, e.g. `<domain>/r/yogesh` once the domain exists. Until then the CloudFront address is too long to type, so the card leads with the QR and prints no address; the address line appears automatically after the `app/scripts/site.json` switch.
- **QR code:** small, bottom corner, in the card's ink colour on its paper, with a quiet zone. Generated on the device.
- **Link shape (owner-facing name: the invite link), my call after review:** invites go through the existing static share pages so Facebook and WhatsApp keep their per-module preview images. Brag-and-gap: `/s/<slug>/?n=<first name>&<facts>&ref=share-<kind>-<target>`, where `<slug>` is `finished-<moduleId>` for a module badge and `read` otherwise. Cliffhanger: `/s/finished-<moduleId>/?l=<lessonId>&n=…&ref=…`. The static page forwards to the app keeping the query string; a new app route `/invite` reads it and opens the lesson with the banner. The old `/s/` links keep working (they simply carry no query). The printed short address `/r/<name>` arrives with the domain and redirects to the same `/invite` route.

### 2. The landing (the viewer's first screen)

- The link opens a lesson directly:
  - brag-and-gap: the starter lesson (`wb-5`, The Rule of 72, 3 min; read from the titles index as the first-visit screen already does);
  - cliffhanger: the exact lesson the idea came from, at its first card.
- A one-line banner above the lesson, dismissible, never covering the text: "Yogesh is 30 days ahead. Day 1 starts now." or, for cliffhangers, "Yogesh sent you this idea. The answer is a few cards in."
- No sign-in, no install prompt before the lesson. The end card's existing home-screen line and Share this idea do the rest.
- A returning Polymind reader who opens an invite sees the same lesson without the "Day 1" line.

### 3. Brag-and-gap cards (badge, week, league, streak)

Each card has four bands, typeset in Folio:

1. **The win, big:** "30 days in a row." · "Finished Stoicism." · "2nd in Brass league." · "6 days, 14 lessons."
2. **The proof, small:** real numbers (lessons, hours, XP, days) from the device.
3. **The gap, aimed at the viewer:** "Yogesh is 30 days ahead." The number is the sharer's own (streak days, lessons, hours); the line never claims anything about other people.
4. **The start + the way in:** "Start yours in 3 minutes." + printed address + QR.

**Streak (my call):** the existing streak badges (3, 7, 30, 100 days, `gamify/achievements.ts`) share as the brag-and-gap streak layout instead of a separate fifth card kind. No new end-card prompt: the quiet "Badge earned" line's existing Share button opens it, so nothing more appears between the reader and the next lesson.

### 4. Cliffhanger cards (quotes and ideas)

- The card shows a **question or a half idea** and the lesson's title, with "The answer: 3 minutes on Polymind" and the way in.
- **Where the hook text comes from (owner's decision, 6 Dec):** AI drafts one hook per lesson that has a takeaway, from that lesson's own text only, into a generated file (`data/hooks.generated.json`, loaded lazily per module like quizzes). A checker script rejects any hook that adds a claim, number or name not in the lesson, or whose answer isn't in the lesson's takeaway or text. The owner spot-reads a random sample of about 50 before release. Lessons whose hook fails or is missing fall back to the full quote card plus the way in, and the sheet then offers only "Full quote".
- **Quotes with no lesson (my call):** `QuoteShare` gains an optional `lessonId`. Saved cards and the end card pass it. The quote of the day (an author quote, often with no lesson) has no cliffhanger: it shares as a full quote and its link goes to the starter lesson through `/s/read/`.
- Saved cards and the quote of the day keep a full-quote option; the sheet offers "Tease it" (cliffhanger) as the default and "Full quote" as the other.

### 5. The sharer's side

- The sheet shows the card exactly as it will post, and one line: "Your first name and these numbers will be in the link." with a switch "Show my name" (off = "A Polymind reader is 30 days ahead.").
- **Name default (owner's decision, 6 Dec):** on by default, first name only. It is the first word of the prefs `name`, or of the Google display name when signed in. The sheet shows the exact card and "Your first name is in this link" beside the switch. If no name exists, the sheet asks once for a first name and stores it in prefs. Switching it off is remembered.
- **Editable numbers (owner's decision, 6 Dec):** the numbers ride in the link and can be edited by anyone. Accepted: the banner presents them as the sharer's ("Yogesh is 30 days ahead"), and a faked invite is the sharer's claim, not Polymind's. No server signing.

### 6. Measuring

- `?ref=share-<kind>-<target>` on every invite link, kept as first-touch by the existing analytics module.
- New events: `invite_opened {kind}`, `invite_lesson_finished {kind}`, both with `ref`. They fire only when analytics is configured.

## Left to the builder

- Exact typography and spacing inside each card, within the Folio style of the shipped cards.
- QR library choice (a small, pinned, MIT package, or a minimal encoder), as long as the entry chunk stays vendor-only.
- How the gap number is chosen per card when several are available (prefer streak days, then lessons, then hours).
- Smoke tests: each card kind renders with address and QR at its three sizes; invite links open the right lesson with the banner at 375 and 1440; name off hides the name everywhere; no page errors.
