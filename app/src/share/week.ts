// "Share your week": this week, Monday to Sunday in the reader's own time, from the reading log.
import { loadPathway } from '@/data/pathway-loader';
import { allTallies, localDay, type ReadingLog } from '@/state/readingLog';
import type { WeekShare } from './types';

const DAY_MS = 86_400_000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Monday 00:00 local of the week holding `now`, and the Monday after. */
export function weekOf(now: Date): { start: Date; end: Date } {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
  return { start, end };
}

function isoWeek(d: Date): number {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t.getTime() - yearStart.getTime()) / DAY_MS + 1) / 7);
}

/** "Week 49 · 1–7 Dec", or "Week 1 · 29 Dec – 4 Jan" across months. */
export function weekLabel(start: Date): string {
  const last = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  const range =
    start.getMonth() === last.getMonth()
      ? `${start.getDate()}–${last.getDate()} ${MONTHS[last.getMonth()]}`
      : `${start.getDate()} ${MONTHS[start.getMonth()]} – ${last.getDate()} ${MONTHS[last.getMonth()]}`;
  return `Week ${isoWeek(start)} · ${range}`;
}

/**
 * Lessons first finished this week (a re-read of an older lesson does not count again), minutes read this week,
 * and XP by day from each of those lessons' own XP reward. Modules download for their rewards; one that fails
 * to load counts its lessons with no XP.
 */
export async function buildWeekShare(input: { log: ReadingLog; streak: number; quote?: { text: string; author: string } }, now = new Date()): Promise<WeekShare> {
  const { start, end } = weekOf(now);
  const firstDone = new Map<string, { at: Date; moduleId: string }>();
  for (const s of input.log.sessions) {
    if (!s.completed) continue;
    const at = new Date(s.endedAt || s.startedAt);
    const seen = firstDone.get(s.lessonId);
    if (!seen || at < seen.at) firstDone.set(s.lessonId, { at, moduleId: s.moduleId });
  }
  const finished = [...firstDone].filter(([, v]) => v.at >= start && v.at < end);

  const rewards = new Map<string, number>();
  await Promise.all(
    [...new Set(finished.map(([, v]) => v.moduleId))].map((moduleId) =>
      loadPathway(moduleId).then(
        (levels) => levels.forEach((l) => l.lessons.forEach((x) => rewards.set(x.id, x.xpReward))),
        () => {},
      ),
    ),
  );
  const xpByDay = [0, 0, 0, 0, 0, 0, 0];
  for (const [lessonId, { at }] of finished) xpByDay[(at.getDay() + 6) % 7] += rewards.get(lessonId) ?? 0;

  const from = localDay(start);
  const to = localDay(new Date(end.getTime() - 1));
  const seconds = allTallies(input.log)
    .filter((t) => t.day >= from && t.day <= to)
    .reduce((n, t) => n + t.activeSeconds, 0);

  return {
    kind: 'week',
    label: weekLabel(start),
    lessons: finished.length,
    minutes: Math.round(seconds / 60),
    streak: input.streak,
    xpByDay,
    ...(input.quote ? { quote: input.quote } : {}),
  };
}
