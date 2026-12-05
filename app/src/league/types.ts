/**
 * The league API's wire shapes, shared word for word by infra/polymind-api (server) and src/league (client).
 * Routes, all behind the Firebase ID token like /users/me:
 *   GET    /leagues/me   -> 200 LeagueView, or 404 when the reader has not joined
 *   PUT    /leagues/me   body JoinLeague -> 200 LeagueView (join, or change the shown name)
 *   DELETE /leagues/me   -> 204 (leave: the reader disappears from every board)
 */
export const TIERS = ['paper', 'linen', 'cloth', 'leather', 'brass', 'gilt'] as const;
export type TierId = (typeof TIERS)[number];
export const TIER_NAMES: Record<TierId, string> = {
  paper: 'Paper', linen: 'Linen', cloth: 'Cloth', leather: 'Leather', brass: 'Brass', gilt: 'Gilt',
};

export interface JoinLeague {
  /** 2–24 characters after trimming. Shown to other readers in the same league. */
  displayName: string;
}

export interface LeagueMember {
  rank: number;
  displayName: string;
  /** XP earned this league week, worked out on the server from lessons first completed this week. */
  xp: number;
  you: boolean;
}

export interface LeagueView {
  /** ISO week, e.g. "2026-W49". Weeks run Monday 00:00 UTC to the next Monday 00:00 UTC. */
  week: string;
  endsAt: string;
  tier: TierId;
  displayName: string;
  rank: number;
  /** Ranked, best first. About 30 members. */
  members: LeagueMember[];
  /** The top N move up a tier next week, the bottom N move down. */
  promote: number;
  demote: number;
  /** Last week's result, once there is one, so the client can show "You moved up to Brass". */
  lastWeek: { week: string; tier: TierId; rank: number; outcome: 'up' | 'down' | 'stay' } | null;
}
