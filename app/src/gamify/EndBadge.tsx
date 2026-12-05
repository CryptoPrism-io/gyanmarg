import { useEffect, useRef, useState } from 'react';
import { useProgress } from '@/state/progress';
import type { Badge } from './achievements';
import { Seal } from './Seal';
import { checkBadges, shareBadge } from './store';

/**
 * The end card's badge line: checks once, after this visit records the lesson, and shows what it earned.
 * Quiet by default; with celebrations on the seal shows larger. Never blocks the next stop.
 */
export default function EndBadge({ lessonId, celebrations }: { lessonId: string; celebrations: boolean }) {
  const [earned, setEarned] = useState<Badge[]>([]);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    const run = () => {
      if (ran.current) return;
      ran.current = true;
      // A tick later, so the visit the reader just finished is in the reading log too.
      setTimeout(() => setEarned(checkBadges(lessonId)), 0);
    };
    if (useProgress.getState().completed.includes(lessonId)) {
      run();
      return;
    }
    return useProgress.subscribe((s) => {
      if (s.completed.includes(lessonId)) run();
    });
  }, [lessonId]);

  if (!earned.length) return null;
  const [first] = earned;
  const rest = earned.length - 1;
  const share = (
    <button type="button" data-testid="end-badge-share" className="-my-3 ml-2 inline-flex min-h-11 items-center px-1 font-sans text-[13px] font-medium text-ink underline decoration-accent underline-offset-4" aria-label={`Share ${first.name}`} onClick={() => shareBadge(first)}>
      Share
    </button>
  );
  const line = (
    <p className="min-w-0 text-[15px] leading-snug text-ink-2">
      <span className="italic">Badge earned: </span>
      <span className="font-medium text-head">{first.name}</span>
      {rest > 0 && <span> and {rest} more on You</span>}
      {share}
    </p>
  );
  // With celebrations on, a small seal sits beside the line, overhanging the gaps around it, so the row and the next stop do not move.
  return (
    <div data-testid="end-badge" className="mt-2 flex items-center gap-2.5">
      {celebrations && (
        <span className="-my-2">
          <Seal badge={first} earned size="xs" />
        </span>
      )}
      {line}
    </div>
  );
}
