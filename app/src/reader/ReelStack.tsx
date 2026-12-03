import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { EndCard } from './EndCard';
import { useReportCard } from './session';
import { Slide } from './slides';
import type { ReaderLayoutProps } from './types';

/** Vertical, one card per screen, snapping. A card taller than the screen scrolls inside its own snap area. */
export function ReelStack({ lesson, cards, onComplete, next, start }: ReaderLayoutProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(start);
  const endIndex = cards.length;
  const atEnd = active === endIndex;
  useReportCard(active);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const mid = el.scrollTop + el.clientHeight / 2;
      let current = 0;
      for (const slide of el.children) {
        const top = (slide as HTMLElement).offsetTop;
        if (top <= mid) current = Number((slide as HTMLElement).dataset.index);
        else break;
      }
      setActive(current);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(measure);
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [cards.length]);

  useEffect(() => {
    const slide = scroller.current?.children[start] as HTMLElement | undefined;
    if (start > 0 && slide) scroller.current!.scrollTop = slide.offsetTop;
    // Only where the lesson opened; later changes to `start` are not a new visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (atEnd) onComplete();
  }, [atEnd, onComplete]);

  const goTo = useCallback((index: number) => {
    const el = scroller.current;
    const slide = el?.children[Math.max(0, Math.min(index, endIndex))] as HTMLElement | undefined;
    if (!el || !slide) return;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ top: slide.offsetTop, behavior: smooth ? 'smooth' : 'auto' });
  }, [endIndex]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement;
      if (target.closest('input, textarea, select, button, a, [contenteditable]')) return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ' || e.key === 'j') {
        e.preventDefault();
        goTo(active + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === 'k') {
        e.preventDefault();
        goTo(active - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, goTo]);

  const meta = `${lesson.duration} min read`;

  return (
    <div className="relative h-full">
      <div
        role="progressbar"
        aria-label="Lesson progress"
        aria-valuemin={0}
        aria-valuemax={endIndex}
        aria-valuenow={active}
        aria-valuetext={atEnd ? 'Finished' : `Card ${active + 1} of ${endIndex}`}
        className="absolute inset-x-0 top-0 z-20 h-[2px] bg-white/[0.06]"
      >
        <div className="h-full origin-left bg-[var(--color-accent)] transition-transform duration-200 motion-reduce:transition-none" style={{ transform: `scaleX(${active / endIndex})` }} />
      </div>

      <DotRail count={endIndex} active={active} goTo={goTo} />

      <div
        ref={scroller}
        tabIndex={0}
        role="region"
        aria-label={`${lesson.title}, ${endIndex} cards`}
        className="reel-scroller h-full snap-y snap-mandatory overflow-y-auto overscroll-contain outline-none"
      >
        {cards.map((card, i) => (
          <section key={card.id} data-index={i} aria-label={`Card ${i + 1} of ${endIndex}`} className="mx-auto flex min-h-full w-full max-w-2xl snap-start flex-col pt-3">
            <Slide card={card} meta={meta} />
            {i === 0 && (
              <p className="pb-5 text-center text-xs text-[var(--color-text-muted)]">
                <span className="md:hidden">Swipe up to read</span>
                <span className="hidden md:inline">Scroll, or press the down arrow</span>
              </p>
            )}
          </section>
        ))}
        <section data-index={endIndex} aria-label="Lesson finished" className="mx-auto flex min-h-full w-full max-w-2xl snap-start flex-col justify-center px-6 py-10 md:px-0">
          <EndCard lessonId={lesson.id} xpReward={lesson.xpReward} next={next} active={atEnd} />
        </section>
      </div>

      <div className="absolute bottom-6 right-6 z-20 hidden flex-col gap-2 md:flex">
        <button type="button" aria-label="Previous card" disabled={active === 0} onClick={() => goTo(active - 1)} className="reel-nav">
          <ArrowUp size={18} aria-hidden />
        </button>
        <button type="button" aria-label="Next card" disabled={atEnd} onClick={() => goTo(active + 1)} className="reel-nav">
          <ArrowDown size={18} aria-hidden />
        </button>
      </div>
    </div>
  );
}

const RAIL_SIZE = 9;

const dot = (i: number, active: number) =>
  `block w-[3px] rounded-full transition-[height] duration-150 motion-reduce:transition-none ${i === active ? 'h-3.5 bg-[var(--color-accent)]' : i < active ? 'h-1.5 bg-[var(--color-accent-dim)]' : 'h-1.5 bg-white/[0.18]'}`;

/**
 * Lessons run from 6 to 100 cards, so the rail shows a window of nine around the current card.
 * On a phone it is a picture of progress and swipes pass through it; from md up each dot is a 44px button.
 */
function DotRail({ count, active, goTo }: { count: number; active: number; goTo: (i: number) => void }) {
  const start = Math.max(0, Math.min(active - Math.floor(RAIL_SIZE / 2), count - RAIL_SIZE));
  const shown = Array.from({ length: Math.min(RAIL_SIZE, count) }, (_, k) => start + k);
  return (
    <>
      <div aria-hidden className="pointer-events-none absolute right-1.5 top-1/2 z-20 flex -translate-y-1/2 flex-col items-center gap-1 md:hidden">
        {shown.map((i) => <span key={i} className={dot(i, active)} />)}
      </div>
      <nav aria-label="Cards" className="absolute right-3 top-1/2 z-20 hidden -translate-y-1/2 flex-col md:flex">
        {shown.map((i) => (
          <button
            key={i}
            type="button"
            aria-label={`Go to card ${i + 1} of ${count}`}
            aria-current={i === active ? 'step' : undefined}
            onClick={() => goTo(i)}
            className="group grid h-11 w-11 place-items-center rounded-full hover:bg-white/[0.05]"
          >
            <span className={dot(i, active)} />
          </button>
        ))}
      </nav>
    </>
  );
}
