/**
 * The cloud document keeps the shape older app versions wrote, because a reader's other devices may
 * still run one. These functions convert at that boundary; the rest of the app never sees the old shape.
 */
import {
  mergePrefs, mergeProgress, toPrefsData, toProgressData,
  type PrefsData, type ProgressData,
} from '@/state/migrate';

type Bag = Record<string, unknown>;
const bag = (v: unknown): Bag => (v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Bag) : {});

export interface CloudDoc {
  uid?: string;
  user?: unknown;
  progress?: unknown;
  habits?: unknown;
  spacedRepetition?: unknown;
}

export interface LocalCopy {
  progress: ProgressData;
  prefs: PrefsData;
  /** Parsed `state` of the flashcard key, or null when this device has none. */
  spacedRepetition: unknown | null;
}

export interface SyncPlan {
  /** What this device should hold after the sync. */
  local: LocalCopy;
  /** Fields to send, or null when the cloud copy already equals the merged copy. */
  push: { user: Bag; progress: Bag; habits: Bag; spacedRepetition: Bag } | null;
}

/** Writes progress over `base` (the cloud's current progress), so fields this version no longer tracks survive. */
export function toCloudProgress(p: ProgressData, base: unknown): Bag {
  const b = bag(base);
  const user = bag(b.userProgress);
  const pathway = bag(b.pathwayProgress);
  const today = new Date().toISOString().slice(0, 10);
  return {
    achievements: [],
    weeklyChallenge: null,
    challengeCompletions: [],
    streakFreezes: 1,
    lastFreezeUsed: null,
    freezeRefreshDate: today,
    ...b,
    userProgress: {
      habitsCompleted: 0,
      deepWorkMinutes: 0,
      achievements: [],
      ...user,
      xp: p.xp,
      level: p.level,
      lessonsCompleted: p.completed,
      currentStreak: p.streak.current,
      lastActivityDate: p.streak.lastActiveDate ?? today,
    },
    pathwayProgress: {
      currentLesson: null,
      streakDays: 0,
      lastActivity: new Date(0).toISOString(),
      ...pathway,
      completedLessons: p.completed,
      totalXP: Math.max(typeof pathway.totalXP === 'number' ? pathway.totalXP : 0, 0),
    },
    longestStreak: p.streak.longest,
    starredCards: p.starredCards,
    bookmarks: p.bookmarks,
    readingLog: p.readingLog,
    reviewedAt: p.reviewedAt,
    lastViewedLesson: p.lastRead
      ? {
          lessonId: p.lastRead.lessonId,
          pathwayId: p.lastRead.moduleId,
          moduleId: p.lastRead.moduleId,
          scrollPosition: 0,
          timestamp: p.lastRead.at,
          completed: p.completed.includes(p.lastRead.lessonId),
        }
      : null,
  };
}

export function toCloudUser(p: PrefsData, base: unknown): Bag {
  const b = bag(base);
  const profile = bag(b.profile);
  return {
    settings: { theme: 'dark', notifications: false, soundEnabled: false, dailyReminder: null },
    ...b,
    profile: p.name || b.profile ? { ...profile, name: p.name ?? profile.name ?? '' } : null,
    isOnboarded: true,
    favoriteModules: p.favoriteModules,
    reader: p.reader,
  };
}

function mergeSpaced(local: unknown | null, remote: unknown): Bag {
  const l = bag(local);
  const r = bag(remote);
  const cards = (v: unknown) => (Array.isArray(v) ? v.map(bag) : []);
  const seen = new Set<unknown>();
  const unlockedCards = [...cards(l.unlockedCards), ...cards(r.unlockedCards)].filter((c) => {
    if (seen.has(c.id)) return false;
    seen.add(c.id);
    return true;
  });
  const seenReview = new Set<string>();
  const reviewHistory = [...cards(r.reviewHistory), ...cards(l.reviewHistory)]
    .filter((e) => {
      const k = `${String(e.cardId)}@${String(e.timestamp)}`;
      if (seenReview.has(k)) return false;
      seenReview.add(k);
      return true;
    })
    .sort((x, y) => String(x.timestamp).localeCompare(String(y.timestamp)))
    .slice(-1000);
  const dates = [l.lastReviewDate, r.lastReviewDate].filter((d): d is string => typeof d === 'string').sort();
  return {
    ...r,
    ...l,
    unlockedCards,
    reviewHistory,
    lastReviewDate: dates[dates.length - 1] ?? null,
    totalReviews: Math.max(Number(l.totalReviews) || 0, Number(r.totalReviews) || 0),
  };
}

// Key order differs between this device and the cloud copy, so compare with sorted keys.
function stable(v: unknown): string {
  return JSON.stringify(v, (_k, val) =>
    val !== null && typeof val === 'object' && !Array.isArray(val)
      ? Object.fromEntries(Object.entries(val as Bag).sort(([a], [b]) => a.localeCompare(b)))
      : val,
  );
}

/**
 * One sync step. Both sides end up with the union: completed lessons from either, the higher XP,
 * the streak with the later date. An empty device therefore can never shrink the cloud copy.
 */
export function planSync(local: LocalCopy, cloud: CloudDoc | null): SyncPlan {
  const progress = cloud ? mergeProgress(local.progress, toProgressData(cloud.progress)) : local.progress;
  const prefs = cloud ? mergePrefs(local.prefs, toPrefsData(cloud.user)) : local.prefs;
  const hasSpaced = local.spacedRepetition !== null || (cloud?.spacedRepetition !== undefined && cloud.spacedRepetition !== null);
  const spaced = mergeSpaced(local.spacedRepetition, cloud?.spacedRepetition);

  const push = {
    user: toCloudUser(prefs, cloud?.user),
    progress: toCloudProgress(progress, cloud?.progress),
    habits: { habits: [], completions: [], ...bag(cloud?.habits) },
    spacedRepetition: { unlockedCards: [], reviewHistory: [], lastReviewDate: null, totalReviews: 0, ...spaced },
  };
  const unchanged = cloud !== null
    && stable(push.user) === stable(cloud.user)
    && stable(push.progress) === stable(cloud.progress)
    && stable(push.habits) === stable(cloud.habits)
    && stable(push.spacedRepetition) === stable(cloud.spacedRepetition);

  return {
    local: { progress, prefs, spacedRepetition: hasSpaced ? spaced : null },
    push: unchanged ? null : push,
  };
}
