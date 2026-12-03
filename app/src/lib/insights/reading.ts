/** What the reader has read: totals, the twelve-week calendar, when and how they read, and their pace. */
import { liveStreak, type Streak } from '@/state/migrate';
import { READER_MODES, type ReaderMode } from '@/state/modes';
import { localDay, TIMES_OF_DAY, type ReadingTally, type TimeOfDay } from '@/state/readingLog';
import { categoryOf, lessonFacts } from './lessons';

/** Silent reading speed of an adult reader of English non-fiction (Brysbaert 2019). */
export const TYPICAL_WPM = 238;

/** Modes that set the pace themselves, so their minutes say nothing about the reader's speed. */
export const PACED_MODES: ReadonlySet<ReaderMode> = new Set(['listen', 'speed', 'twice']);

const sum = (tallies: ReadingTally[], key: 'sessions' | 'completed' | 'abandoned' | 'activeSeconds' | 'wordsRead' | 'cardsSeen' | 'totalCards'): number =>
  tallies.reduce((n, t) => n + t[key], 0);

export interface Totals {
  lessons: number;
  minutes: number;
  words: number;
  daysActive: number;
  sessions: number;
}

/** Lessons count every finished lesson, from before the log too; time and words come from the log. */
export function totals(tallies: ReadingTally[], completed: readonly string[]): Totals {
  return {
    lessons: completed.length,
    minutes: Math.round(sum(tallies, 'activeSeconds') / 60),
    words: sum(tallies, 'wordsRead'),
    daysActive: new Set(tallies.map((t) => t.day)).size,
    sessions: sum(tallies, 'sessions'),
  };
}

const addDays = (day: string, n: number): string => {
  const [y, m, d] = day.split('-').map(Number);
  return localDay(new Date(y, m - 1, d + n));
};

/** Days in a row with reading, ending today or yesterday, and the longest such run, from the log and the stored streak. */
export function streaks(tallies: ReadingTally[], stored: Streak, now: Date): { current: number; longest: number } {
  const days = [...new Set(tallies.map((t) => t.day))].sort();
  let longest = 0;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && addDays(days[i - 1], 1) === days[i] ? run + 1 : 1;
    longest = Math.max(longest, run);
  }
  const today = localDay(now);
  const had = new Set(days);
  let current = 0;
  for (let day = had.has(today) ? today : addDays(today, -1); had.has(day); day = addDays(day, -1)) current++;
  const kept = liveStreak(stored, now);
  return { current: Math.max(current, kept), longest: Math.max(longest, stored.longest, current, kept) };
}

export interface CalendarDay {
  day: string;
  minutes: number;
  /** 0 none, 1 under 12 minutes, 2 under 20, 3 longer. */
  level: 0 | 1 | 2 | 3;
  future: boolean;
}

/** Twelve columns of seven days, Monday first, the last column holding today. */
export function calendar(tallies: ReadingTally[], now: Date, weeks = 12): CalendarDay[][] {
  const minutes = new Map<string, number>();
  for (const t of tallies) minutes.set(t.day, (minutes.get(t.day) ?? 0) + t.activeSeconds / 60);
  const today = localDay(now);
  const mondayOffset = (now.getDay() + 6) % 7;
  const start = addDays(today, -mondayOffset - (weeks - 1) * 7);
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = addDays(start, w * 7 + d);
      const m = Math.round(minutes.get(day) ?? 0);
      const level = m === 0 ? 0 : m < 12 ? 1 : m < 20 ? 2 : 3;
      return { day, minutes: m, level, future: day > today };
    }),
  );
}

export interface Bar<K extends string> {
  key: K;
  sessions: number;
  minutes: number;
}

export function timeOfDayHistogram(tallies: ReadingTally[]): Bar<TimeOfDay>[] {
  return TIMES_OF_DAY.map((key) => {
    const mine = tallies.filter((t) => t.timeOfDay === key);
    return { key, sessions: sum(mine, 'sessions'), minutes: Math.round(sum(mine, 'activeSeconds') / 60) };
  });
}

/** Every mode, most used first, unused ones last in menu order. */
export function modeUsage(tallies: ReadingTally[]): Bar<ReaderMode>[] {
  return READER_MODES.map((key) => {
    const mine = tallies.filter((t) => t.mode === key);
    return { key, sessions: sum(mine, 'sessions'), minutes: Math.round(sum(mine, 'activeSeconds') / 60) };
  }).sort((a, b) => b.sessions - a.sessions);
}

export interface Ranked {
  id: string;
  lessons: number;
  minutes: number;
}

const ranked = (lessons: Map<string, number>, minutes: Map<string, number>, limit: number): Ranked[] =>
  [...new Set([...lessons.keys(), ...minutes.keys()])]
    .map((id) => ({ id, lessons: lessons.get(id) ?? 0, minutes: Math.round(minutes.get(id) ?? 0) }))
    .sort((a, b) => b.lessons - a.lessons || b.minutes - a.minutes || a.id.localeCompare(b.id))
    .slice(0, limit);

const bump = (map: Map<string, number>, key: string, by: number) => map.set(key, (map.get(key) ?? 0) + by);

export function topModules(tallies: ReadingTally[], completed: readonly string[], limit = 5): Ranked[] {
  const lessons = new Map<string, number>();
  const minutes = new Map<string, number>();
  for (const id of completed) {
    const facts = lessonFacts(id);
    if (facts) bump(lessons, facts.moduleId, 1);
  }
  for (const t of tallies) bump(minutes, t.moduleId, t.activeSeconds / 60);
  return ranked(lessons, minutes, limit);
}

/** Categories by name, ranked the same way. */
export function topCategories(tallies: ReadingTally[], completed: readonly string[], limit = 5): Ranked[] {
  const lessons = new Map<string, number>();
  const minutes = new Map<string, number>();
  for (const m of topModules(tallies, completed, Infinity)) {
    const name = categoryOf(m.id)?.name;
    if (!name) continue;
    bump(lessons, name, m.lessons);
    bump(minutes, name, m.minutes);
  }
  return ranked(lessons, minutes, limit);
}

/** Words a minute over self-paced reading, or null with too little of it to say. */
export function wpmOf(tallies: ReadingTally[]): number | null {
  const own = tallies.filter((t) => !PACED_MODES.has(t.mode));
  const seconds = sum(own, 'activeSeconds');
  return seconds >= 60 ? Math.round(sum(own, 'wordsRead') / (seconds / 60)) : null;
}

export interface SpeedPoint {
  /** Monday of the week. */
  week: string;
  wpm: number | null;
}

export function speedTrend(tallies: ReadingTally[], now: Date, weeks = 12): SpeedPoint[] {
  return calendar([], now, weeks).map((days) => {
    const inWeek = new Set(days.map((d) => d.day));
    return { week: days[0].day, wpm: wpmOf(tallies.filter((t) => inWeek.has(t.day))) };
  });
}

/** Share of opened lessons read to the end, or null before any. */
export function completionRate(tallies: ReadingTally[]): number | null {
  const sessions = sum(tallies, 'sessions');
  return sessions ? sum(tallies, 'completed') / sessions : null;
}
