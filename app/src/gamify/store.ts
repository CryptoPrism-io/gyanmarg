import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { openShare } from '@/share/open';
import { KEYS } from '@/state/keys';
import { progressData, useProgress } from '@/state/progress';
import { BADGES, badgeContext, isEarned, type Badge } from './achievements';

export interface BadgesData {
  /** Badge id to when it was first earned. */
  earnedAt: Record<string, string>;
  /** False until the first check, which stamps what the reader had already earned without announcing it. */
  checked: boolean;
}

const parse = (raw: unknown): BadgesData => {
  const v = raw !== null && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const earned = v.earnedAt !== null && typeof v.earnedAt === 'object' ? (v.earnedAt as Record<string, unknown>) : {};
  return {
    earnedAt: Object.fromEntries(Object.entries(earned).filter(([, at]) => typeof at === 'string' && !Number.isNaN(Date.parse(at))) as [string, string][]),
    checked: v.checked === true,
  };
};

export const useBadges = create<BadgesData & { stamp: (ids: string[], at: string) => void }>()(
  persist(
    (set) => ({
      earnedAt: {},
      checked: false,
      stamp: (ids, at) => set((s) => ({ checked: true, earnedAt: { ...s.earnedAt, ...Object.fromEntries(ids.filter((id) => !s.earnedAt[id]).map((id) => [id, at])) } })),
    }),
    {
      name: KEYS.badges,
      version: 1,
      migrate: (persisted) => parse(persisted),
      merge: (persisted, current) => ({ ...current, ...parse(persisted) }),
      partialize: (s) => ({ earnedAt: s.earnedAt, checked: s.checked }),
    },
  ),
);

const passing = (progress = progressData(useProgress.getState())): string[] => {
  const ctx = badgeContext(progress);
  return BADGES.filter((b) => isEarned(b.rule(ctx))).map((b) => b.id);
};

/**
 * Stamps every badge whose rule passes and is not stamped yet, and returns those badges. Cheap enough to run
 * after a lesson or when You opens; never on a render.
 *
 * The very first check stamps what the reader earned before badges existed without returning it, so a long-time
 * reader's first end card does not list a dozen old badges. `justFinished` is the lesson that triggered the check:
 * badges that pass only with it count as new even on that first check.
 */
export function checkBadges(justFinished?: string): Badge[] {
  const { checked, stamp } = useBadges.getState();
  const now = new Date().toISOString();
  if (!checked) {
    const progress = progressData(useProgress.getState());
    stamp(passing(justFinished ? { ...progress, completed: progress.completed.filter((id) => id !== justFinished) } : progress), now);
  }
  const fresh = passing().filter((id) => !useBadges.getState().earnedAt[id]);
  stamp(fresh, now);
  return fresh.flatMap((id) => BADGES.find((b) => b.id === id) ?? []);
}

/** Opens the share sheet for an earned badge, with numbers from the reader's own progress. */
export function shareBadge(badge: Badge): void {
  const progress = progressData(useProgress.getState());
  // Streak badges share as the brag-and-gap streak card: the reader's longest run, the number their badge rule counts.
  const streakDays = badge.id.startsWith('streak-') ? Math.max(progress.streak.longest, progress.streak.current) : 0;
  openShare({
    kind: 'badge',
    badgeId: badge.id,
    name: badge.name,
    description: badge.description,
    moduleId: badge.moduleId,
    facts: badge.facts(badgeContext(progress)).slice(0, 3),
    ...(streakDays > 0 && { streakDays }),
  });
}
