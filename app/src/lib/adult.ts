/**
 * Modules for adult readers. Opening one asks the reader, once, to confirm they are 18 or over. The app has no
 * account and does not know anyone's age, so this is a self-declaration kept on the device; it is not sent anywhere.
 */
import { useSyncExternalStore } from 'react';
import { KEYS } from '@/state/keys';

const ADULT_MODULES: ReadonlySet<string> = new Set(['dating-attraction', 'options-trading', 'crypto-trading', 'technical-analysis']);

export const isAdultModule = (moduleId: string): boolean => ADULT_MODULES.has(moduleId);

const listeners = new Set<() => void>();
const read = (): boolean => {
  try {
    return localStorage.getItem(KEYS.adult) === 'yes';
  } catch {
    return false;
  }
};

export function confirmAdult(): void {
  try {
    localStorage.setItem(KEYS.adult, 'yes');
  } catch {
    /* private mode: the answer holds for this page only */
  }
  confirmedHere = true;
  listeners.forEach((notify) => notify());
}

let confirmedHere = false;
const snapshot = (): boolean => confirmedHere || read();

/** True once the reader has said they are 18 or over, on this device. */
export function useAdultConfirmed(): boolean {
  return useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    snapshot,
    () => false,
  );
}

/** A module that still needs the reader's confirmation before its lessons are shown or downloaded. */
export const useNeedsAdultConfirmation = (moduleId: string): boolean => !useAdultConfirmed() && isAdultModule(moduleId);
