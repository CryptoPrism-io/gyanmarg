import type {
  Achievement,
  FlashcardWithScheduling,
  LessonBookmark,
  ReviewHistoryEntry,
  StarredCard,
  SyncStorePayload,
} from '../types/index.ts';
import { XP_PER_LEVEL } from '../store/progressStore.ts';

const MAX_REVIEW_HISTORY = 1000;

function unionStrings(a: string[] = [], b: string[] = []): string[] {
  return [...new Set([...a, ...b])];
}

function mergeByKey<T>(
  a: T[] = [],
  b: T[] = [],
  getKey: (item: T) => string,
  pickWinner: (first: T, second: T) => T
): T[] {
  const map = new Map<string, T>();
  for (const item of a) map.set(getKey(item), item);
  for (const item of b) {
    const key = getKey(item);
    const existing = map.get(key);
    map.set(key, existing ? pickWinner(existing, item) : item);
  }
  return [...map.values()];
}

function pickLatestISO(a?: string, b?: string): boolean {
  return (b ?? '') > (a ?? '');
}

function mergeAchievements(a: Achievement[] = [], b: Achievement[] = []): Achievement[] {
  return mergeByKey(a, b, (x) => x.id, (x, y) => (x.unlockedAt <= y.unlockedAt ? x : y));
}

function mergeBookmarks(a: LessonBookmark[] = [], b: LessonBookmark[] = []): LessonBookmark[] {
  return mergeByKey(
    a,
    b,
    (x) => x.lessonId,
    (x, y) => (pickLatestISO(x.timestamp, y.timestamp) ? y : x)
  );
}

function mergeStarredCards(a: StarredCard[] = [], b: StarredCard[] = []): StarredCard[] {
  return mergeByKey(
    a,
    b,
    (x) => x.cardId,
    (x, y) => (pickLatestISO(x.starredAt, y.starredAt) ? y : x)
  );
}

function mergeFlashcards(
  a: FlashcardWithScheduling[] = [],
  b: FlashcardWithScheduling[] = []
): FlashcardWithScheduling[] {
  return mergeByKey(a, b, (x) => x.id, (x, y) => {
    if (x.lastReviewedAt || y.lastReviewedAt) {
      return pickLatestISO(x.lastReviewedAt, y.lastReviewedAt) ? y : x;
    }
    return y.repetitions > x.repetitions ? y : x;
  });
}

function mergeReviewHistory(
  a: ReviewHistoryEntry[] = [],
  b: ReviewHistoryEntry[] = []
): ReviewHistoryEntry[] {
  const merged = mergeByKey(
    a,
    b,
    (x) => `${x.cardId}:${x.reviewedAt}`,
    (x) => x
  );
  merged.sort((x, y) => x.reviewedAt.localeCompare(y.reviewedAt));
  return merged.slice(-MAX_REVIEW_HISTORY);
}

/**
 * Deterministically merges local and remote user store payloads without losing
 * offline progress or higher XP/streaks.
 */
export function mergeUserPayloads(
  local: SyncStorePayload,
  remote: SyncStorePayload
): SyncStorePayload {
  const mergedXP = Math.max(local.progress.userProgress.xp, remote.progress.userProgress.xp);
  const mergedLevel = Math.floor(mergedXP / XP_PER_LEVEL) + 1;
  const mergedLessons = unionStrings(
    local.progress.userProgress.lessonsCompleted,
    remote.progress.userProgress.lessonsCompleted
  );
  const mergedAchievements = mergeAchievements(
    local.progress.achievements,
    remote.progress.achievements
  );
  const mergedLastActivity =
    local.progress.userProgress.lastActivityDate >= remote.progress.userProgress.lastActivityDate
      ? local.progress.userProgress.lastActivityDate
      : remote.progress.userProgress.lastActivityDate;

  const useRemoteProfile = pickLatestISO(
    local.user.profile?.updatedAt ?? local.user.profile?.createdAt,
    remote.user.profile?.updatedAt ?? remote.user.profile?.createdAt
  );

  return {
    user: {
      profile: useRemoteProfile
        ? remote.user.profile ?? local.user.profile
        : local.user.profile ?? remote.user.profile,
      isOnboarded: local.user.isOnboarded || remote.user.isOnboarded,
      settings: useRemoteProfile ? remote.user.settings : local.user.settings,
      favoriteModules: unionStrings(local.user.favoriteModules, remote.user.favoriteModules),
    },
    progress: {
      userProgress: {
        xp: mergedXP,
        level: mergedLevel,
        habitsCompleted: Math.max(
          local.progress.userProgress.habitsCompleted,
          remote.progress.userProgress.habitsCompleted
        ),
        deepWorkMinutes: Math.max(
          local.progress.userProgress.deepWorkMinutes,
          remote.progress.userProgress.deepWorkMinutes
        ),
        lessonsCompleted: mergedLessons,
        achievements: unionStrings(
          local.progress.userProgress.achievements,
          remote.progress.userProgress.achievements
        ),
        currentStreak: Math.max(
          local.progress.userProgress.currentStreak,
          remote.progress.userProgress.currentStreak
        ),
        lastActivityDate: mergedLastActivity,
      },
      pathwayProgress: {
        completedLessons: unionStrings(
          local.progress.pathwayProgress.completedLessons,
          remote.progress.pathwayProgress.completedLessons
        ),
        currentLesson:
          local.progress.pathwayProgress.currentLesson ??
          remote.progress.pathwayProgress.currentLesson,
        totalXP: Math.max(
          local.progress.pathwayProgress.totalXP,
          remote.progress.pathwayProgress.totalXP
        ),
        streakDays: Math.max(
          local.progress.pathwayProgress.streakDays,
          remote.progress.pathwayProgress.streakDays
        ),
        lastActivity:
          local.progress.pathwayProgress.lastActivity >= remote.progress.pathwayProgress.lastActivity
            ? local.progress.pathwayProgress.lastActivity
            : remote.progress.pathwayProgress.lastActivity,
      },
      achievements: mergedAchievements,
      bookmarks: mergeBookmarks(local.progress.bookmarks, remote.progress.bookmarks),
      lastViewedLesson: pickLatestISO(
        local.progress.lastViewedLesson?.timestamp,
        remote.progress.lastViewedLesson?.timestamp
      )
        ? remote.progress.lastViewedLesson
        : local.progress.lastViewedLesson,
      weeklyChallenge: local.progress.weeklyChallenge ?? remote.progress.weeklyChallenge,
      challengeCompletions: mergeByKey(
        local.progress.challengeCompletions,
        remote.progress.challengeCompletions,
        (c) => c.challengeId,
        (x, y) => (pickLatestISO(x.completedAt, y.completedAt) ? y : x)
      ),
      starredCards: mergeStarredCards(local.progress.starredCards, remote.progress.starredCards),
      longestStreak: Math.max(local.progress.longestStreak, remote.progress.longestStreak),
      streakFreezes: Math.max(local.progress.streakFreezes, remote.progress.streakFreezes),
      lastFreezeUsed: local.progress.lastFreezeUsed ?? remote.progress.lastFreezeUsed,
      freezeRefreshDate:
        local.progress.freezeRefreshDate >= remote.progress.freezeRefreshDate
          ? local.progress.freezeRefreshDate
          : remote.progress.freezeRefreshDate,
    },
    habits: {
      habits:
        local.habits.habits.length >= remote.habits.habits.length
          ? local.habits.habits
          : remote.habits.habits,
      completions:
        local.habits.completions.length >= remote.habits.completions.length
          ? local.habits.completions
          : remote.habits.completions,
    },
    spacedRepetition: {
      unlockedCards: mergeFlashcards(
        local.spacedRepetition.unlockedCards,
        remote.spacedRepetition.unlockedCards
      ),
      reviewHistory: mergeReviewHistory(
        local.spacedRepetition.reviewHistory,
        remote.spacedRepetition.reviewHistory
      ),
      lastReviewDate:
        (local.spacedRepetition.lastReviewDate ?? '') >=
        (remote.spacedRepetition.lastReviewDate ?? '')
          ? local.spacedRepetition.lastReviewDate
          : remote.spacedRepetition.lastReviewDate,
      totalReviews: Math.max(
        local.spacedRepetition.totalReviews,
        remote.spacedRepetition.totalReviews
      ),
    },
  };
}
