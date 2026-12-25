/** Every localStorage key the app reads or writes. Existing users hold data under these names, so none may be renamed or cleared. */
export const KEYS = {
  progress: 'gyanmarg-progress',
  prefs: 'gyanmarg-user',
  /** Flashcard data from the removed review feature. Carried by export and sync, never cleared. */
  spacedRepetition: 'gyanmarg-spaced-repetition-v3',
  /** Habit data from a store that no longer exists. Carried by export only. */
  habits: 'gyanmarg-habits',
  /** 'on' while this device is signed in, 'off' after sign-out. Decides whether the sync code loads at boot. */
  sync: 'gyanmarg-sync',
  /** When each badge was first earned. Badges are derived from progress, so this key only remembers dates. */
  badges: 'gyanmarg-badges',
  /** 'yes' once the reader has confirmed they are 18 or over, for the adult modules (lib/adult.ts). Never synced. */
  adult: 'gyanmarg-adult',
} as const;

/** Version 2 added the reading log and review dates. */
export const PROGRESS_VERSION = 2;
export const PREFS_VERSION = 1;
