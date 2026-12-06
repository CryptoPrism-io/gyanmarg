/**
 * What can be shared. Each payload carries everything its card draws, so callers (badges, the end card, the
 * You screen, leagues) never depend on the share code's internals, and the share code never reads stores to draw.
 */
export type ShareFormat = 'story' | 'post' | 'link';

export interface BadgeShare {
  kind: 'badge';
  badgeId: string;
  name: string;
  description: string;
  /** Set for "finished a module" badges: the card uses that module's plate. */
  moduleId?: string;
  /** Up to three numbers under the title, e.g. { value: '48', label: 'lessons' }. */
  facts: { value: string; label: string }[];
  /** Set for streak badges: the sharer's streak in days, for the brag-and-gap card and the invite. */
  streakDays?: number;
}

export interface WeekShare {
  kind: 'week';
  /** "Week 49 · 1–7 Dec" */
  label: string;
  lessons: number;
  minutes: number;
  streak: number;
  /** Seven numbers, Monday first: XP earned each day. */
  xpByDay: number[];
  quote?: { text: string; author: string };
}

export interface QuoteShare {
  kind: 'quote';
  text: string;
  author?: string;
  source?: string;
  moduleId?: string;
  /** The lesson the quote came from: the invite opens it, and a reviewed hook can tease it. */
  lessonId?: string;
  /** A cliffhanger hook for the lesson (lib/hooks.ts): set only when the sheet's "Tease it" is chosen. */
  hook?: string;
}

export interface LeagueShare {
  kind: 'league';
  tierName: string;
  rank: number;
  /** Top three, in rank order, with the sharer marked. Names are the short names readers chose. */
  podium: { name: string; xp: number; you: boolean }[];
}

export type SharePayload = BadgeShare | WeekShare | QuoteShare | LeagueShare;
