import { createStore } from 'zustand/vanilla';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import type {
  Achievement,
  ChallengeCompletion,
  LessonBookmark,
  PathwayProgress,
  StarredCard,
  UserProgress,
  WeeklyChallenge,
} from '../types/index.ts';

export const XP_PER_LEVEL = 500;

const todayISO = () => new Date().toISOString().split('T')[0];

const weeklyTemplates: Omit<
  WeeklyChallenge,
  'id' | 'startDate' | 'endDate' | 'current' | 'completed' | 'claimed'
>[] = [
  { title: 'Knowledge Seeker', description: 'Complete 7 lessons this week', target: 7, metric: 'lessons', xpReward: 500 },
  { title: 'XP Hunter', description: 'Earn 1000 XP this week', target: 1000, metric: 'xp', xpReward: 300 },
  { title: 'Deep Focus', description: 'Complete 300 minutes of deep work', target: 300, metric: 'deepWork', xpReward: 400 },
  { title: 'Memory Palace', description: 'Review 50 flashcards', target: 50, metric: 'reviews', xpReward: 400 },
];

export interface ProgressState {
  userProgress: UserProgress;
  pathwayProgress: PathwayProgress;
  achievements: Achievement[];
  bookmarks: LessonBookmark[];
  lastViewedLesson: LessonBookmark | null;
  weeklyChallenge: WeeklyChallenge | null;
  challengeCompletions: ChallengeCompletion[];
  starredCards: StarredCard[];
  longestStreak: number;
  streakFreezes: number;
  lastFreezeUsed: string | null;
  freezeRefreshDate: string;
  pendingLevelUp: number | null;

  addXP: (amount: number) => void;
  addMicroXP: (amount: number) => void;
  deductXP: (amount: number) => boolean;
  getXPForNextLevel: () => number;
  getCurrentLevelXP: () => number;
  getLevelProgress: () => number;
  clearPendingLevelUp: () => void;

  completeLesson: (lessonId: string, xpReward: number) => void;
  isLessonCompleted: (lessonId: string) => boolean;

  bookmarkLesson: (bookmark: Omit<LessonBookmark, 'timestamp'>) => void;
  removeBookmark: (lessonId: string) => void;
  updateLessonProgress: (
    lessonId: string,
    pathwayId: string,
    moduleId: string,
    scrollPosition: number
  ) => void;

  unlockAchievement: (achievementId: string, xpReward: number) => void;
  hasAchievement: (achievementId: string) => boolean;

  addDeepWorkMinutes: (minutes: number) => void;
  updateStreak: () => void;
  useStreakFreeze: () => boolean;

  generateWeeklyChallenge: () => void;
  updateWeeklyProgress: (metric: WeeklyChallenge['metric'], amount: number) => void;
  claimWeeklyReward: () => void;

  incrementHabitsCompleted: () => void;
  incrementReviewCount: () => void;

  completeChallenge: (challengeId: string, response: string, xpReward: number) => void;
  isChallengeCompleted: (challengeId: string) => boolean;

  starCard: (card: Omit<StarredCard, 'starredAt'>) => void;
  unstarCard: (cardId: string) => void;
  isCardStarred: (cardId: string) => boolean;

  resetProgress: () => void;
}

export function createDefaultProgressState() {
  const today = todayISO();
  return {
    userProgress: {
      xp: 0,
      level: 1,
      habitsCompleted: 0,
      deepWorkMinutes: 0,
      lessonsCompleted: [] as string[],
      achievements: [] as string[],
      currentStreak: 0,
      lastActivityDate: today,
    },
    pathwayProgress: {
      completedLessons: [] as string[],
      currentLesson: null as string | null,
      totalXP: 0,
      streakDays: 0,
      lastActivity: new Date().toISOString(),
    },
    achievements: [] as Achievement[],
    bookmarks: [] as LessonBookmark[],
    lastViewedLesson: null as LessonBookmark | null,
    weeklyChallenge: null as WeeklyChallenge | null,
    challengeCompletions: [] as ChallengeCompletion[],
    starredCards: [] as StarredCard[],
    longestStreak: 0,
    streakFreezes: 1,
    lastFreezeUsed: null as string | null,
    freezeRefreshDate: today,
    pendingLevelUp: null as number | null,
  };
}

/**
 * Creates a platform-agnostic progress store backed by the provided StateStorage.
 */
export function createProgressStore(storage: StateStorage, onMutate?: () => void) {
  return createStore<ProgressState>()(
    persist(
      (set, get) => ({
        ...createDefaultProgressState(),

        addXP: (amount) => {
          const state = get();
          const newXP = state.userProgress.xp + amount;
          const oldLevel = state.userProgress.level;
          const newLevel = Math.floor(newXP / XP_PER_LEVEL) + 1;

          set({
            userProgress: { ...state.userProgress, xp: newXP, level: newLevel },
            pathwayProgress: { ...state.pathwayProgress, totalXP: state.pathwayProgress.totalXP + amount },
            pendingLevelUp: newLevel > oldLevel ? newLevel : state.pendingLevelUp,
          });
          get().updateWeeklyProgress('xp', amount);
          onMutate?.();
        },

        addMicroXP: (amount) => {
          set((state) => {
            const newXP = state.userProgress.xp + amount;
            return {
              userProgress: {
                ...state.userProgress,
                xp: newXP,
                level: Math.floor(newXP / XP_PER_LEVEL) + 1,
              },
              pathwayProgress: {
                ...state.pathwayProgress,
                totalXP: state.pathwayProgress.totalXP + amount,
              },
            };
          });
          onMutate?.();
        },

        deductXP: (amount) => {
          const state = get();
          if (state.userProgress.xp < amount) return false;
          set({
            userProgress: { ...state.userProgress, xp: state.userProgress.xp - amount },
          });
          onMutate?.();
          return true;
        },

        getXPForNextLevel: () => get().userProgress.level * XP_PER_LEVEL,
        getCurrentLevelXP: () => get().userProgress.xp % XP_PER_LEVEL,
        getLevelProgress: () => ((get().userProgress.xp % XP_PER_LEVEL) / XP_PER_LEVEL) * 100,
        clearPendingLevelUp: () => set({ pendingLevelUp: null }),

        completeLesson: (lessonId, xpReward) => {
          const state = get();
          if (state.userProgress.lessonsCompleted.includes(lessonId)) return;

          set({
            userProgress: {
              ...state.userProgress,
              lessonsCompleted: [...state.userProgress.lessonsCompleted, lessonId],
            },
            pathwayProgress: {
              ...state.pathwayProgress,
              completedLessons: [...state.pathwayProgress.completedLessons, lessonId],
              lastActivity: new Date().toISOString(),
            },
          });

          get().addXP(xpReward);
          get().updateStreak();
          get().updateWeeklyProgress('lessons', 1);
        },

        isLessonCompleted: (lessonId) => get().userProgress.lessonsCompleted.includes(lessonId),

        bookmarkLesson: (bookmark) => {
          const entry: LessonBookmark = { ...bookmark, timestamp: new Date().toISOString() };
          set((state) => ({
            bookmarks: [entry, ...state.bookmarks.filter((b) => b.lessonId !== bookmark.lessonId)],
          }));
          onMutate?.();
        },

        removeBookmark: (lessonId) => {
          set((state) => ({
            bookmarks: state.bookmarks.filter((b) => b.lessonId !== lessonId),
          }));
          onMutate?.();
        },

        updateLessonProgress: (lessonId, pathwayId, moduleId, scrollPosition) => {
          set({
            lastViewedLesson: {
              lessonId,
              pathwayId,
              moduleId,
              scrollPosition,
              timestamp: new Date().toISOString(),
            },
          });
        },

        unlockAchievement: (achievementId, xpReward) => {
          const state = get();
          if (state.userProgress.achievements.includes(achievementId)) return;

          set({
            userProgress: {
              ...state.userProgress,
              achievements: [...state.userProgress.achievements, achievementId],
            },
            achievements: [
              ...state.achievements,
              { id: achievementId, unlockedAt: new Date().toISOString() },
            ],
          });
          get().addXP(xpReward);
        },

        hasAchievement: (achievementId) => get().userProgress.achievements.includes(achievementId),

        addDeepWorkMinutes: (minutes) => {
          set((state) => ({
            userProgress: {
              ...state.userProgress,
              deepWorkMinutes: state.userProgress.deepWorkMinutes + minutes,
            },
          }));
          get().updateWeeklyProgress('deepWork', minutes);
          onMutate?.();
        },

        updateStreak: () => {
          const state = get();
          const today = todayISO();
          const last = state.userProgress.lastActivityDate;
          if (last === today) return;

          const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
          const nextStreak = last === yesterday ? state.userProgress.currentStreak + 1 : 1;
          const nextLongest = Math.max(state.longestStreak, nextStreak);

          set({
            userProgress: {
              ...state.userProgress,
              currentStreak: nextStreak,
              lastActivityDate: today,
            },
            pathwayProgress: { ...state.pathwayProgress, streakDays: nextStreak },
            longestStreak: nextLongest,
          });
          onMutate?.();
        },

        useStreakFreeze: () => {
          const state = get();
          if (state.streakFreezes <= 0) return false;
          set({
            streakFreezes: state.streakFreezes - 1,
            lastFreezeUsed: todayISO(),
          });
          onMutate?.();
          return true;
        },

        generateWeeklyChallenge: () => {
          const template = weeklyTemplates[Math.floor(Math.random() * weeklyTemplates.length)];
          const now = new Date();
          const end = new Date(now.getTime() + 7 * 86400000);
          set({
            weeklyChallenge: {
              ...template,
              id: `wk-${now.toISOString().split('T')[0]}`,
              startDate: now.toISOString(),
              endDate: end.toISOString(),
              current: 0,
              completed: false,
              claimed: false,
            },
          });
          onMutate?.();
        },

        updateWeeklyProgress: (metric, amount) => {
          const wc = get().weeklyChallenge;
          if (!wc || wc.metric !== metric || wc.completed) return;
          const nextCurrent = Math.min(wc.target, wc.current + amount);
          set({
            weeklyChallenge: {
              ...wc,
              current: nextCurrent,
              completed: nextCurrent >= wc.target,
            },
          });
        },

        claimWeeklyReward: () => {
          const wc = get().weeklyChallenge;
          if (!wc || !wc.completed || wc.claimed) return;
          set({ weeklyChallenge: { ...wc, claimed: true } });
          get().addXP(wc.xpReward);
        },

        incrementHabitsCompleted: () => {
          set((state) => ({
            userProgress: {
              ...state.userProgress,
              habitsCompleted: state.userProgress.habitsCompleted + 1,
            },
          }));
          onMutate?.();
        },

        incrementReviewCount: () => {
          get().updateWeeklyProgress('reviews', 1);
        },

        completeChallenge: (challengeId, response, xpReward) => {
          const state = get();
          if (state.challengeCompletions.some((c) => c.challengeId === challengeId)) return;
          set({
            challengeCompletions: [
              ...state.challengeCompletions,
              {
                challengeId,
                response,
                xpEarned: xpReward,
                completedAt: new Date().toISOString(),
              },
            ],
          });
          get().addXP(xpReward);
        },

        isChallengeCompleted: (challengeId) =>
          get().challengeCompletions.some((c) => c.challengeId === challengeId),

        starCard: (card) => {
          set((state) => {
            if (state.starredCards.some((c) => c.cardId === card.cardId)) return state;
            return {
              starredCards: [
                { ...card, starredAt: new Date().toISOString() },
                ...state.starredCards,
              ],
            };
          });
          onMutate?.();
        },

        unstarCard: (cardId) => {
          set((state) => ({
            starredCards: state.starredCards.filter((c) => c.cardId !== cardId),
          }));
          onMutate?.();
        },

        isCardStarred: (cardId) => get().starredCards.some((c) => c.cardId === cardId),

        resetProgress: () => set(createDefaultProgressState()),
      }),
      {
        name: 'gyanmarg-progress',
        storage: createJSONStorage(() => storage),
        partialize: (state) => ({
          userProgress: state.userProgress,
          pathwayProgress: state.pathwayProgress,
          achievements: state.achievements,
          bookmarks: state.bookmarks,
          lastViewedLesson: state.lastViewedLesson,
          weeklyChallenge: state.weeklyChallenge,
          challengeCompletions: state.challengeCompletions,
          starredCards: state.starredCards,
          longestStreak: state.longestStreak,
          streakFreezes: state.streakFreezes,
          lastFreezeUsed: state.lastFreezeUsed,
          freezeRefreshDate: state.freezeRefreshDate,
        }),
      }
    )
  );
}
