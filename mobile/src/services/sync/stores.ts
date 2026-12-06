import AsyncStorage from '@react-native-async-storage/async-storage';
import { useStore } from 'zustand';
import {
  createGameStore,
  createProgressStore,
  createSpacedRepetitionStore,
  createUserStore,
  type GameState,
  type ProgressState,
  type SpacedRepetitionState,
  type UserState,
} from '@polymind/core';

let syncCallback: (() => void) | null = null;

/**
 * Registers the debounced sync trigger called on store mutations.
 */
export function registerSyncTrigger(cb: (() => void) | null): void {
  syncCallback = cb;
}

const notifyMutation = () => {
  syncCallback?.();
};

export const userStore = createUserStore(AsyncStorage, notifyMutation);
export const progressStore = createProgressStore(AsyncStorage, notifyMutation);
export const spacedRepetitionStore = createSpacedRepetitionStore(AsyncStorage, notifyMutation);
export const gameStore = createGameStore(
  AsyncStorage,
  () => progressStore.getState().userProgress.xp,
  (amount) => progressStore.getState().deductXP(amount),
  notifyMutation
);

export function useUserStore<T>(selector: (state: UserState) => T): T;
export function useUserStore(): UserState;
export function useUserStore<T>(selector?: (state: UserState) => T) {
  return useStore(userStore, selector as (state: UserState) => T);
}

export function useProgressStore<T>(selector: (state: ProgressState) => T): T;
export function useProgressStore(): ProgressState;
export function useProgressStore<T>(selector?: (state: ProgressState) => T) {
  return useStore(progressStore, selector as (state: ProgressState) => T);
}

export function useSpacedRepetitionStore<T>(selector: (state: SpacedRepetitionState) => T): T;
export function useSpacedRepetitionStore(): SpacedRepetitionState;
export function useSpacedRepetitionStore<T>(
  selector?: (state: SpacedRepetitionState) => T
) {
  return useStore(spacedRepetitionStore, selector as (state: SpacedRepetitionState) => T);
}

export function useGameStore<T>(selector: (state: GameState) => T): T;
export function useGameStore(): GameState;
export function useGameStore<T>(selector?: (state: GameState) => T) {
  return useStore(gameStore, selector as (state: GameState) => T);
}
