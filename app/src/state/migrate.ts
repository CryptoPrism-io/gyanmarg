/**
 * Persisted shapes and the conversion from every older shape to them.
 * Pure on purpose: the stores, import, sync and scripts/check-migration.mts all go through these two parsers.
 */

import { READER_MODES, type ReaderMode } from './modes';
import { EMPTY_LOG, mergeLogs, mergeReviewed, parseLog, parseReviewed, type ReadingLog, type ReviewedAt } from './readingLog';

export const XP_PER_LEVEL = 500;

export interface StarredCard {
  cardId: string;
  lessonId: string;
  moduleId: string;
  cardType: string;
  title: string;
  content: string;
  starredAt: string;
}

export interface LessonBookmark {
  lessonId: string;
  pathwayId: string;
  moduleId: string;
  scrollPosition: number;
  timestamp: string;
  completed: boolean;
}

export interface LastRead {
  moduleId: string;
  lessonId: string;
  at: string;
}

export interface Streak {
  current: number;
  longest: number;
  /** UTC day, YYYY-MM-DD, of the last completed lesson. */
  lastActiveDate: string | null;
}

export interface ProgressData {
  completed: string[];
  xp: number;
  level: number;
  streak: Streak;
  lastRead: LastRead | null;
  starredCards: StarredCard[];
  bookmarks: LessonBookmark[];
  readingLog: ReadingLog;
  reviewedAt: ReviewedAt;
}

export { READER_MODES, type ReaderMode } from './modes';

/** Seconds a card stays up after its fast pass, or 'auto' to scale with its length. */
export type ReviewSeconds = 'auto' | number;

export const READER_LIMITS = {
  fontScale: { min: 0.85, max: 1.4, step: 0.05 },
  wpm: { min: 150, max: 600, step: 25 },
  reviewSeconds: { min: 2, max: 12 },
} as const;

export const clamp = (v: number, { min, max }: { min: number; max: number }) => Math.min(max, Math.max(min, v));

/** Colour theme. 'auto' follows the device. */
export const THEME_CHOICES = ['light', 'auto', 'dark'] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];

export interface ReaderPrefs {
  mode: ReaderMode;
  theme: ThemeChoice;
  quizzes: boolean;
  showXp: boolean;
  showStreak: boolean;
  celebrations: boolean;
  autoNext: boolean;
  /** At the end of a module, continue into a related one instead of stopping. */
  endless: boolean;
  fontScale: number;
  /** Words a minute for Speed read and the fast pass of Read twice. */
  wpm: number;
  reviewSeconds: ReviewSeconds;
}

/** How the Library lays out its books. 'auto' is List below 768px and Spines from 768px. */
export const LIBRARY_VIEWS = ['auto', 'list', 'grid', 'shelves', 'stack', 'spines'] as const;
export type LibraryViewChoice = (typeof LIBRARY_VIEWS)[number];

export interface PrefsData {
  name: string | null;
  favoriteModules: string[];
  reader: ReaderPrefs;
  libraryView: LibraryViewChoice;
}

export const DEFAULT_READER: ReaderPrefs = {
  mode: 'reels',
  theme: 'auto',
  quizzes: false,
  showXp: true,
  showStreak: true,
  celebrations: false,
  autoNext: true,
  endless: true,
  fontScale: 1.05,
  wpm: 350,
  reviewSeconds: 'auto',
};

export const EMPTY_PROGRESS: ProgressData = {
  completed: [],
  xp: 0,
  level: 1,
  streak: { current: 0, longest: 0, lastActiveDate: null },
  lastRead: null,
  starredCards: [],
  bookmarks: [],
  readingLog: EMPTY_LOG,
  reviewedAt: {},
};

export const EMPTY_PREFS: PrefsData = { name: null, favoriteModules: [], reader: DEFAULT_READER, libraryView: 'auto' };

type Bag = Record<string, unknown>;

const bag = (v: unknown): Bag => (v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Bag) : {});
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);
const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x !== '') : []);
const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);

function uniqueBy<T>(items: T[], key: (item: T) => string): T[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    const k = key(item);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export const levelForXp = (xp: number): number => Math.floor(xp / XP_PER_LEVEL) + 1;

function starred(v: unknown): StarredCard[] {
  if (!Array.isArray(v)) return [];
  const cards = v.map(bag).flatMap((c): StarredCard[] => {
    const cardId = str(c.cardId);
    const lessonId = str(c.lessonId);
    const moduleId = str(c.moduleId);
    if (!cardId || !lessonId || !moduleId) return [];
    return [{
      cardId, lessonId, moduleId,
      cardType: str(c.cardType) ?? 'content',
      title: str(c.title) ?? '',
      content: str(c.content) ?? '',
      starredAt: str(c.starredAt) ?? new Date(0).toISOString(),
    }];
  });
  return uniqueBy(cards, (c) => c.cardId);
}

function bookmarks(v: unknown): LessonBookmark[] {
  if (!Array.isArray(v)) return [];
  const rows = v.map(bag).flatMap((b): LessonBookmark[] => {
    const lessonId = str(b.lessonId);
    const moduleId = str(b.moduleId);
    if (!lessonId || !moduleId) return [];
    return [{
      lessonId, moduleId,
      pathwayId: str(b.pathwayId) ?? moduleId,
      scrollPosition: num(b.scrollPosition),
      timestamp: str(b.timestamp) ?? new Date(0).toISOString(),
      completed: bool(b.completed, false),
    }];
  });
  return uniqueBy(rows, (b) => b.lessonId);
}

/**
 * Reads progress in the current shape or the pre-version shape, where completion lived in both
 * `userProgress.lessonsCompleted` and `pathwayProgress.completedLessons`. The result holds their union.
 */
export function toProgressData(raw: unknown): ProgressData {
  const s = bag(raw);
  const user = bag(s.userProgress);
  const pathway = bag(s.pathwayProgress);
  const streak = bag(s.streak);
  const lastRead = bag(s.lastRead);
  const lastViewed = bag(s.lastViewedLesson);

  const completed = [...new Set([...strings(s.completed), ...strings(user.lessonsCompleted), ...strings(pathway.completedLessons)])];
  // `totalXP` only counted lesson rewards, so it stands in only when the main counter is missing.
  const xp = Math.max(num(s.xp), num(user.xp)) || num(pathway.totalXP);
  const current = Math.max(num(streak.current), num(user.currentStreak));
  const moduleId = str(lastRead.moduleId) ?? str(lastViewed.moduleId);
  const lessonId = str(lastRead.lessonId) ?? str(lastViewed.lessonId);

  return {
    completed,
    xp,
    level: Math.max(num(s.level), num(user.level), levelForXp(xp)),
    streak: {
      current,
      longest: Math.max(num(streak.longest), num(s.longestStreak), current),
      lastActiveDate: str(streak.lastActiveDate) ?? str(user.lastActivityDate),
    },
    lastRead: moduleId && lessonId
      ? { moduleId, lessonId, at: str(lastRead.at) ?? str(lastViewed.timestamp) ?? new Date(0).toISOString() }
      : null,
    starredCards: starred(s.starredCards),
    bookmarks: bookmarks(s.bookmarks),
    readingLog: parseLog(s.readingLog),
    reviewedAt: parseReviewed(s.reviewedAt),
  };
}

/** Reads prefs in the current shape or the pre-version user store shape (`profile`, `settings`, paywall fields). */
export function toPrefsData(raw: unknown): PrefsData {
  const s = bag(raw);
  const reader = bag(s.reader);
  const fontScale = typeof reader.fontScale === 'number' ? clamp(reader.fontScale, READER_LIMITS.fontScale) : DEFAULT_READER.fontScale;
  const wpm = num(reader.wpm) ? Math.round(clamp(num(reader.wpm), READER_LIMITS.wpm)) : DEFAULT_READER.wpm;
  const reviewSeconds = num(reader.reviewSeconds) ? Math.round(clamp(num(reader.reviewSeconds), READER_LIMITS.reviewSeconds)) : DEFAULT_READER.reviewSeconds;
  return {
    name: str(s.name) ?? str(bag(s.profile).name),
    favoriteModules: [...new Set(strings(s.favoriteModules))],
    reader: {
      mode: READER_MODES.find((m) => m === reader.mode) ?? DEFAULT_READER.mode,
      theme: THEME_CHOICES.find((t) => t === reader.theme) ?? DEFAULT_READER.theme,
      quizzes: bool(reader.quizzes, DEFAULT_READER.quizzes),
      showXp: bool(reader.showXp, DEFAULT_READER.showXp),
      showStreak: bool(reader.showStreak, DEFAULT_READER.showStreak),
      celebrations: bool(reader.celebrations, DEFAULT_READER.celebrations),
      autoNext: bool(reader.autoNext, DEFAULT_READER.autoNext),
      endless: bool(reader.endless, DEFAULT_READER.endless),
      fontScale,
      wpm,
      reviewSeconds,
    },
    libraryView: LIBRARY_VIEWS.find((v) => v === s.libraryView) ?? EMPTY_PREFS.libraryView,
  };
}

/** Union of two copies of the same reader's progress. Neither side can remove what the other has. */
export function mergeProgress(a: ProgressData, b: ProgressData): ProgressData {
  const aDate = a.streak.lastActiveDate ?? '';
  const bDate = b.streak.lastActiveDate ?? '';
  const latest = aDate === bDate ? (a.streak.current >= b.streak.current ? a : b) : aDate > bDate ? a : b;
  const xp = Math.max(a.xp, b.xp);
  return {
    completed: [...new Set([...a.completed, ...b.completed])],
    xp,
    level: Math.max(a.level, b.level, levelForXp(xp)),
    streak: {
      current: latest.streak.current,
      longest: Math.max(a.streak.longest, b.streak.longest),
      lastActiveDate: latest.streak.lastActiveDate,
    },
    lastRead: !b.lastRead ? a.lastRead : !a.lastRead ? b.lastRead : a.lastRead.at >= b.lastRead.at ? a.lastRead : b.lastRead,
    starredCards: uniqueBy([...a.starredCards, ...b.starredCards], (c) => c.cardId),
    bookmarks: uniqueBy([...a.bookmarks, ...b.bookmarks], (m) => m.lessonId),
    readingLog: mergeLogs(a.readingLog, b.readingLog),
    reviewedAt: mergeReviewed(a.reviewedAt, b.reviewedAt),
  };
}

/** This device's reading choices win. Favourites are a union and a missing name is filled in. */
export function mergePrefs(local: PrefsData, remote: PrefsData): PrefsData {
  return {
    name: local.name ?? remote.name,
    favoriteModules: [...new Set([...local.favoriteModules, ...remote.favoriteModules])],
    reader: local.reader,
    libraryView: local.libraryView,
  };
}

const utcDay = (d: Date): string => d.toISOString().slice(0, 10);

/** The streak after reading on `now`: same day keeps it, the next day extends it, a gap restarts at 1. */
export function streakAfterReading(streak: Streak, now: Date): Streak {
  const today = utcDay(now);
  if (streak.lastActiveDate === today && streak.current > 0) return streak;
  const yesterday = utcDay(new Date(now.getTime() - 86_400_000));
  const current = streak.lastActiveDate === yesterday ? streak.current + 1 : 1;
  return { current, longest: Math.max(streak.longest, current), lastActiveDate: today };
}

/** The streak to show: a stored streak that was not kept up yesterday or today reads as 0. */
export function liveStreak(streak: Streak, now: Date): number {
  const today = utcDay(now);
  const yesterday = utcDay(new Date(now.getTime() - 86_400_000));
  return streak.lastActiveDate === today || streak.lastActiveDate === yesterday ? streak.current : 0;
}
