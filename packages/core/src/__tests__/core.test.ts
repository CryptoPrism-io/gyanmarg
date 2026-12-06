import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { StateStorage } from 'zustand/middleware';
import {
  calculateSM2,
  createDefaultProgressState,
  createProgressStore,
  createSpacedRepetitionStore,
  createUserStore,
  defaultUserSettings,
  mergeUserPayloads,
  type SyncStorePayload,
} from '../index.ts';

function createMemoryStorage(): StateStorage {
  const map = new Map<string, string>();
  return {
    getItem: (name) => map.get(name) ?? null,
    setItem: (name, value) => {
      map.set(name, value);
    },
    removeItem: (name) => {
      map.delete(name);
    },
  };
}

describe('@polymind/core stores', () => {
  it('completes lessons, awards XP, levels up at 500 XP, and triggers mutation callback', () => {
    let mutations = 0;
    const store = createProgressStore(createMemoryStorage(), () => {
      mutations += 1;
    });

    store.getState().completeLesson('eq-001', 550);
    const state = store.getState();

    assert.equal(state.userProgress.xp, 550);
    assert.equal(state.userProgress.level, 2);
    assert.equal(state.pendingLevelUp, 2);
    assert.deepEqual(state.userProgress.lessonsCompleted, ['eq-001']);
    assert.ok(mutations > 0);
  });

  it('toggles favorite modules in userStore', () => {
    const store = createUserStore(createMemoryStorage());
    store.getState().toggleFavoriteModule('emotional-intelligence');
    assert.equal(store.getState().isFavoriteModule('emotional-intelligence'), true);
    store.getState().toggleFavoriteModule('emotional-intelligence');
    assert.equal(store.getState().isFavoriteModule('emotional-intelligence'), false);
  });

  it('computes SM-2 intervals and resets lapses on low rating', () => {
    const first = calculateSM2(
      { easeFactor: 2.5, interval: 0, repetitions: 0, lapses: 0 },
      5
    );
    assert.equal(first.interval, 1);
    assert.equal(first.repetitions, 1);

    const second = calculateSM2(first, 4);
    assert.equal(second.interval, 6);
    assert.equal(second.repetitions, 2);

    const lapsed = calculateSM2(second, 2);
    assert.equal(lapsed.interval, 1);
    assert.equal(lapsed.repetitions, 0);
    assert.equal(lapsed.lapses, 1);
  });

  it('unlocks and reviews flashcards in spacedRepetitionStore', () => {
    const store = createSpacedRepetitionStore(createMemoryStorage());
    store.getState().unlockCards([
      { id: 'c1', front: 'Q1', back: 'A1', pathwayId: 'eq' },
    ]);
    assert.equal(store.getState().getTodaysDueCount('eq'), 1);

    store.getState().reviewCard('c1', 5);
    assert.equal(store.getState().totalReviews, 1);
    assert.equal(store.getState().reviewHistory.length, 1);
  });
});

describe('mergeUserPayloads', () => {
  it('merges offline lessons, max XP, and latest card reviews without data loss', () => {
    const baseProgress = createDefaultProgressState();
    const local: SyncStorePayload = {
      user: {
        profile: {
          name: 'Pranav',
          primaryGoal: 'Mastery',
          learningStyle: 'Visual',
          dailyTime: 20,
          selectedDomains: ['tech'],
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-02T00:00:00.000Z',
        },
        isOnboarded: true,
        settings: defaultUserSettings,
        favoriteModules: ['ai-machine-learning'],
      },
      progress: {
        ...baseProgress,
        userProgress: {
          ...baseProgress.userProgress,
          xp: 600,
          level: 2,
          lessonsCompleted: ['ai-001'],
        },
      },
      habits: { habits: [], completions: [] },
      spacedRepetition: {
        unlockedCards: [],
        reviewHistory: [],
        lastReviewDate: null,
        totalReviews: 3,
      },
    };

    const remote: SyncStorePayload = {
      ...local,
      user: {
        ...local.user,
        favoriteModules: ['stoicism'],
      },
      progress: {
        ...baseProgress,
        userProgress: {
          ...baseProgress.userProgress,
          xp: 450,
          level: 1,
          lessonsCompleted: ['stoic-001'],
        },
      },
      spacedRepetition: {
        unlockedCards: [],
        reviewHistory: [],
        lastReviewDate: '2026-01-02',
        totalReviews: 5,
      },
    };

    const merged = mergeUserPayloads(local, remote);
    assert.equal(merged.progress.userProgress.xp, 600);
    assert.equal(merged.progress.userProgress.level, 2);
    assert.deepEqual(
      merged.progress.userProgress.lessonsCompleted.sort(),
      ['ai-001', 'stoic-001']
    );
    assert.deepEqual(
      (merged.user.favoriteModules ?? []).sort(),
      ['ai-machine-learning', 'stoicism']
    );
    assert.equal(merged.spacedRepetition.totalReviews, 5);
  });
});
