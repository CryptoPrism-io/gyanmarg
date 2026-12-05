/**
 * Every badge, as one table. Rules are pure functions of the progress store and the titles index, so the
 * earned list can always be rebuilt from progress; the badges store only remembers when each was first earned.
 */
import { Archive, BookOpen, Compass, Eye, Flame, Library, Moon, Repeat, Sunrise, type LucideIcon } from 'lucide-react';
import { completedIn, levelsOf, lessonIdsOf, moduleById } from '@/lib/catalog';
import { categoryOf, lessonFacts, readableModules } from '@/lib/insights/lessons';
import type { ProgressData } from '@/state/migrate';
import { allTallies, type ReadingSession, type ReadingTally } from '@/state/readingLog';

export interface BadgeContext {
  progress: ProgressData;
  completed: ReadonlySet<string>;
  tallies: ReadingTally[];
}

export interface RuleResult {
  progress: number;
  goal: number;
}

export interface Fact {
  value: string;
  label: string;
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  /** A lucide icon, or 'plate' for module badges, which use the module's cover plate. */
  icon: LucideIcon | 'plate';
  moduleId?: string;
  /** The unit of the progress line: "34 of 100 lessons". */
  unit: string;
  rule: (ctx: BadgeContext) => RuleResult;
  /** Up to three numbers for the share card. */
  facts: (ctx: BadgeContext) => Fact[];
}

export const badgeContext = (progress: ProgressData): BadgeContext => ({
  progress,
  completed: new Set(progress.completed),
  tallies: allTallies(progress.readingLog),
});

export const isEarned = (r: RuleResult): boolean => r.progress >= r.goal;

const num = (n: number): string => n.toLocaleString('en');
const plural = (n: number, one: string, many: string): string => (n === 1 ? one : many);
const longestStreak = (p: ProgressData): number => Math.max(p.streak.longest, p.streak.current);
const daysActive = (tallies: ReadingTally[]): number => new Set(tallies.map((t) => t.day)).size;

const lessonsFact = (p: ProgressData): Fact => ({ value: num(p.completed.length), label: plural(p.completed.length, 'lesson', 'lessons') });
const daysFact = (tallies: ReadingTally[]): Fact => ({ value: num(daysActive(tallies)), label: plural(daysActive(tallies), 'day', 'days') });
const xpFact = (p: ProgressData): Fact => ({ value: num(p.xp), label: 'XP' });

const readerFacts = ({ progress, tallies }: BadgeContext): Fact[] => [lessonsFact(progress), daysFact(tallies), xpFact(progress)];

/** Visits that started in a band of local hours, counted once per lesson. Rolled-up history has no hours, so only the log counts. */
const lessonsBetween = (sessions: ReadingSession[], from: number, to: number): number =>
  new Set(
    sessions
      .filter((s) => {
        const h = new Date(s.startedAt).getHours();
        return from <= to ? h >= from && h < to : h >= from || h < to;
      })
      .map((s) => s.lessonId),
  ).size;

/** Best words a minute in one finished Speed read visit of at least half a minute. */
const bestSpeedRead = (sessions: ReadingSession[]): number =>
  Math.max(0, ...sessions.filter((s) => s.mode === 'speed' && s.completed && s.activeSeconds >= 30).map((s) => Math.round(s.wordsRead / (s.activeSeconds / 60))));

const lessonsBadge = (goal: number, id: string, name: string, icon: LucideIcon): Badge => ({
  id,
  name,
  icon,
  unit: 'lessons',
  description: goal === 1 ? 'Finished your first lesson.' : `Finished ${num(goal)} lessons.`,
  rule: ({ progress }) => ({ progress: progress.completed.length, goal }),
  facts: readerFacts,
});

const streakBadge = (goal: number): Badge => ({
  id: `streak-${goal}`,
  name: `${goal} day streak`,
  icon: Flame,
  unit: 'days',
  description: `Read on ${goal} days in a row.`,
  rule: ({ progress }) => ({ progress: longestStreak(progress), goal }),
  facts: ({ progress }) => [{ value: num(longestStreak(progress)), label: 'day streak' }, lessonsFact(progress), xpFact(progress)],
});

function moduleBadge(moduleId: string): Badge {
  const title = moduleById.get(moduleId)?.title ?? moduleId;
  return {
    id: `module-${moduleId}`,
    name: `Finished ${title}`,
    icon: 'plate',
    moduleId,
    unit: 'lessons',
    description: `Read every lesson of ${title}.`,
    rule: ({ completed }) => ({ progress: completedIn(moduleId, completed), goal: lessonIdsOf(moduleId).length }),
    facts: ({ tallies }) => {
      const lessons = lessonIdsOf(moduleId).length;
      const days = new Set(tallies.filter((t) => t.moduleId === moduleId).map((t) => t.day)).size;
      const minutes = levelsOf(moduleId).reduce((n, l) => n + l.lessons.reduce((m, x) => m + x.duration, 0), 0);
      return [
        { value: num(lessons), label: 'lessons' },
        ...(days > 0 ? [{ value: num(days), label: plural(days, 'day', 'days') }] : []),
        { value: num(minutes), label: 'minutes' },
      ];
    },
  };
}

/** Lessons a Review 5 round marks reviewed. */
const ROUND = 5;

export const BADGES: Badge[] = [
  lessonsBadge(1, 'first-page', 'First page', BookOpen),
  streakBadge(3),
  streakBadge(7),
  streakBadge(30),
  streakBadge(100),
  lessonsBadge(10, 'lessons-10', 'Ten lessons', Library),
  lessonsBadge(100, 'lessons-100', 'A hundred lessons', Library),
  lessonsBadge(500, 'lessons-500', 'Five hundred lessons', Library),
  {
    id: 'polymath',
    name: 'Polymath',
    icon: Compass,
    unit: 'shelves',
    description: 'Finished lessons on five different shelves.',
    rule: ({ progress }) => ({
      progress: new Set(
        progress.completed.flatMap((id) => {
          const moduleId = lessonFacts(id)?.moduleId;
          const shelf = moduleId ? categoryOf(moduleId)?.id : undefined;
          return shelf ? [shelf] : [];
        }),
      ).size,
      goal: 5,
    }),
    facts: readerFacts,
  },
  {
    id: 'night-owl',
    name: 'Night owl',
    icon: Moon,
    unit: 'lessons',
    description: 'Opened ten lessons between 10 pm and 4 am.',
    rule: ({ progress }) => ({ progress: lessonsBetween(progress.readingLog.sessions, 22, 4), goal: 10 }),
    facts: readerFacts,
  },
  {
    id: 'early-light',
    name: 'Early light',
    icon: Sunrise,
    unit: 'lessons',
    description: 'Opened ten lessons between 4 am and 7 am.',
    rule: ({ progress }) => ({ progress: lessonsBetween(progress.readingLog.sessions, 4, 7), goal: 10 }),
    facts: readerFacts,
  },
  {
    id: 'quick-eye',
    name: 'Quick eye',
    icon: Eye,
    unit: 'words a minute',
    description: 'Finished a Speed read lesson at 350 words a minute or faster.',
    rule: ({ progress }) => ({ progress: bestSpeedRead(progress.readingLog.sessions), goal: 350 }),
    facts: ({ progress }) => [{ value: num(bestSpeedRead(progress.readingLog.sessions)), label: 'words a minute' }, lessonsFact(progress), xpFact(progress)],
  },
  {
    id: 'second-look',
    name: 'Second look',
    icon: Repeat,
    unit: 'lessons',
    description: 'Finished 25 lessons in Read twice.',
    rule: ({ tallies }) => ({ progress: tallies.filter((t) => t.mode === 'twice').reduce((n, t) => n + t.completed, 0), goal: 25 }),
    facts: readerFacts,
  },
  {
    id: 'keeper',
    name: 'Keeper',
    icon: Archive,
    unit: 'rounds',
    description: 'Ten rounds of Review 5: fifty notes reviewed.',
    rule: ({ progress }) => ({ progress: Math.floor(Object.keys(progress.reviewedAt).length / ROUND), goal: 10 }),
    facts: ({ progress, tallies }) => [{ value: num(Object.keys(progress.reviewedAt).length), label: 'notes reviewed' }, lessonsFact(progress), daysFact(tallies)],
  },
  ...readableModules().map(moduleBadge),
];

export const badgeById: ReadonlyMap<string, Badge> = new Map(BADGES.map((b) => [b.id, b]));
