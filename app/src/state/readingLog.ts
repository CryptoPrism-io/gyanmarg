/**
 * The reading log: one entry per lesson visit, capped so storage and the cloud copy stay small.
 * Entries past the cap are summed into tallies, so every number the You screen shows stays correct.
 * Pure on purpose, like migrate.ts: the store, import, sync and the check scripts share it.
 */
import { READER_MODES, type ReaderMode } from './modes';

export const LOG_LIMIT = 2000;

/** One visit to one lesson, from opening it to leaving it. */
export interface ReadingSession {
  lessonId: string;
  moduleId: string;
  startedAt: string;
  endedAt: string;
  /** Seconds the tab was visible. A long pause with no new card counts as a few minutes at most. */
  activeSeconds: number;
  cardsSeen: number;
  totalCards: number;
  mode: ReaderMode;
  completed: boolean;
  wordsRead: number;
}

export const TIMES_OF_DAY = ['morning', 'afternoon', 'evening', 'night'] as const;
export type TimeOfDay = (typeof TIMES_OF_DAY)[number];

/**
 * Visits summed by local day, module, mode and time of day. Rolled-up history is kept in this shape,
 * and every visit still in the log converts to it, so the analytics read one shape.
 */
export interface ReadingTally {
  day: string;
  moduleId: string;
  mode: ReaderMode;
  timeOfDay: TimeOfDay;
  sessions: number;
  completed: number;
  /** Visits left before the last card. */
  abandoned: number;
  activeSeconds: number;
  wordsRead: number;
  cardsSeen: number;
  totalCards: number;
}

export interface ReadingLog {
  /** Oldest first. */
  sessions: ReadingSession[];
  rollups: ReadingTally[];
  /** Every visit that started before this instant is counted in `rollups` and nowhere else. */
  rolledBefore: string | null;
}

export const EMPTY_LOG: ReadingLog = { sessions: [], rollups: [], rolledBefore: null };

const COUNTERS = ['sessions', 'completed', 'abandoned', 'activeSeconds', 'wordsRead', 'cardsSeen', 'totalCards'] as const;

export const sessionId = (s: Pick<ReadingSession, 'lessonId' | 'startedAt'>): string => `${s.lessonId}@${s.startedAt}`;

const pad = (n: number) => String(n).padStart(2, '0');

/** The reader's own calendar day, YYYY-MM-DD. */
export const localDay = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function timeOfDay(d: Date): TimeOfDay {
  const h = d.getHours();
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 22) return 'evening';
  return 'night';
}

export function tallyOf(s: ReadingSession): ReadingTally {
  const at = new Date(s.startedAt);
  return {
    day: localDay(at),
    moduleId: s.moduleId,
    mode: s.mode,
    timeOfDay: timeOfDay(at),
    sessions: 1,
    completed: s.completed ? 1 : 0,
    abandoned: !s.completed && s.cardsSeen < s.totalCards ? 1 : 0,
    activeSeconds: s.activeSeconds,
    wordsRead: s.wordsRead,
    cardsSeen: s.cardsSeen,
    totalCards: s.totalCards,
  };
}

/** Rolled-up history plus every visit in the log, one shape for the analytics. */
export const allTallies = (log: ReadingLog): ReadingTally[] => [...log.rollups, ...log.sessions.map(tallyOf)];

const tallyKey = (t: ReadingTally): string => `${t.day}|${t.moduleId}|${t.mode}|${t.timeOfDay}`;
const bySessionOrder = (a: ReadingSession, b: ReadingSession): number => a.startedAt.localeCompare(b.startedAt) || a.lessonId.localeCompare(b.lessonId);

function combine(tallies: ReadingTally[], pick: (a: number, b: number) => number): ReadingTally[] {
  const byKey = new Map<string, ReadingTally>();
  for (const t of tallies) {
    const key = tallyKey(t);
    const seen = byKey.get(key);
    if (!seen) {
      byKey.set(key, { ...t });
      continue;
    }
    for (const c of COUNTERS) seen[c] = pick(seen[c], t[c]);
  }
  return [...byKey.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, t]) => t);
}

/** Moves the oldest visits past the cap into the tallies. */
function capped(log: ReadingLog): ReadingLog {
  const sessions = [...log.sessions].sort(bySessionOrder);
  const extra = sessions.length - LOG_LIMIT;
  if (extra <= 0) return { ...log, sessions };
  const kept = sessions.slice(extra);
  return {
    sessions: kept,
    rollups: combine([...log.rollups, ...sessions.slice(0, extra).map(tallyOf)], (a, b) => a + b),
    rolledBefore: kept[0].startedAt,
  };
}

/** Adds a visit, or updates it when the same visit is written again (on finishing, then on leaving). */
export function recordSession(log: ReadingLog, session: ReadingSession): ReadingLog {
  if (log.rolledBefore && session.startedAt < log.rolledBefore) return log;
  const id = sessionId(session);
  return capped({ ...log, sessions: [...log.sessions.filter((s) => sessionId(s) !== id), session] });
}

function laterOf(a: ReadingSession, b: ReadingSession): ReadingSession {
  const later = a.endedAt >= b.endedAt ? a : b;
  return { ...later, completed: a.completed || b.completed, cardsSeen: Math.max(a.cardsSeen, b.cardsSeen), wordsRead: Math.max(a.wordsRead, b.wordsRead) };
}

/**
 * Union of two copies: visits by id, tallies by the larger count. Merging a copy with itself, or again
 * after a sync, changes nothing. Two devices that each rolled up history offline can undercount the overlap;
 * they never double count it.
 */
export function mergeLogs(a: ReadingLog, b: ReadingLog): ReadingLog {
  const rolledBefore = [a.rolledBefore, b.rolledBefore].filter((x): x is string => x !== null).sort().pop() ?? null;
  const byId = new Map<string, ReadingSession>();
  for (const s of [...a.sessions, ...b.sessions]) {
    if (rolledBefore && s.startedAt < rolledBefore) continue;
    const id = sessionId(s);
    const seen = byId.get(id);
    byId.set(id, seen ? laterOf(seen, s) : s);
  }
  return capped({ sessions: [...byId.values()], rollups: combine([...a.rollups, ...b.rollups], Math.max), rolledBefore });
}

type Bag = Record<string, unknown>;
const bag = (v: unknown): Bag => (v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Bag) : {});
const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.round(v) : 0);
const text = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);
const isoTime = (v: unknown): string | null => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? v : null);
const mode = (v: unknown): ReaderMode | null => READER_MODES.find((m) => m === v) ?? null;
const dayKey = (v: unknown): string | null => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

function parseSession(raw: unknown): ReadingSession[] {
  const s = bag(raw);
  const lessonId = text(s.lessonId);
  const moduleId = text(s.moduleId);
  const startedAt = isoTime(s.startedAt);
  const m = mode(s.mode);
  if (!lessonId || !moduleId || !startedAt || !m) return [];
  const totalCards = count(s.totalCards);
  return [{
    lessonId, moduleId, startedAt,
    endedAt: isoTime(s.endedAt) ?? startedAt,
    activeSeconds: count(s.activeSeconds),
    cardsSeen: Math.min(count(s.cardsSeen), totalCards),
    totalCards,
    mode: m,
    completed: s.completed === true,
    wordsRead: count(s.wordsRead),
  }];
}

function parseTally(raw: unknown): ReadingTally[] {
  const t = bag(raw);
  const day = dayKey(t.day);
  const moduleId = text(t.moduleId);
  const m = mode(t.mode);
  const when = TIMES_OF_DAY.find((x) => x === t.timeOfDay);
  if (!day || !moduleId || !m || !when) return [];
  const tally = { day, moduleId, mode: m, timeOfDay: when } as ReadingTally;
  for (const c of COUNTERS) tally[c] = count(t[c]);
  return tally.sessions > 0 ? [tally] : [];
}

/** Reads a stored or imported log. Anything missing or malformed reads as an empty log. */
export function parseLog(raw: unknown): ReadingLog {
  const v = bag(raw);
  const rolledBefore = isoTime(v.rolledBefore);
  return mergeLogs(
    {
      sessions: (Array.isArray(v.sessions) ? v.sessions : []).flatMap(parseSession),
      rollups: (Array.isArray(v.rollups) ? v.rollups : []).flatMap(parseTally),
      rolledBefore,
    },
    EMPTY_LOG,
  );
}

/** Lesson id to when its takeaway was last reviewed. */
export type ReviewedAt = Record<string, string>;

export function parseReviewed(raw: unknown): ReviewedAt {
  return Object.fromEntries(Object.entries(bag(raw)).flatMap(([id, at]) => (isoTime(at) ? [[id, at as string]] : [])).sort(([a], [b]) => a.localeCompare(b)));
}

export function mergeReviewed(a: ReviewedAt, b: ReviewedAt): ReviewedAt {
  const out: ReviewedAt = { ...a };
  for (const [id, at] of Object.entries(b)) if (!out[id] || at > out[id]) out[id] = at;
  return parseReviewed(out);
}
