import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { moduleById } from '@/lib/catalog';
import { EndCard } from './EndCard';
import { useReportCard } from './session';
import { Slide } from './slides';
import type { ReaderLayoutProps } from './types';
import { useReaderKeys } from './useReaderKeys';
import { useWide } from './useWide';

/** One printed page: running head, text, folio. The last page of a spread gets the turned corner. */
function Leaf({ head, folio, corner, children }: { head: [string, string]; folio: number; corner: boolean; children: ReactNode }) {
  return (
    <div className="relative flex h-full min-h-0 flex-1 flex-col bg-surface">
      <p className="flex justify-between gap-4 px-6 pt-5 text-[13px] italic text-ink-2 md:px-9">
        <span className="truncate">{head[0]}</span>
        <span className="truncate">{head[1]}</span>
      </p>
      <div className="min-h-0 flex-1 overflow-y-auto px-1 md:px-9">{children}</div>
      <p className="pb-3 pt-2 text-center text-[13px] italic tabular-nums text-ink-2">{folio}</p>
      {corner && <span aria-hidden className="absolute bottom-0 right-0 border-b-[22px] border-l-[22px] border-b-bg border-l-rule" />}
    </div>
  );
}

/**
 * Book pages: turned sideways, one page at a time on a phone and a two-page spread on a wide screen.
 * A page taller than the screen scrolls inside itself.
 */
export default function PageStack({ moduleId, lesson, cards, onComplete, next, start }: ReaderLayoutProps) {
  const book = useRef<HTMLDivElement>(null);
  const perSpread = useWide() ? 2 : 1;
  const last = cards.length;
  const spreads = Math.floor(last / perSpread) + 1;
  const [spread, setSpread] = useState(Math.floor(start / perSpread));
  const page = Math.min(spread * perSpread, last);
  const atEnd = spread === spreads - 1;
  useReportCard(page);

  useEffect(() => {
    const el = book.current;
    if (!el) return;
    let frame = 0;
    const onScroll = () => {
      frame ||= requestAnimationFrame(() => {
        frame = 0;
        setSpread(Math.round(el.scrollLeft / el.clientWidth));
      });
    };
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      el.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  // Opens at `start`, and keeps the same page in view when the window crosses between one page and a spread.
  const opened = useRef(start);
  useEffect(() => {
    const el = book.current;
    if (el) el.scrollLeft = Math.floor(opened.current / perSpread) * el.clientWidth;
  }, [perSpread]);
  useEffect(() => {
    opened.current = page;
  }, [page]);

  useEffect(() => {
    if (atEnd) onComplete();
  }, [atEnd, onComplete]);

  const turnTo = useCallback((target: number) => {
    const el = book.current;
    if (!el) return;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ left: Math.max(0, Math.min(target, spreads - 1)) * el.clientWidth, behavior: smooth ? 'smooth' : 'auto' });
  }, [spreads]);

  useReaderKeys({
    ArrowRight: () => turnTo(spread + 1),
    PageDown: () => turnTo(spread + 1),
    ArrowLeft: () => turnTo(spread - 1),
    PageUp: () => turnTo(spread - 1),
  });

  const moduleTitle = moduleById.get(moduleId)?.title ?? '';
  const pageOf = (i: number) =>
    i === last ? (
      <div className="flex min-h-full flex-col justify-center px-5 py-8">
        <EndCard moduleId={moduleId} lesson={lesson} next={next} active={atEnd} />
      </div>
    ) : (
      <div className="flex min-h-full flex-col pb-4">
        <Slide card={cards[i]} meta={`${lesson.duration} min read`} look="page" />
      </div>
    );
  const label = perSpread === 2 ? `Pages ${page + 1} to ${Math.min(page + 2, last + 1)} of ${last + 1}` : `${page + 1} / ${last + 1}`;

  return (
    <div className="relative h-full bg-bg">
      <div ref={book} tabIndex={0} role="region" aria-label={`${lesson.title}, ${last + 1} pages`} className="reel-scroller flex h-full snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain outline-none">
        {Array.from({ length: spreads }, (_, s) => {
          const pages = Array.from({ length: perSpread }, (_, k) => s * perSpread + k).filter((i) => i <= last);
          return (
            <section
              key={s}
              aria-label={perSpread === 2 ? `Pages ${pages[0] + 1} to ${pages[pages.length - 1] + 1}` : pages[0] === last ? 'Lesson finished' : `Page ${pages[0] + 1} of ${last + 1}`}
              className="h-full w-full shrink-0 snap-start px-2.5 pb-14 pt-3 md:px-6 lg:px-10 lg:pb-16 lg:pt-6"
            >
              <div className="mx-auto flex h-full max-w-2xl border border-rule shadow-[3px_0_0_-1px_var(--pm-surface),3px_0_0_0_var(--pm-rule),6px_0_0_-1px_var(--pm-surface),6px_0_0_0_var(--pm-rule)] lg:max-w-6xl">
                {pages.map((i, k) => (
                  <div key={i} className={`flex min-w-0 flex-1 ${k > 0 ? 'border-l border-rule' : ''}`}>
                    <Leaf head={k === 0 ? [moduleTitle, lesson.title] : [lesson.title, `${lesson.duration} min`]} folio={i + 1} corner={k === pages.length - 1 && i !== last}>
                      {pageOf(i)}
                    </Leaf>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-center justify-center gap-3 pb-2">
        <span className="pointer-events-auto hidden md:block">
          <button type="button" aria-label="Previous page" disabled={spread === 0} onClick={() => turnTo(spread - 1)} className="reel-nav">
            <ArrowLeft size={18} aria-hidden />
          </button>
        </span>
        <span className="min-w-[4.5rem] text-center font-sans text-sm tabular-nums text-ink-2" aria-live="polite" data-testid="page-count">
          {label}
        </span>
        <span className="pointer-events-auto hidden md:block">
          <button type="button" aria-label="Next page" disabled={atEnd} onClick={() => turnTo(spread + 1)} className="reel-nav">
            <ArrowRight size={18} aria-hidden />
          </button>
        </span>
      </div>
    </div>
  );
}
