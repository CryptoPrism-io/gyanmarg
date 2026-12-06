import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { lessonIdsOf, lessonPath, lessonSummary, modulePath, moduleById, parseLessonPath, shortLesson } from '@/lib/catalog';
import { openShare } from '@/share/open';
import { usePrefs } from '@/state/prefs';
import { useProgress } from '@/state/progress';
import { liveStreak } from '@/state/migrate';
import type { PathwayLesson } from '@/types';
import { useHeld } from './session';
import type { NextStop } from './types';
import { InstallLine } from './InstallLine';

const AUTO_NEXT_SECONDS = 6;
/** A next stop longer than this also offers one short lesson of at most SHORT_MINUTES. */
const LONG_MINUTES = 8;
const SHORT_MINUTES = 5;

// Badges load only once a first reading of a lesson reaches its end card.
const EndBadge = lazy(() => import('@/gamify/EndBadge'));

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
      <button type="button" onClick={onStay} className="min-h-11 px-1 font-medium text-ink underline decoration-accent underline-offset-4">
        Stay here
      </button>
    </>
  );
}

/** The colophon: the lesson's takeaway as a pull quote, the next stop, then the exercise if it has one. The next
 * stop comes before the exercise so it fits on a phone screen without scrolling. */
export function EndCard({ moduleId, lesson, next, active }: { moduleId: string; lesson: PathwayLesson; next: NextStop; active: boolean }) {
  const { showXp, showStreak, autoNext, celebrations } = usePrefs((s) => s.reader);
  const xp = useProgress((s) => s.xp);
  const streak = useProgress((s) => liveStreak(s.streak, new Date()));
  // Whether this visit is the one that earned the XP: true only if the lesson was not complete when it opened.
  const [alreadyDone] = useState(() => useProgress.getState().completed.includes(lesson.id));
  const [stay, setStay] = useState(false);
  // Kept once reached, so scrolling back up from the end card does not drop a badge line already shown.
  const [reached, setReached] = useState(false);
  if (active && !reached) setReached(true);
  const counting = active && autoNext && !stay && next.kind !== 'library';
  const ids = lessonIdsOf(moduleId);
  const module = moduleById.get(moduleId);
  const completed = useProgress((s) => s.completed);
  // When the next stop is long, one short lesson the reader has not finished, as a lighter option beside it.
  const nextPlace = parseLessonPath(next.to);
  const nextLessonId = nextPlace?.lessonId ?? null;
  const nextIsLong = nextPlace ? (lessonSummary(nextPlace.moduleId, nextPlace.lessonId)?.minutes ?? 0) > LONG_MINUTES : false;
  const short = useMemo(
    () => (nextLessonId && nextIsLong ? shortLesson(moduleId, lesson.id, new Set(completed), [nextLessonId], SHORT_MINUTES) : null),
    [moduleId, lesson.id, completed, nextLessonId, nextIsLong],
  );
  const takeaway = lesson.content?.keyTakeaway;

  return (
    <div className="mx-auto w-full max-w-xl">
      <svg aria-hidden className={`mx-auto mb-4 block text-accent ${celebrations && active ? 'origin-center motion-safe:animate-[ornament_600ms_cubic-bezier(0.16,1,0.3,1)]' : ''}`} width="120" height="14" viewBox="0 0 120 14">
        <path d="M0 7h50M70 7h50" stroke="currentColor" strokeWidth="1" />
        <path d="M60 1l6 6-6 6-6-6z" fill="none" stroke="currentColor" strokeWidth="1" />
      </svg>
      <p className="text-center text-[15.5px] italic text-ink-2">
        Lesson {ids.indexOf(lesson.id) + 1} of {ids.length}, finished
      </p>
      <h2 className="mb-5 mt-1 text-center text-[24px] font-medium leading-tight text-head">{lesson.title}</h2>
      {takeaway && (
        <>
          <blockquote className="text-pretty text-center text-[calc(1.2rem*var(--reader-scale,1))] italic leading-[1.42] text-ink">{takeaway}</blockquote>
          <p className="mt-1 text-center">
            <button
              type="button"
              data-testid="end-share"
              onClick={() => openShare({ kind: 'quote', text: takeaway, source: lesson.title, moduleId, lessonId: lesson.id })}
              className="min-h-11 px-2 font-sans text-[14px] text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink hover:decoration-accent"
            >
              Share this idea
            </button>
          </p>
        </>
      )}
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 border-y border-rule py-3">
        <p className="col-span-2 text-[14px] italic text-accent">{next.label}</p>
        <p className="text-[17.5px] font-medium leading-snug text-head">{next.title}</p>
      </div>

      {(showXp || showStreak) && (
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-sans text-[13px] tabular-nums text-ink-2" data-testid="end-stats">
          {showXp && (
            <span>
              {alreadyDone ? 'Already counted' : <span className="font-semibold text-accent">+{lesson.xpReward} XP</span>}
              <span className="ml-2">{xp.toLocaleString()} XP in all</span>
            </span>
          )}
          {showStreak && streak > 0 && <span>{streak} day streak</span>}
        </p>
      )}

      {reached && !alreadyDone && (
        <Suspense fallback={null}>
          <EndBadge lessonId={lesson.id} celebrations={celebrations} />
        </Suspense>
      )}

      <div className="mt-5 grid gap-2.5">
        <Link to={next.to} data-testid="next-stop" className="btn min-h-12">
          {next.label}
        </Link>
        {next.kind !== 'library' && module && (
          <Link to={modulePath(moduleId)} className="btn btn-ghost">
            Back to {module.title}
          </Link>
        )}
      </div>

      <p className="mt-3 min-h-11 text-center font-sans text-sm text-ink-2" aria-live="polite">
        {counting && <Countdown to={next.to} onStay={() => setStay(true)} />}
      </p>
      {short && (
        <p data-testid="end-short" className="mt-1 text-center text-[15.5px] text-ink-2">
          Or a short one:{' '}
          <Link to={lessonPath(short.moduleId, short.lessonId)} className="inline-flex min-h-11 items-center text-ink underline decoration-accent underline-offset-4">
            {short.title}
          </Link>{' '}
          · {short.minutes} min
        </p>
      )}
      {reached && completed.length > 0 && <InstallLine />}
      {lesson.content?.actionItem && (
        <div className="mt-4 border-t border-rule pt-4">
          <h3 className="text-[16px] font-medium text-head">Tonight&rsquo;s exercise</h3>
          <p className="mt-1 text-[16px] leading-[1.55] text-ink">{lesson.content.actionItem}</p>
        </div>
      )}

    </div>
  );
}
