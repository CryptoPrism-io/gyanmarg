import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronUp } from 'lucide-react';
import { EndCard } from './EndCard';
import { useReportCard } from './session';
import { Slide } from './slides';
import type { ReaderLayoutProps } from './types';
import { useWide } from './useWide';
import { Verso } from './Verso';

/** Vertical, one card per screen, snapping. A card taller than the screen scrolls inside its own snap area. */
export function ReelStack({ moduleId, lesson, cards, onComplete, next, start }: ReaderLayoutProps) {
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(start);
  const endIndex = cards.length;
  const atEnd = active === endIndex;
  useReportCard(active);
  const wide = useWide();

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
  const folio = atEnd ? 'Finished' : `Card ${active + 1} of ${endIndex}`;

  return (
    <div className="h-full bg-surface lg:grid lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)] lg:bg-bg lg:px-8 lg:py-6">
      {wide && <Verso moduleId={moduleId} lesson={lesson} folio={folio} />}
      <div className="relative h-full min-h-0 lg:border lg:border-l-0 lg:border-rule lg:bg-surface">
        <div
          role="progressbar"
          aria-label="Lesson progress"
          aria-valuemin={0}
          aria-valuemax={endIndex}
          aria-valuenow={active}
          aria-valuetext={atEnd ? 'Finished' : `Card ${active + 1} of ${endIndex}`}
          className="absolute inset-x-0 top-0 z-20 h-px bg-rule"
        >
          <div className="h-full origin-left bg-accent transition-transform duration-200 motion-reduce:transition-none" style={{ transform: `scaleX(${active / endIndex})` }} />
        </div>

        <TickRail count={endIndex} active={active} goTo={goTo} />

        <div
          ref={scroller}
          tabIndex={0}
          role="region"
          aria-label={`${lesson.title}, ${endIndex} cards`}
          className="reel-scroller h-full snap-y snap-mandatory overflow-y-auto overscroll-contain outline-none"
        >
          {cards.map((card, i) => (
            <section key={card.id} data-index={i} aria-label={`Card ${i + 1} of ${endIndex}`} className="mx-auto flex min-h-full w-full max-w-2xl snap-start flex-col pr-4 pt-3 lg:max-w-none lg:px-14 lg:pr-20">
              <Slide card={card} meta={meta} look="reel" />
              <p className="flex items-center justify-between gap-4 px-6 pb-4 text-[14px] italic tabular-nums text-ink-2 md:px-0">
                <span>
                  <span className="text-accent">{i + 1}</span> of {endIndex}
                </span>
                {i === 0 && (
                  <span className="flex items-center gap-1 font-sans text-[13px] not-italic">
                    <ChevronUp size={16} aria-hidden className="md:hidden" />
                    <span className="md:hidden">Swipe up for the next card</span>
                    <span className="hidden md:inline">Scroll, or press the down arrow</span>
                  </span>
                )}
              </p>
            </section>
          ))}
          <section data-index={endIndex} aria-label="Lesson finished" className="mx-auto flex min-h-full w-full max-w-2xl snap-start flex-col justify-center px-6 py-8 md:px-0 lg:max-w-none lg:px-14">
            <EndCard moduleId={moduleId} lesson={lesson} next={next} active={atEnd} />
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
    </div>
  );
}

const RAIL_SIZE = 9;

const tick = (i: number, active: number) =>
  `block w-[3px] rounded-full transition-[height,background-color] duration-300 ease-folio motion-reduce:transition-none ${i === active ? 'h-[30px] bg-accent' : i < active ? 'h-3.5 bg-accent/50' : 'h-3.5 bg-rule'}`;

/**
 * Lessons run from 6 to 100 cards, so the rail shows a window of nine ticks around the current card.
 * On a phone it is a picture of progress and swipes pass through it; from md up each tick is a 44px button.
 */
function TickRail({ count, active, goTo }: { count: number; active: number; goTo: (i: number) => void }) {
  const start = Math.max(0, Math.min(active - Math.floor(RAIL_SIZE / 2), count - RAIL_SIZE));
  const shown = Array.from({ length: Math.min(RAIL_SIZE, count) }, (_, k) => start + k);
  return (
    <>
      <div aria-hidden className="pointer-events-none absolute right-2 top-1/2 z-20 flex -translate-y-1/2 flex-col items-center gap-[7px] md:hidden">
        {shown.map((i) => <span key={i} className={tick(i, active)} />)}
      </div>
      <nav aria-label="Cards" className="absolute right-3 top-1/2 z-20 hidden -translate-y-1/2 flex-col md:flex">
        {shown.map((i) => (
          <button
            key={i}
            type="button"
            aria-label={`Go to card ${i + 1} of ${count}`}
            aria-current={i === active ? 'step' : undefined}
            onClick={() => goTo(i)}
            className="group grid h-11 w-11 place-items-center rounded-full hover:bg-surface-2"
          >
            <span className={tick(i, active)} />
          </button>
        ))}
      </nav>
    </>
  );
}
