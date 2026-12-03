import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTheme } from '@/app/theme';
import { lessonIdsOf, moduleById } from '@/lib/catalog';
import { coverPlate } from '@/lib/plates';
import { EndCard } from './EndCard';
import { useHeld, useReportCard } from './session';
import { Slide } from './slides';
import type { Card, ReaderLayoutProps } from './types';
import { useReaderKeys } from './useReaderKeys';

const TAP_MS = 250;
const TAP_PX = 10;

/** Slides the reader works with rather than reads in a glance hold still. */
const holdsStill = (card: Card | undefined) => !card || card.type === 'quiz' || card.type === 'visualization';

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

function usePageHidden(): boolean {
  const [hidden, setHidden] = useState(document.hidden);
  useEffect(() => {
    const onChange = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);
  return hidden;
}

/** Stories: tap right to go on, left to go back. Each slide plays for six seconds; holding pauses it. */
export default function Stories({ moduleId, lesson, cards, onComplete, next, start }: ReaderLayoutProps) {
  const [index, setIndex] = useState(start);
  const [held, setHeld] = useState(false);
  const press = useRef<{ x: number; y: number; at: number } | null>(null);
  const reduced = useReducedMotion();
  const hidden = usePageHidden();
  const last = cards.length;
  const atEnd = index === last;
  const sheetOpen = useHeld();
  const playing = !reduced && !held && !sheetOpen && !hidden && !holdsStill(cards[index]);
  useReportCard(index);

  const go = useCallback((step: number) => setIndex((i) => Math.max(0, Math.min(last, i + step))), [last]);

  useEffect(() => {
    if (atEnd) onComplete();
  }, [atEnd, onComplete]);

  useReaderKeys({ ArrowRight: () => go(1), ' ': () => go(1), Enter: () => go(1), ArrowLeft: () => go(-1) });

  const interactive = (target: EventTarget) => (target as HTMLElement).closest('button, a, input, select, textarea, table');

  const onPointerDown = (e: React.PointerEvent) => {
    if (interactive(e.target)) return;
    press.current = { x: e.clientX, y: e.clientY, at: performance.now() };
    setHeld(true);
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const down = press.current;
    press.current = null;
    setHeld(false);
    if (!down || performance.now() - down.at > TAP_MS || Math.hypot(e.clientX - down.x, e.clientY - down.y) > TAP_PX) return;
    const box = e.currentTarget.getBoundingClientRect();
    go(e.clientX - box.left < box.width / 3 ? -1 : 1);
  };
  const release = () => {
    press.current = null;
    setHeld(false);
  };

  const card = cards[index];
  const theme = useTheme();

  return (
    <div className="relative mx-auto flex h-full w-full max-w-2xl flex-col">
      <StoryBars count={last + 1} index={index} playing={playing} reduced={reduced} onDone={() => go(1)} />
      <p className="flex items-center gap-2.5 px-4 pb-2 font-sans text-[13.5px] text-ink-2 md:px-0">
        <span className="plate w-7 shrink-0" style={{ outlineOffset: 1 }}>
          <img src={coverPlate(moduleId, theme)} alt="" width={28} height={35} decoding="async" />
        </span>
        <span>
          <b className="font-semibold text-ink">{moduleById.get(moduleId)?.title}</b> lesson {lessonIdsOf(moduleId).indexOf(lesson.id) + 1}
        </span>
      </p>
      <p className="sr-only" aria-live="polite">{atEnd ? 'Lesson finished' : `Slide ${index + 1} of ${last + 1}`}</p>

      <div
        className="relative flex min-h-0 flex-1 select-none flex-col overflow-y-auto"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={release}
        onPointerLeave={release}
        onContextMenu={(e) => e.preventDefault()}
        data-testid="stories"
      >
        {card ? (
          <Slide key={card.id} card={card} meta={`${lesson.duration} min read`} look="story" />
        ) : (
          <div className="flex flex-1 flex-col justify-center px-6 py-10 md:px-0">
            <EndCard moduleId={moduleId} lesson={lesson} next={next} active={atEnd} />
          </div>
        )}
      </div>

      <div className="flex items-center justify-between px-2 pb-2">
        <button type="button" aria-label="Previous card" disabled={index === 0} onClick={() => go(-1)} className="icon-btn">
          <ChevronLeft size={20} aria-hidden />
        </button>
        <span className="font-sans text-[12.5px] text-ink-2">{held && !reduced ? 'Paused' : 'Tap left to go back, right for more'}</span>
        <button type="button" aria-label="Next card" disabled={atEnd} onClick={() => go(1)} className="icon-btn">
          <ChevronRight size={20} aria-hidden />
        </button>
      </div>
    </div>
  );
}

/** The playing bar is a CSS animation, so a slide plays without re-rendering the card sixty times a second. */
function StoryBars({ count, index, playing, reduced, onDone }: { count: number; index: number; playing: boolean; reduced: boolean; onDone: () => void }) {
  const fill = 'block h-full origin-left bg-accent';
  const current = reduced ? (
    <span className={fill} />
  ) : (
    <span key={index} className={`${fill} animate-[story-fill_6s_linear_forwards]`} style={{ animationPlayState: playing ? 'running' : 'paused' }} onAnimationEnd={onDone} />
  );
  // Long lessons get one bar: a hundred segments would each be a pixel wide on a phone.
  if (count > 24) {
    return (
      <div className="flex px-4 pb-3 pt-3 md:px-0" aria-hidden>
        <span className="absolute h-0 w-0 overflow-hidden">{current}</span>
        <span className="h-[2px] w-full overflow-hidden bg-rule">
          <span className="block h-full origin-left bg-accent transition-transform motion-reduce:transition-none" style={{ transform: `scaleX(${(index + 1) / count})` }} />
        </span>
      </div>
    );
  }
  return (
    <div className="flex gap-1 px-4 pb-3 pt-3 md:px-0" aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="h-[2px] flex-1 overflow-hidden bg-rule">
          {i < index ? <span className={fill} /> : i === index ? current : null}
        </span>
      ))}
    </div>
  );
}
