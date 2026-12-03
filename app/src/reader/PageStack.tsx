import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { EndCard } from './EndCard';
import { useReportCard } from './session';
import { Slide } from './slides';
import type { ReaderLayoutProps } from './types';
import { useReaderKeys } from './useReaderKeys';

/** Book pages: one card per page, turned sideways. A page taller than the screen scrolls down inside itself. */
export default function PageStack({ lesson, cards, onComplete, next, start }: ReaderLayoutProps) {
  const book = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(start);
  const last = cards.length;
  const atEnd = page === last;
  useReportCard(page);

  useEffect(() => {
    const el = book.current;
    if (!el) return;
    el.scrollLeft = start * el.clientWidth;
    let frame = 0;
    const onScroll = () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        setPage(Math.round(el.scrollLeft / el.clientWidth));
      });
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
    // Opens at `start` once; turning pages afterwards is the reader's.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (atEnd) onComplete();
  }, [atEnd, onComplete]);

  const turnTo = useCallback((target: number) => {
    const el = book.current;
    if (!el) return;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ left: Math.max(0, Math.min(target, last)) * el.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
  }, [last]);

  useReaderKeys({
    ArrowRight: () => turnTo(page + 1),
    PageDown: () => turnTo(page + 1),
    ArrowLeft: () => turnTo(page - 1),
    PageUp: () => turnTo(page - 1),
  });

  return (
    <div className="relative h-full">
      <div ref={book} tabIndex={0} role="region" aria-label={`${lesson.title}, ${last + 1} pages`} className="reel-scroller flex h-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain outline-none">
        {cards.map((card, i) => (
          <section key={card.id} aria-label={`Page ${i + 1} of ${last + 1}`} className="h-full w-full shrink-0 snap-start overflow-y-auto">
            <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col pb-14 pt-3">
              <Slide card={card} meta={`${lesson.duration} min read`} />
            </div>
          </section>
        ))}
        <section aria-label="Lesson finished" className="h-full w-full shrink-0 snap-start overflow-y-auto">
          <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col justify-center px-6 py-10 md:px-0">
            <EndCard lessonId={lesson.id} xpReward={lesson.xpReward} next={next} active={atEnd} />
          </div>
        </section>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-center gap-3 pb-3">
        <span className="pointer-events-auto hidden md:block">
          <button type="button" aria-label="Previous page" disabled={page === 0} onClick={() => turnTo(page - 1)} className="reel-nav">
            <ArrowLeft size={18} aria-hidden />
          </button>
        </span>
        <span className="min-w-[4.5rem] rounded-full bg-base/70 px-3 py-1 text-center text-sm tabular-nums text-[var(--color-text-muted)] backdrop-blur-sm" aria-live="polite" data-testid="page-count">
          {page + 1} / {last + 1}
        </span>
        <span className="pointer-events-auto hidden md:block">
          <button type="button" aria-label="Next page" disabled={atEnd} onClick={() => turnTo(page + 1)} className="reel-nav">
            <ArrowRight size={18} aria-hidden />
          </button>
        </span>
      </div>
    </div>
  );
}
