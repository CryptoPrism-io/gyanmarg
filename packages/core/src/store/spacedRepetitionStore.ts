import { createStore } from 'zustand/vanilla';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import type {
  FlashcardWithScheduling,
  ReviewHistoryEntry,
  ReviewRating,
  SpacedRepetitionCard,
} from '../types/index.ts';

export interface SpacedRepetitionState {
  unlockedCards: FlashcardWithScheduling[];
  reviewHistory: ReviewHistoryEntry[];
  lastReviewDate: string | null;
  totalReviews: number;

  unlockCards: (cards: SpacedRepetitionCard[]) => void;
  reviewCard: (cardId: string, rating: ReviewRating) => void;
  getDueCards: (pathwayId?: string) => FlashcardWithScheduling[];
  getTodaysDueCount: (pathwayId?: string) => number;
  getMasteredCount: () => number;
  resetCard: (cardId: string) => void;
  resetAll: () => void;
}

const todayISO = () => new Date().toISOString().split('T')[0];

function getNextReviewDate(interval: number): string {
  const date = new Date();
  date.setDate(date.getDate() + interval);
  return date.toISOString().split('T')[0];
}

/**
 * Pure SM-2 spaced repetition calculation.
 */
export function calculateSM2(
  card: Pick<FlashcardWithScheduling, 'easeFactor' | 'interval' | 'repetitions' | 'lapses'>,
  rating: ReviewRating
): Pick<FlashcardWithScheduling, 'easeFactor' | 'interval' | 'repetitions' | 'lapses'> {
  let { easeFactor, interval, repetitions, lapses } = card;

  if (rating < 3) {
    repetitions = 0;
    interval = 1;
    lapses += 1;
  } else {
    if (repetitions === 0) {
      interval = 1;
    } else if (repetitions === 1) {
      interval = 6;
    } else {
      interval = Math.round(interval * easeFactor);
    }
    repetitions += 1;
  }

  easeFactor = easeFactor + (0.1 - (5 - rating) * (0.08 + (5 - rating) * 0.02));
  easeFactor = Math.max(1.3, easeFactor);

  return { easeFactor, interval, repetitions, lapses };
}

export function initializeFlashcard(card: SpacedRepetitionCard): FlashcardWithScheduling {
  return {
    ...card,
    easeFactor: 2.5,
    interval: 0,
    repetitions: 0,
    nextReviewDate: todayISO(),
    lapses: 0,
  };
}

/**
 * Creates a platform-agnostic spaced repetition store backed by the provided StateStorage.
 */
export function createSpacedRepetitionStore(storage: StateStorage, onMutate?: () => void) {
  return createStore<SpacedRepetitionState>()(
    persist(
      (set, get) => ({
        unlockedCards: [],
        reviewHistory: [],
        lastReviewDate: null,
        totalReviews: 0,

        unlockCards: (cards) => {
          if (cards.length === 0) return;
          set((state) => {
            const existingIds = new Set(state.unlockedCards.map((c) => c.id));
            const newCards = cards
              .filter((c) => !existingIds.has(c.id))
              .map(initializeFlashcard);
            if (newCards.length === 0) return state;
            return { unlockedCards: [...state.unlockedCards, ...newCards] };
          });
          onMutate?.();
        },

        reviewCard: (cardId, rating) => {
          const now = new Date().toISOString();
          const today = todayISO();

          set((state) => {
            const updatedCards = state.unlockedCards.map((card) => {
              if (card.id !== cardId) return card;
              const sm2 = calculateSM2(card, rating);
              return {
                ...card,
                ...sm2,
                nextReviewDate: getNextReviewDate(sm2.interval),
                lastReviewedAt: now,
              };
            });

            const nextHistory = [
              ...state.reviewHistory.slice(-999),
              { cardId, rating, reviewedAt: now },
            ];

            return {
              unlockedCards: updatedCards,
              reviewHistory: nextHistory,
              lastReviewDate: today,
              totalReviews: state.totalReviews + 1,
            };
          });
          onMutate?.();
        },

        getDueCards: (pathwayId) => {
          const today = todayISO();
          return get().unlockedCards.filter((card) => {
            if (pathwayId && card.pathwayId !== pathwayId) return false;
            return card.nextReviewDate <= today;
          });
        },

        getTodaysDueCount: (pathwayId) => get().getDueCards(pathwayId).length,

        getMasteredCount: () =>
          get().unlockedCards.filter((c) => c.repetitions >= 3 && c.interval >= 21).length,

        resetCard: (cardId) => {
          set((state) => ({
            unlockedCards: state.unlockedCards.map((c) =>
              c.id === cardId ? initializeFlashcard(c) : c
            ),
          }));
          onMutate?.();
        },

        resetAll: () => {
          set({
            unlockedCards: [],
            reviewHistory: [],
            lastReviewDate: null,
            totalReviews: 0,
          });
        },
      }),
      {
        name: 'gyanmarg-spaced-repetition-v3',
        storage: createJSONStorage(() => storage),
      }
    )
  );
}
