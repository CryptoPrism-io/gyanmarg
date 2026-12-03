import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowDown } from 'lucide-react';
import { usePrefs } from '@/state/prefs';
import { EndCard } from './EndCard';
import { loadLesson, type LoadedLesson } from './lessonSource';
import { useReaderSession } from './session';
import { Slide } from './slides';
import { useSeen } from './useSeen';
import type { NextStop, ReaderLayoutProps } from './types';

/** The next lesson's opening cards, fetched while this one is read, so the page keeps going. */
function useRunOn(next: NextStop, enabled: boolean): LoadedLesson | null {
  const quizzes = usePrefs((s) => s.reader.quizzes);
  const [loaded, setLoaded] = useState<LoadedLesson | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const [, , moduleId, lessonId] = next.to.split('/');
    let live = true;
    loadLesson(moduleId, lessonId, quizzes).then((l) => live && setLoaded(l), () => {});
    return () => {
      live = false;
    };
  }, [next.to, enabled, quizzes]);
  return loaded;
}

const RUN_ON_CARDS = 3;

/** The whole lesson on one page. With auto-next on, the next lesson starts below and takes over as it reaches the top. */
export default function Article({ lesson, cards, onComplete, next, start }: ReaderLayoutProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const nextHead = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { report } = useReaderSession();
  const autoNext = usePrefs((s) => s.reader.autoNext);
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);
  const runOnAllowed = autoNext && next.kind !== 'library';
  const runOn = useRunOn(next, runOnAllowed);
  const showRunOn = runOnAllowed && runOn !== null;

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>(`[data-index="${start}"]`);
    if (start > 0 && card) el.scrollTop = card.offsetTop;
    let frame = 0;
    const onScroll = () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        const total = (end.current?.offsetTop ?? el.scrollHeight) - el.clientHeight;
        setProgress(total > 0 ? Math.min(1, el.scrollTop / total) : 1);
        let card = 0;
        for (const node of el.querySelectorAll<HTMLElement>('article > [data-index]')) {
          if (node.offsetTop > el.scrollTop + el.clientHeight / 3) break;
          card = Number(node.dataset.index);
        }
        report(end.current && end.current.offsetTop < el.scrollTop + el.clientHeight / 3 ? cards.length : card);
      });
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
    // Opens at `start` once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useSeen(scroller, end, '0px', () => {
    setDone(true);
    onComplete();
  });
  useSeen(scroller, nextHead, '0px 0px -88% 0px', () => navigate(next.to), showRunOn);

  return (
    <div className="relative h-full">
      <div role="progressbar" aria-label="Lesson progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} className="absolute inset-x-0 top-0 z-20 h-[2px] bg-white/[0.06]">
        <div className="h-full origin-left bg-[var(--color-accent)]" style={{ transform: `scaleX(${progress})` }} />
      </div>

      <div ref={scroller} tabIndex={0} role="region" aria-label={lesson.title} data-testid="article" className="h-full overflow-y-auto overscroll-contain outline-none">
        <article className="mx-auto w-full max-w-2xl pb-6 pt-3">
          {cards.map((card, i) => (
            <div key={card.id} data-index={i}>
              <Slide card={card} meta={`${lesson.duration} min read`} flow />
            </div>
          ))}
        </article>
        <div ref={end} className="h-px" />

        {showRunOn ? (
          <div className="mx-auto w-full max-w-2xl pb-[60vh]">
            <div className="mx-6 border-t border-white/[0.08] py-8 md:mx-0">
              <p className="text-sm text-[var(--color-text-muted)]">
                Lesson complete. Keep scrolling: <Link to={next.to} className="text-[var(--color-accent-bright)] underline underline-offset-4">{next.label.toLowerCase()}</Link> starts here.
              </p>
              <ArrowDown size={18} className="mt-4 text-[var(--color-accent)] motion-safe:animate-bounce" aria-hidden />
            </div>
            <div ref={nextHead} aria-label={`Next: ${runOn.lesson.title}`}>
              {runOn.cards.slice(0, RUN_ON_CARDS).map((card) => (
                <Slide key={card.id} card={card} meta={`${runOn.lesson.duration} min read`} flow />
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto flex min-h-[80%] w-full max-w-2xl flex-col justify-center px-6 py-10 md:px-0">
            <EndCard lessonId={lesson.id} xpReward={lesson.xpReward} next={next} active={done} />
          </div>
        )}
      </div>
    </div>
  );
}
