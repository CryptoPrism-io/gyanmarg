# Polymind API

User-data API for Polymind. It replaces the browser writing straight to Firestore.

- **Auth:** Firebase ID token in `Authorization: Bearer …`, verified against Google's signing certs (`aud`/`iss` = `social-data-pipeline-and-push`). The uid always comes from the token.
- **Storage:** DynamoDB `polymind-users` (one item per user, gzipped JSON `doc`, optimistic `version`), `polymind-beta-users` and `polymind-leagues`. All three have point-in-time recovery and deletion protection, and are kept if the stack is deleted.
- **Routes:** `GET|POST|PATCH /users/me`, `PUT /beta-users/me`, `GET|PUT|DELETE /leagues/me`.
- **URL:** https://dqr544m5uud7tam2f4kawetwsu0xguno.lambda-url.us-east-1.on.aws (stack `polymind-api`, us-east-1)

## Leagues

The wire shapes are in `app/src/league/types.ts`. The code is `src/league.mjs`.

- `GET /leagues/me` returns the reader's league, or 404 if they have not joined.
- `PUT /leagues/me` with `{ "displayName": "Ana R." }` joins, or changes the shown name. The name is trimmed and must be 2 to 24 characters. It cannot hold a link, `@` or control characters. A bad name gets a 400 with the reason.
- `DELETE /leagues/me` removes every league item of the reader and frees their seat. It returns 204, also when there is nothing to delete.

### XP

The server works out XP. It never reads an XP number from the client.

- It reads the reading log in the reader's synced doc (`progress.readingLog.sessions`).
- A lesson counts once, in the week of its first completed session. The session's time is `endedAt`.
- It is worth the lesson's `xpReward` from `src/lesson-xp.json`. Unknown lesson ids are worth 0.
- Each UTC day gives at most 1,500 XP.
- Sessions dated in the future are ignored.
- Rolled-up history (`rollups`) has no lesson ids, so only sessions count. A lesson whose first session was rolled up counts again when it is next completed.

XP is refreshed after every `POST` or `PATCH /users/me` of a reader who joined, and on every `GET` or `PUT /leagues/me`. A failed refresh never fails the doc write.

`src/lesson-xp.json` is built from `app/src/data/pathway-index.generated.ts`. Rebuild it after the index changes, and commit it:

```bash
node scripts/gen-lesson-xp.mjs          # write
node scripts/gen-lesson-xp.mjs --check  # fail if stale
```

It needs Node 22.6 or later. If a lesson id repeats, the first one in the index wins.

### Weeks and tiers

- A week is an ISO week, from Monday 00:00 UTC.
- Tiers, low to high: paper, linen, cloth, leather, brass, gilt. New readers start at paper.
- A league holds up to 30 readers of one tier in one week. A reader joins the newest league of their tier that has room, or opens the next one.
- At the end of a week the top 5 move up a tier and the bottom 5 move down. A reader needs more than 0 XP to move up. In a league of fewer than 10, nobody moves down. Paper and gilt are the ends.

There is no scheduled job. The reader's first league request in a new week settles their last week: their rank among that league's stored XP. Then it places them in a league of the new week at the new tier. It runs once, even when two requests come at the same moment. A reader who skips weeks keeps their tier. When they come back, their last played week is settled.

### Table `polymind-leagues`

Keys are `pk` and `sk` (strings). The index `league` is keyed on `lg`.

| pk | sk | What |
|----|----|------|
| `U#<uid>` | `PROFILE` | name, tier, the week they are placed in, its league, last week's result |
| `U#<uid>` | `W#<week>` | one per week played: `lg`, name, tier, `xp` |
| `T#<week>#<tier>` | `L#0001` | a league's seat count, `members` |

`lg` is `<week>#<tier>#<n>`, for example `2026-W49#paper#1`.

- A league's board is one Query on the `league` index.
- A reader's entry for a week is one GetItem.
- Joining is one transaction: add a seat (only while under 30), write the week entry (only if absent) and write the profile. If the league filled up in between, it tries again. If the entry or profile already exists, another request placed the reader first.

## Test

```bash
npm install
npm test
node scripts/gen-lesson-xp.mjs --check
```

## Deploy

```bash
aws cloudformation package --template-file template.yaml \
  --s3-bucket cryptoprism-gcp-migration-backups-405633560616 \
  --s3-prefix lambda-artifacts/polymind-api --output-template-file packaged.yaml
aws cloudformation deploy --stack-name polymind-api --template-file packaged.yaml --capabilities CAPABILITY_IAM
```

## Firestore migration

`migrate_firestore.py <export.json> [--dry-run]` loads a full Firestore REST export. It is safe to re-run: it only creates missing users, refreshes users that are still the untouched migrated copy when Firestore is newer, never overwrites anything the app has written, and verifies every user field by field.
