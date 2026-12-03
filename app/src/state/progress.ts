import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { analytics } from '@/lib/analytics';
import { KEYS, STORE_VERSION } from './keys';
import {
  EMPTY_PROGRESS, levelForXp, mergeProgress, streakAfterReading, toProgressData,
  type ProgressData, type StarredCard,
} from './migrate';

interface ProgressActions {
  /** Records a finished lesson once. Reading it again changes nothing. */
  completeLesson: (lessonId: string, xpReward: number) => void;
  setLastRead: (moduleId: string, lessonId: string) => void;
  toggleStar: (card: Omit<StarredCard, 'starredAt'>) => void;
  unstar: (cardId: string) => void;
  /** Unions another copy (cloud, backup file) into this one. */
  mergeIn: (other: ProgressData) => void;
  reset: () => void;
}

export type ProgressState = ProgressData & ProgressActions;

export const progressData = (s: ProgressState): ProgressData => ({
  completed: s.completed,
  xp: s.xp,
  level: s.level,
  streak: s.streak,
  lastRead: s.lastRead,
  starredCards: s.starredCards,
  bookmarks: s.bookmarks,
});

export const useProgress = create<ProgressState>()(
  persist(
    (set, get) => ({
      ...EMPTY_PROGRESS,

      completeLesson: (lessonId, xpReward) => {
        if (get().completed.includes(lessonId)) return;
        analytics.track('lesson_completed', { lesson_id: lessonId, xp_reward: xpReward });
        set((s) => {
          const xp = s.xp + xpReward;
          return {
            completed: [...s.completed, lessonId],
            xp,
            level: Math.max(s.level, levelForXp(xp)),
            streak: streakAfterReading(s.streak, new Date()),
          };
        });
      },

      setLastRead: (moduleId, lessonId) => {
        const last = get().lastRead;
        if (last?.moduleId === moduleId && last.lessonId === lessonId) return;
        set({ lastRead: { moduleId, lessonId, at: new Date().toISOString() } });
      },

      toggleStar: (card) =>
        set((s) => ({
          starredCards: s.starredCards.some((c) => c.cardId === card.cardId)
            ? s.starredCards.filter((c) => c.cardId !== card.cardId)
            : [...s.starredCards, { ...card, starredAt: new Date().toISOString() }],
        })),

      unstar: (cardId) => set((s) => ({ starredCards: s.starredCards.filter((c) => c.cardId !== cardId) })),

      mergeIn: (other) => set((s) => mergeProgress(progressData(s), other)),

      reset: () => set(EMPTY_PROGRESS),
    }),
    {
      name: KEYS.progress,
      version: STORE_VERSION,
      migrate: (persisted) => toProgressData(persisted),
      partialize: progressData,
    },
  ),
);
