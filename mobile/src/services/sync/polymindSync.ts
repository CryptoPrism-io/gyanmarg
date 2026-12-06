import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, type AppStateStatus } from 'react-native';
import { mergeUserPayloads, type SyncStorePayload } from '@polymind/core';
import { getIdToken, signOutUser, type MobileAuthUser } from './auth';
import { polymindApiClient, PolymindApiError } from './apiClient';
import {
  gameStore,
  progressStore,
  registerSyncTrigger,
  spacedRepetitionStore,
  userStore,
} from './stores';

const SYNC_DEBOUNCE_MS = 2000;

let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let isDirty = false;
let isSyncing = false;
let activeUser: MobileAuthUser | null = null;

/**
 * Captures the current local Zustand store state into the API payload shape.
 */
export function buildLocalPayload(): SyncStorePayload {
  const u = userStore.getState();
  const p = progressStore.getState();
  const sr = spacedRepetitionStore.getState();

  return {
    user: {
      profile: u.profile,
      isOnboarded: u.isOnboarded,
      settings: u.settings,
      favoriteModules: u.favoriteModules,
    },
    progress: {
      userProgress: p.userProgress,
      pathwayProgress: p.pathwayProgress,
      achievements: p.achievements,
      bookmarks: p.bookmarks,
      lastViewedLesson: p.lastViewedLesson,
      weeklyChallenge: p.weeklyChallenge,
      challengeCompletions: p.challengeCompletions,
      starredCards: p.starredCards,
      longestStreak: p.longestStreak,
      streakFreezes: p.streakFreezes,
      lastFreezeUsed: p.lastFreezeUsed,
      freezeRefreshDate: p.freezeRefreshDate,
    },
    habits: {
      habits: [],
      completions: [],
    },
    spacedRepetition: {
      unlockedCards: sr.unlockedCards,
      reviewHistory: sr.reviewHistory,
      lastReviewDate: sr.lastReviewDate,
      totalReviews: sr.totalReviews,
    },
  };
}

/**
 * Applies a merged payload back into the local Zustand stores.
 */
export function applyPayloadToStores(payload: SyncStorePayload): void {
  userStore.setState({
    profile: payload.user.profile,
    isOnboarded: payload.user.isOnboarded,
    settings: payload.user.settings,
    favoriteModules: payload.user.favoriteModules ?? [],
  });

  progressStore.setState({
    userProgress: payload.progress.userProgress,
    pathwayProgress: payload.progress.pathwayProgress,
    achievements: payload.progress.achievements,
    bookmarks: payload.progress.bookmarks,
    lastViewedLesson: payload.progress.lastViewedLesson,
    weeklyChallenge: payload.progress.weeklyChallenge,
    challengeCompletions: payload.progress.challengeCompletions,
    starredCards: payload.progress.starredCards ?? [],
    longestStreak: payload.progress.longestStreak,
    streakFreezes: payload.progress.streakFreezes,
    lastFreezeUsed: payload.progress.lastFreezeUsed,
    freezeRefreshDate: payload.progress.freezeRefreshDate,
  });

  spacedRepetitionStore.setState({
    unlockedCards: payload.spacedRepetition.unlockedCards,
    reviewHistory: payload.spacedRepetition.reviewHistory,
    lastReviewDate: payload.spacedRepetition.lastReviewDate,
    totalReviews: payload.spacedRepetition.totalReviews,
  });
}

/**
 * Hydrates local stores from DynamoDB on sign-in, merging any offline progress.
 */
export async function hydrateOnSignIn(user: MobileAuthUser): Promise<void> {
  activeUser = user;
  const token = await getIdToken();
  if (!token) return;

  const localPayload = buildLocalPayload();
  const remoteDoc = await polymindApiClient.getMe(token);

  if (!remoteDoc) {
    await polymindApiClient.createMe(token, {
      email: user.email ?? '',
      displayName: user.displayName ?? '',
      photoURL: user.photoURL,
      ...localPayload,
    });
    isDirty = false;
    return;
  }

  const merged = mergeUserPayloads(localPayload, remoteDoc);
  applyPayloadToStores(merged);
  await polymindApiClient.patchMe(token, merged);
  isDirty = false;
}

/**
 * Flushes local changes to DynamoDB immediately if dirty.
 */
export async function syncNow(): Promise<void> {
  if (!activeUser || !isDirty || isSyncing) return;

  const token = await getIdToken();
  if (!token) return;

  isSyncing = true;
  try {
    const localPayload = buildLocalPayload();
    await polymindApiClient.patchMe(token, localPayload);
    isDirty = false;
  } catch (err) {
    if (err instanceof PolymindApiError && err.status === 409) {
      const remoteDoc = await polymindApiClient.getMe(token);
      if (remoteDoc) {
        const merged = mergeUserPayloads(buildLocalPayload(), remoteDoc);
        applyPayloadToStores(merged);
        await polymindApiClient.patchMe(token, merged);
        isDirty = false;
      }
    } else {
      console.warn('[PolymindSync] Sync deferred:', err);
    }
  } finally {
    isSyncing = false;
  }
}

export function triggerSync(): void {
  isDirty = true;
  if (!activeUser) return;

  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    void syncNow();
  }, SYNC_DEBOUNCE_MS);
}

export function initializeSync(user: MobileAuthUser): void {
  activeUser = user;
  registerSyncTrigger(triggerSync);
}

export function clearSync(): void {
  activeUser = null;
  if (debounceTimer) {
    clearTimeout(debounceTimer);
    debounceTimer = null;
  }
  registerSyncTrigger(null);
}

/**
 * Flushes pending sync whenever the app transitions to background/inactive.
 */
export function setupAppStateSync(): () => void {
  const handleAppState = (nextState: AppStateStatus) => {
    if (nextState !== 'active') {
      void syncNow();
    }
  };
  const subscription = AppState.addEventListener('change', handleAppState);
  return () => subscription.remove();
}

/**
 * Clears all local persisted data and signs out (used for account deletion / reset).
 */
export async function resetLocalAccountData(): Promise<void> {
  clearSync();
  userStore.getState().resetUser();
  progressStore.getState().resetProgress();
  spacedRepetitionStore.getState().resetAll();
  gameStore.getState().resetGameData();
  await AsyncStorage.multiRemove([
    'gyanmarg-user',
    'gyanmarg-progress',
    'gyanmarg-spaced-repetition-v3',
    'gyanmarg-games',
  ]);
  await signOutUser();
}
