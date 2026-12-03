import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { KEYS, PREFS_VERSION } from './keys';
import { EMPTY_PREFS, PALETTE_OF_THEME, mergePrefs, toPrefsData, type PrefsData, type ReaderPrefs } from './migrate';

interface PrefsActions {
  setReader: (patch: Partial<ReaderPrefs>) => void;
  toggleFavorite: (moduleId: string) => void;
  mergeIn: (other: PrefsData) => void;
  reset: () => void;
}

export type PrefsState = PrefsData & PrefsActions;

export const prefsData = (s: PrefsState): PrefsData => ({ name: s.name, favoriteModules: s.favoriteModules, reader: s.reader });

export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      ...EMPTY_PREFS,

      setReader: ({ theme, ...patch }) =>
        set((s) => ({ reader: toPrefsData({ reader: { ...s.reader, ...(theme && { palette: PALETTE_OF_THEME[theme] }), ...patch } }).reader })),

      toggleFavorite: (moduleId) =>
        set((s) => ({
          favoriteModules: s.favoriteModules.includes(moduleId)
            ? s.favoriteModules.filter((id) => id !== moduleId)
            : [...s.favoriteModules, moduleId],
        })),

      mergeIn: (other) => set((s) => mergePrefs(prefsData(s), other)),

      reset: () => set(EMPTY_PREFS),
    }),
    {
      name: KEYS.prefs,
      version: PREFS_VERSION,
      migrate: (persisted) => toPrefsData(persisted),
      // A version 1 key from before a field existed skips `migrate`, so every load goes through the parser.
      merge: (persisted, current) => ({ ...current, ...toPrefsData(persisted) }),
      partialize: prefsData,
    },
  ),
);
