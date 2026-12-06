import { createStore } from 'zustand/vanilla';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import type {
  OnboardingData,
  OnboardingProgress,
  UserProfile,
  UserSettings,
} from '../types/index.ts';

export interface UserState {
  profile: UserProfile | null;
  isOnboarded: boolean;
  onboardingProgress: OnboardingProgress | null;
  settings: UserSettings;
  reviewReminder: { enabled: boolean; time: string } | null;
  pendingAchievement: { id: string; name: string; xpReward: number } | null;
  favoriteModules: string[];

  setProfile: (profile: UserProfile) => void;
  updateProfile: (updates: Partial<UserProfile>) => void;
  completeOnboarding: (data: OnboardingData) => void;
  updateSettings: (settings: Partial<UserSettings>) => void;
  resetUser: () => void;

  setOnboardingStep: (step: number, data: Partial<OnboardingData>) => void;
  clearOnboardingProgress: () => void;

  setReviewReminder: (reminder: { enabled: boolean; time: string } | null) => void;
  setPendingAchievement: (achievement: { id: string; name: string; xpReward: number } | null) => void;
  clearPendingAchievement: () => void;

  toggleFavoriteModule: (moduleId: string) => void;
  isFavoriteModule: (moduleId: string) => boolean;
}

export const defaultUserSettings: UserSettings = {
  theme: 'light',
  palette: 'sepia',
  notifications: true,
  soundEnabled: true,
  dailyReminder: null,
};

/**
 * Creates a platform-agnostic user store backed by the provided StateStorage.
 */
export function createUserStore(storage: StateStorage, onMutate?: () => void) {
  return createStore<UserState>()(
    persist(
      (set, get) => ({
        profile: null,
        isOnboarded: true,
        onboardingProgress: null,
        settings: defaultUserSettings,
        reviewReminder: null,
        pendingAchievement: null,
        favoriteModules: [],

        setProfile: (profile) => {
          set({ profile });
          onMutate?.();
        },

        updateProfile: (updates) => {
          set((state) => ({
            profile: state.profile
              ? { ...state.profile, ...updates, updatedAt: new Date().toISOString() }
              : null,
          }));
          onMutate?.();
        },

        completeOnboarding: (data) => {
          const now = new Date().toISOString();
          set({
            profile: {
              name: data.name,
              primaryGoal: data.primaryGoal ?? '',
              learningStyle: data.learningStyle ?? '',
              dailyTime: data.dailyTime ?? 15,
              selectedDomains: data.selectedDomains ?? [],
              createdAt: now,
              updatedAt: now,
            },
            isOnboarded: true,
            onboardingProgress: null,
          });
          onMutate?.();
        },

        updateSettings: (updates) => {
          set((state) => ({ settings: { ...state.settings, ...updates } }));
          onMutate?.();
        },

        resetUser: () => {
          set({
            profile: null,
            isOnboarded: false,
            onboardingProgress: null,
            settings: defaultUserSettings,
            reviewReminder: null,
            pendingAchievement: null,
            favoriteModules: [],
          });
        },

        setOnboardingStep: (step, data) =>
          set((state) => ({
            onboardingProgress: {
              step,
              data: { ...(state.onboardingProgress?.data ?? {}), ...data },
              updatedAt: new Date().toISOString(),
            },
          })),

        clearOnboardingProgress: () => set({ onboardingProgress: null }),

        setReviewReminder: (reminder) => {
          set({ reviewReminder: reminder });
          onMutate?.();
        },

        setPendingAchievement: (achievement) => set({ pendingAchievement: achievement }),
        clearPendingAchievement: () => set({ pendingAchievement: null }),

        toggleFavoriteModule: (moduleId) => {
          set((state) => {
            const exists = state.favoriteModules.includes(moduleId);
            return {
              favoriteModules: exists
                ? state.favoriteModules.filter((id) => id !== moduleId)
                : [...state.favoriteModules, moduleId],
            };
          });
          onMutate?.();
        },

        isFavoriteModule: (moduleId) => get().favoriteModules.includes(moduleId),
      }),
      {
        name: 'gyanmarg-user',
        storage: createJSONStorage(() => storage),
        partialize: (state) => ({
          profile: state.profile,
          isOnboarded: state.isOnboarded,
          onboardingProgress: state.onboardingProgress,
          settings: state.settings,
          reviewReminder: state.reviewReminder,
          favoriteModules: state.favoriteModules,
        }),
      }
    )
  );
}
