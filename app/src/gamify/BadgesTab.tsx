import { useEffect, useMemo } from 'react';
import { Heading } from '@/screens/you/parts';
import { useProgress } from '@/state/progress';
import { BADGES, badgeContext, isEarned, type Badge, type RuleResult } from './achievements';
import { Seal } from './Seal';
import { checkBadges, shareBadge, useBadges } from './store';

const day = (iso: string) => new Date(iso).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' });
const num = (n: number) => n.toLocaleString('en');

interface Row {
  badge: Badge;
  result: RuleResult;
}

/** The badge shelf: earned seals first, newest first, then the rest with how far along each one is. */
export default function BadgesTab() {
  const completed = useProgress((s) => s.completed);
  const xp = useProgress((s) => s.xp);
  const level = useProgress((s) => s.level);
  const streak = useProgress((s) => s.streak);
  const readingLog = useProgress((s) => s.readingLog);
  const reviewedAt = useProgress((s) => s.reviewedAt);
  const earnedAt = useBadges((s) => s.earnedAt);

  const rows: Row[] = useMemo(() => {
    const ctx = badgeContext({ completed, xp, level, streak, readingLog, reviewedAt, lastRead: null, starredCards: [], bookmarks: [] });
    return BADGES.map((badge) => ({ badge, result: badge.rule(ctx) }));
  }, [completed, xp, level, streak, readingLog, reviewedAt]);

  // Stamps a badge the moment its rule passes, so the date shown is when it was first seen earned.
  useEffect(() => {
    checkBadges();
  }, [rows]);

  const earned = rows.filter((r) => isEarned(r.result)).sort((a, b) => (earnedAt[b.badge.id] ?? '').localeCompare(earnedAt[a.badge.id] ?? ''));
  const locked = rows.filter((r) => !isEarned(r.result)).sort((a, b) => b.result.progress / b.result.goal - a.result.progress / a.result.goal);

  return (
    <div data-testid="badges" data-earned={earned.length} data-locked={locked.length}>
      <Heading note={`${earned.length} of ${rows.length}`}>Earned</Heading>
      {earned.length ? (
        <ul className="m-0 list-none p-0">
          {earned.map(({ badge }) => (
            <li key={badge.id} data-testid="badge-earned" data-badge={badge.id} className="flex items-center gap-4 border-b border-rule py-4 last:border-b-0">
              <Seal badge={badge} earned />
              <div className="min-w-0 flex-1">
                <h3 className="text-[18px] font-medium leading-snug text-head">{badge.name}</h3>
                <p className="mt-0.5 text-[15px] leading-normal text-ink-2">{badge.description}</p>
                {earnedAt[badge.id] && <p className="mt-0.5 font-sans text-[12.5px] tabular-nums text-ink-2">Earned {day(earnedAt[badge.id])}</p>}
              </div>
              <button type="button" data-testid="badge-share" className="btn btn-ghost shrink-0 px-4" aria-label={`Share ${badge.name}`} onClick={() => shareBadge(badge)}>
                Share
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="italic text-ink-2">Finish your first lesson and the first seal is yours.</p>
      )}

      {locked.length > 0 && (
        <>
          <Heading note={`${locked.length} to go`}>Still to earn</Heading>
          <ul className="m-0 grid list-none gap-x-6 p-0 md:grid-cols-2">
            {locked.map(({ badge, result }) => (
              <li key={badge.id} data-testid="badge-locked" data-badge={badge.id} className="flex items-center gap-3.5 border-b border-rule py-3">
                <Seal badge={badge} earned={false} size="sm" />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-[16px] font-medium leading-snug text-ink">{badge.name}</h3>
                  <p className="font-sans text-[13px] tabular-nums text-ink-2">
                    {num(Math.min(result.progress, result.goal))} of {num(result.goal)} {badge.unit}
                  </p>
                  <span aria-hidden className="mt-1.5 block h-[3px] bg-surface-2">
                    <span className="block h-full bg-accent" style={{ width: `${Math.round((Math.min(result.progress, result.goal) / result.goal) * 100)}%` }} />
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
