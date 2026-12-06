import { createStore } from 'zustand/vanilla';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import {
  HINT_COST,
  MAX_HINTS_PER_SESSION,
  type GameScore,
  type GameType,
} from '../types/index.ts';

export interface GameState {
  gameScores: GameScore[];
  totalGamesPlayed: number;
  totalGameXP: number;
  hintsUsedThisSession: number;

  addScore: (score: GameScore) => void;
  getHighScore: (lessonId: string, gameType: GameType) => GameScore | null;
  getScoresForLesson: (lessonId: string) => GameScore[];
  getLessonsPlayed: () => string[];

  useHint: () => boolean;
  resetSessionHints: () => void;
  canUseHint: () => boolean;
  resetGameData: () => void;
}

/**
 * Creates a platform-agnostic mini-game store backed by the provided StateStorage.
 */
export function createGameStore(
  storage: StateStorage,
  getXP: () => number,
  deductXP: (amount: number) => boolean,
  onMutate?: () => void
) {
  return createStore<GameState>()(
    persist(
      (set, get) => ({
        gameScores: [],
        totalGamesPlayed: 0,
        totalGameXP: 0,
        hintsUsedThisSession: 0,

        addScore: (score) => {
          set((state) => ({
            gameScores: [...state.gameScores, score],
            totalGamesPlayed: state.totalGamesPlayed + 1,
            totalGameXP: state.totalGameXP + score.xpEarned,
          }));
          onMutate?.();
        },

        getHighScore: (lessonId, gameType) => {
          const scores = get().gameScores.filter(
            (s) => s.lessonId === lessonId && s.gameType === gameType
          );
          if (scores.length === 0) return null;
          return scores.reduce((best, s) => (s.score > best.score ? s : best), scores[0]);
        },

        getScoresForLesson: (lessonId) =>
          get().gameScores.filter((s) => s.lessonId === lessonId),

        getLessonsPlayed: () => [...new Set(get().gameScores.map((s) => s.lessonId))],

        useHint: () => {
          if (get().hintsUsedThisSession >= MAX_HINTS_PER_SESSION) return false;
          if (!deductXP(HINT_COST)) return false;
          set((state) => ({ hintsUsedThisSession: state.hintsUsedThisSession + 1 }));
          return true;
        },

        resetSessionHints: () => set({ hintsUsedThisSession: 0 }),

        canUseHint: () =>
          get().hintsUsedThisSession < MAX_HINTS_PER_SESSION && getXP() >= HINT_COST,

        resetGameData: () =>
          set({
            gameScores: [],
            totalGamesPlayed: 0,
            totalGameXP: 0,
            hintsUsedThisSession: 0,
          }),
      }),
      {
        name: 'gyanmarg-games',
        storage: createJSONStorage(() => storage),
        partialize: (state) => ({
          gameScores: state.gameScores,
          totalGamesPlayed: state.totalGamesPlayed,
          totalGameXP: state.totalGameXP,
        }),
      }
    )
  );
}
