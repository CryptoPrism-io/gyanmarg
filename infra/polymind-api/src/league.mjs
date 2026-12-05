// Weekly leagues. Wire shapes: app/src/league/types.ts.
//
// Table polymind-leagues (pk, sk), plus index `league` on lg:
//   U#<uid>          PROFILE      displayName, tier, week (the week the reader is placed in), placedIn (its lg), joinedAt, lastWeek
//   U#<uid>          W#<week>     one per week played: lg, uid, tier, displayName, xp, joinedAt
//   T#<week>#<tier>  L#<nnnn>     league counter: members
// lg = "<week>#<tier>#<n>". A league's board is one Query on the index; a reader's week entry is one GetItem.

import {
  DeleteItemCommand, DynamoDBClient, GetItemCommand, QueryCommand, TransactWriteItemsCommand, UpdateItemCommand,
} from '@aws-sdk/client-dynamodb';
import lessonXp from './lesson-xp.json' with { type: 'json' };

export const TIERS = ['paper', 'linen', 'cloth', 'leather', 'brass', 'gilt'];
export const LEAGUE_SIZE = 30;
export const PROMOTE = 5;
export const DEMOTE = 5;
export const MIN_FOR_DEMOTION = 10;
export const DAILY_XP_CAP = 1500;

const DAY = 86_400_000;
const WEEK = 7 * DAY;
const ddb = new DynamoDBClient({});
const table = () => process.env.LEAGUES_TABLE;

// ── Weeks (ISO, UTC) ────────────────────────────────────────────────────────

export function weekStart(ms) {
  const d = new Date(ms);
  const midnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return midnight - ((new Date(midnight).getUTCDay() + 6) % 7) * DAY;
}

export function weekId(ms) {
  const start = weekStart(ms);
  const year = new Date(start + 3 * DAY).getUTCFullYear(); // the Thursday decides the ISO year
  const n = Math.round((start - weekStart(Date.UTC(year, 0, 4))) / WEEK) + 1;
  return `${year}-W${String(n).padStart(2, '0')}`;
}

export function weekRange(id) {
  const [, y, w] = /^(\d{4})-W(\d{2})$/.exec(id);
  const start = weekStart(Date.UTC(Number(y), 0, 4)) + (Number(w) - 1) * WEEK;
  return { start, end: start + WEEK };
}

// ── XP ──────────────────────────────────────────────────────────────────────

/**
 * XP for `week` from the reader's synced doc: each lesson counts once, in the week of its first completed
 * session, at its xpReward, with at most DAILY_XP_CAP per UTC day. Sessions dated after `nowMs` are ignored.
 */
export function weekXp(doc, week, nowMs) {
  const sessions = doc?.progress?.readingLog?.sessions;
  if (!Array.isArray(sessions)) return 0;
  const first = new Map();
  for (const s of sessions) {
    if (!s || s.completed !== true || typeof s.lessonId !== 'string') continue;
    const ended = Date.parse(s.endedAt);
    const at = Number.isFinite(ended) ? ended : Date.parse(s.startedAt);
    if (!Number.isFinite(at) || at > nowMs) continue;
    const seen = first.get(s.lessonId);
    if (seen === undefined || at < seen) first.set(s.lessonId, at);
  }
  const { start, end } = weekRange(week);
  const byDay = new Map();
  for (const [id, at] of first) {
    if (at < start || at >= end || !Object.hasOwn(lessonXp, id)) continue;
    const day = Math.floor(at / DAY);
    byDay.set(day, (byDay.get(day) ?? 0) + lessonXp[id]);
  }
  let total = 0;
  for (const xp of byDay.values()) total += Math.min(xp, DAILY_XP_CAP);
  return total;
}

// ── Names ───────────────────────────────────────────────────────────────────

const LINK = /:\/\/|www\.|\.(com|net|org|io|xyz|co|me|app|dev|gg|ly|info|biz|ru|in|uk|us|tv|link|site|online|shop|to)\b/i;

const bad = (message) => Object.assign(new Error(message), { status: 400 });

export function cleanName(raw) {
  if (typeof raw !== 'string') throw bad('displayName must be text');
  const name = raw.trim();
  const length = [...name].length;
  if (length < 2 || length > 24) throw bad('displayName must be 2 to 24 characters');
  if (/[\p{Cc}\p{Cf}\u2028\u2029]/u.test(name)) throw bad('displayName cannot contain control characters');
  if (name.includes('@')) throw bad('displayName cannot contain @');
  if (LINK.test(name)) throw bad('displayName cannot contain a link');
  return name;
}

// ── Storage ─────────────────────────────────────────────────────────────────

const S = (v) => ({ S: String(v) });
const N = (v) => ({ N: String(v) });
const readerKey = (uid, sk) => ({ pk: S(`U#${uid}`), sk: S(sk) });

async function getItem(key) {
  const { Item } = await ddb.send(new GetItemCommand({ TableName: table(), Key: key, ConsistentRead: true }));
  return Item;
}

function readProfile(item) {
  return {
    displayName: item.displayName.S,
    tier: item.tier.S,
    week: item.week.S,
    lg: item.placedIn.S,
    joinedAt: item.joinedAt.S,
    lastWeek: item.lastWeek ? JSON.parse(item.lastWeek.S) : null,
  };
}

function profileItem(uid, p) {
  const item = {
    ...readerKey(uid, 'PROFILE'),
    displayName: S(p.displayName), tier: S(p.tier), week: S(p.week), placedIn: S(p.lg), joinedAt: S(p.joinedAt),
  };
  if (p.lastWeek) item.lastWeek = S(JSON.stringify(p.lastWeek));
  return item;
}

async function setXp(uid, week, xp) {
  try {
    await ddb.send(new UpdateItemCommand({
      TableName: table(),
      Key: readerKey(uid, `W#${week}`),
      UpdateExpression: 'SET #xp = :xp',
      ConditionExpression: 'attribute_exists(pk)',
      ExpressionAttributeNames: { '#xp': 'xp' },
      ExpressionAttributeValues: { ':xp': N(xp) },
    }));
  } catch (e) {
    if (e.name !== 'ConditionalCheckFailedException') throw e;
  }
}

async function members(lg) {
  const out = [];
  let ExclusiveStartKey;
  do {
    const page = await ddb.send(new QueryCommand({
      TableName: table(),
      IndexName: 'league',
      KeyConditionExpression: '#lg = :lg',
      ExpressionAttributeNames: { '#lg': 'lg' },
      ExpressionAttributeValues: { ':lg': S(lg) },
      ExclusiveStartKey,
    }));
    for (const i of page.Items ?? []) {
      out.push({ uid: i.uid.S, displayName: i.displayName.S, xp: Number(i.xp.N), joinedAt: i.joinedAt.S });
    }
    ExclusiveStartKey = page.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return out;
}

/** The board, best first. `self` replaces the reader's own row, since the index can lag a write. */
async function board(lg, self) {
  const rows = (await members(lg)).filter((m) => m.uid !== self.uid);
  rows.push(self);
  rows.sort((a, b) => b.xp - a.xp || a.joinedAt.localeCompare(b.joinedAt) || a.uid.localeCompare(b.uid));
  return rows.map((m, i) => ({ ...m, rank: i + 1 }));
}

const cancelled = (e, index) => e.CancellationReasons?.[index]?.Code === 'ConditionalCheckFailed';

/**
 * Puts the reader in the newest league of `tier` for `week` that has room, or opens the next one.
 * One transaction: the counter (capped at LEAGUE_SIZE), the week entry (once per week) and the profile.
 * Returns false when another request for the same reader got there first.
 */
async function place({ uid, week, tier, displayName, xp, nowIso, profileOp }) {
  const counterPk = S(`T#${week}#${tier}`);
  for (let attempt = 0; attempt < 8; attempt++) {
    const { Items } = await ddb.send(new QueryCommand({
      TableName: table(),
      KeyConditionExpression: 'pk = :pk',
      ExpressionAttributeValues: { ':pk': counterPk },
      ScanIndexForward: false,
      Limit: 1,
      ConsistentRead: true,
    }));
    const newest = Items?.[0];
    const newestNo = newest ? Number(newest.sk.S.slice(2)) : 0;
    const hasRoom = newest && Number(newest.members.N) < LEAGUE_SIZE;
    const no = hasRoom ? newestNo : newestNo + 1;
    const counterKey = { pk: counterPk, sk: S(`L#${String(no).padStart(4, '0')}`) };
    const counter = hasRoom
      ? {
          Update: {
            TableName: table(),
            Key: counterKey,
            UpdateExpression: 'ADD #m :one',
            ConditionExpression: '#m < :max',
            ExpressionAttributeNames: { '#m': 'members' },
            ExpressionAttributeValues: { ':one': N(1), ':max': N(LEAGUE_SIZE) },
          },
        }
      : { Put: { TableName: table(), Item: { ...counterKey, members: N(1) }, ConditionExpression: 'attribute_not_exists(pk)' } };
    const lg = `${week}#${tier}#${no}`;
    const entry = {
      Put: {
        TableName: table(),
        Item: {
          ...readerKey(uid, `W#${week}`),
          lg: S(lg), uid: S(uid), tier: S(tier), displayName: S(displayName), xp: N(xp), joinedAt: S(nowIso),
        },
        ConditionExpression: 'attribute_not_exists(pk)',
      },
    };
    try {
      await ddb.send(new TransactWriteItemsCommand({ TransactItems: [counter, entry, profileOp(lg)] }));
      return true;
    } catch (e) {
      if (e.name !== 'TransactionCanceledException') throw e;
      if (cancelled(e, 1) || cancelled(e, 2)) return false;
      // The league filled up or was opened by someone else in between: look again.
    }
  }
  throw new Error('could not place reader in a league');
}

export function outcomeFor(rank, size, tier, xp) {
  if (rank >= 1 && rank <= PROMOTE && xp > 0 && tier !== TIERS.at(-1)) return 'up';
  if (size >= MIN_FOR_DEMOTION && rank > size - DEMOTE && tier !== TIERS[0]) return 'down';
  return 'stay';
}

const shift = (tier, outcome) => TIERS[TIERS.indexOf(tier) + (outcome === 'up' ? 1 : outcome === 'down' ? -1 : 0)];

/** Settles the week the reader was last placed in and places them in `week`. Safe to run twice. */
async function rollover(uid, profile, week, doc, now) {
  const last = await getItem(readerKey(uid, `W#${profile.week}`));
  let tier = profile.tier;
  let lastWeek = null;
  if (last) {
    const xp = weekXp(doc, profile.week, now.getTime());
    await setXp(uid, profile.week, xp);
    const ranked = await board(last.lg.S, { uid, displayName: last.displayName.S, xp, joinedAt: last.joinedAt.S });
    const rank = ranked.find((m) => m.uid === uid).rank;
    const outcome = outcomeFor(rank, ranked.length, profile.tier, xp);
    tier = shift(profile.tier, outcome);
    lastWeek = { week: profile.week, tier: profile.tier, rank, outcome };
  }
  await place({
    uid, week, tier,
    displayName: profile.displayName,
    xp: weekXp(doc, week, now.getTime()),
    nowIso: now.toISOString(),
    profileOp: (lg) => ({
      Put: {
        TableName: table(),
        Item: profileItem(uid, { ...profile, tier, week, lg, lastWeek }),
        ConditionExpression: '#w = :prev',
        ExpressionAttributeNames: { '#w': 'week' },
        ExpressionAttributeValues: { ':prev': S(profile.week) },
      },
    }),
  });
}

/** The reader's profile, rolled over into the current week. Null when they have not joined. */
async function current(uid, doc, now) {
  const week = weekId(now.getTime());
  for (let attempt = 0; attempt < 4; attempt++) {
    const item = await getItem(readerKey(uid, 'PROFILE'));
    if (!item) return null;
    const profile = readProfile(item);
    if (profile.week === week) return profile;
    await rollover(uid, profile, week, doc, now);
  }
  throw new Error('league rollover did not settle');
}

async function view(uid, doc, now) {
  const profile = await current(uid, doc, now);
  if (!profile) return null;
  const xp = weekXp(doc, profile.week, now.getTime());
  await setXp(uid, profile.week, xp);
  const entry = await getItem(readerKey(uid, `W#${profile.week}`));
  const ranked = await board(profile.lg, {
    uid, displayName: profile.displayName, xp, joinedAt: entry?.joinedAt?.S ?? now.toISOString(),
  });
  const size = ranked.length;
  return {
    week: profile.week,
    endsAt: new Date(weekRange(profile.week).end).toISOString(),
    tier: profile.tier,
    displayName: profile.displayName,
    rank: ranked.find((m) => m.uid === uid).rank,
    members: ranked.map((m) => ({ rank: m.rank, displayName: m.displayName, xp: m.xp, you: m.uid === uid })),
    promote: profile.tier === TIERS.at(-1) ? 0 : Math.min(PROMOTE, size),
    demote: profile.tier === TIERS[0] || size < MIN_FOR_DEMOTION ? 0 : DEMOTE,
    lastWeek: profile.lastWeek,
  };
}

// ── Routes ──────────────────────────────────────────────────────────────────

/** GET /leagues/me */
export const getLeague = (uid, doc, now = new Date()) => view(uid, doc, now);

/** PUT /leagues/me: join, or change the shown name. */
export async function joinLeague(uid, body, doc, now = new Date()) {
  const displayName = cleanName(body.displayName);
  const week = weekId(now.getTime());
  if (!(await getItem(readerKey(uid, 'PROFILE')))) {
    await place({
      uid, week, tier: TIERS[0], displayName,
      xp: weekXp(doc, week, now.getTime()),
      nowIso: now.toISOString(),
      profileOp: (lg) => ({
        Put: {
          TableName: table(),
          Item: profileItem(uid, { displayName, tier: TIERS[0], week, lg, joinedAt: now.toISOString(), lastWeek: null }),
          ConditionExpression: 'attribute_not_exists(pk)',
        },
      }),
    });
  }
  const profile = await current(uid, doc, now);
  if (profile.displayName !== displayName) {
    for (const sk of ['PROFILE', `W#${profile.week}`]) {
      await ddb.send(new UpdateItemCommand({
        TableName: table(),
        Key: readerKey(uid, sk),
        UpdateExpression: 'SET #n = :n',
        ConditionExpression: 'attribute_exists(pk)',
        ExpressionAttributeNames: { '#n': 'displayName' },
        ExpressionAttributeValues: { ':n': S(displayName) },
      }));
    }
  }
  return view(uid, doc, now);
}

// Only the request whose delete removed the entry gets here, so a seat is freed once.
async function freeSeat(lg) {
  const [week, tier, no] = lg.split('#');
  await ddb.send(new UpdateItemCommand({
    TableName: table(),
    Key: { pk: S(`T#${week}#${tier}`), sk: S(`L#${no.padStart(4, '0')}`) },
    UpdateExpression: 'ADD #m :minus',
    ConditionExpression: 'attribute_exists(pk)',
    ExpressionAttributeNames: { '#m': 'members' },
    ExpressionAttributeValues: { ':minus': N(-1) },
  }));
}

/** DELETE /leagues/me: removes every league item of the reader. */
export async function leaveLeague(uid) {
  let ExclusiveStartKey;
  do {
    const page = await ddb.send(new QueryCommand({
      TableName: table(),
      KeyConditionExpression: 'pk = :pk',
      ExpressionAttributeValues: { ':pk': S(`U#${uid}`) },
      ConsistentRead: true,
      ExclusiveStartKey,
    }));
    for (const i of page.Items ?? []) {
      const { Attributes: old } = await ddb.send(new DeleteItemCommand({
        TableName: table(), Key: { pk: i.pk, sk: i.sk }, ReturnValues: 'ALL_OLD',
      }));
      if (old?.lg) await freeSeat(old.lg.S);
    }
    ExclusiveStartKey = page.LastEvaluatedKey;
  } while (ExclusiveStartKey);
}

/** After the reader's doc is written: refresh the XP of the week they are placed in, if they joined. */
export async function refreshLeagueXp(uid, doc, now = new Date()) {
  if (!table()) return;
  const item = await getItem(readerKey(uid, 'PROFILE'));
  if (!item) return;
  const week = item.week.S;
  await setXp(uid, week, weekXp(doc, week, now.getTime()));
}
