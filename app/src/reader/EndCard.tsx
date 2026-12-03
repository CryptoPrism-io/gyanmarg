import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Flame } from 'lucide-react';
import { usePrefs } from '@/state/prefs';
import { useProgress } from '@/state/progress';
import { liveStreak } from '@/state/migrate';
import { useHeld } from './session';
import type { NextStop } from './types';

const AUTO_NEXT_SECONDS = 6;

/** Mounted only while counting, so every visit to the end card starts from the full count. */
function Countdown({ to, onStay }: { to: string; onStay: () => void }) {
  const navigate = useNavigate();
  const [seconds, setSeconds] = useState(AUTO_NEXT_SECONDS);
  const held = useHeld();

  useEffect(() => {
    if (held) return;
    if (seconds <= 0) {
      navigate(to);
      return;
    }
    const timer = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds, held, navigate, to]);

  return (
    <>
      Opens in {seconds}s.{' '}
      <button type="button" onClick={onStay} className="min-h-11 px-1 font-medium text-text-primary underline underline-offset-4">
        Stay here
      </button>
    </>
  );
}

export function EndCard({ lessonId, xpReward, next, active }: { lessonId: string; xpReward: number; next: NextStop; active: boolean }) {
  const { showXp, showStreak, autoNext, celebrations } = usePrefs((s) => s.reader);
  const xp = useProgress((s) => s.xp);
  const streak = useProgress((s) => liveStreak(s.streak, new Date()));
  // Whether this visit is the one that earned the XP: true only if the lesson was not complete when it opened.
  const [alreadyDone] = useState(() => useProgress.getState().completed.includes(lessonId));
  const [stay, setStay] = useState(false);
  const counting = active && autoNext && !stay && next.kind !== 'library';

  return (
    <div>
      <div className={`mb-6 grid h-12 w-12 place-items-center rounded-full border border-[var(--color-border-accent)] text-[var(--color-accent)] ${celebrations && active ? 'motion-safe:animate-scale-pop' : ''}`}>
        <Check size={22} aria-hidden />
      </div>
      <h2 className="font-serif text-[2rem] font-medium leading-tight tracking-tight text-text-primary">Lesson complete</h2>
      {(showXp || showStreak) && (
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--color-text-muted)]" data-testid="end-stats">
          {showXp && (
            <span>
              {alreadyDone ? 'Already counted' : <span className="text-[var(--color-accent-bright)]">+{xpReward} XP</span>}
              <span className="ml-2">{xp.toLocaleString()} XP total</span>
            </span>
          )}
          {showStreak && streak > 0 && (
            <span className="inline-flex items-center gap-1">
              <Flame size={14} aria-hidden /> {streak} day streak
            </span>
          )}
        </p>
      )}

      <Link to={next.to} data-testid="next-stop" className="group mt-9 flex min-h-[72px] items-center justify-between gap-4 rounded-lg bg-[var(--color-accent)] px-5 py-4 text-[#1a1612] transition-colors hover:bg-[var(--color-accent-bright)]">
        <span className="min-w-0">
          <span className="block text-sm font-medium opacity-75">{next.label}</span>
          <span className="block truncate font-serif text-xl font-medium leading-snug">{next.title}</span>
        </span>
        <ArrowRight size={20} className="shrink-0" aria-hidden />
      </Link>

      <p className="mt-4 min-h-11 text-sm text-[var(--color-text-muted)]" aria-live="polite">
        {counting && <Countdown to={next.to} onStay={() => setStay(true)} />}
      </p>
    </div>
  );
}
