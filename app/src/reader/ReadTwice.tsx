import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { READER_LIMITS, clamp, type ReviewSeconds } from '@/state/migrate';
import { usePrefs } from '@/state/prefs';
import { EndCard } from './EndCard';
import { proseOf } from './plainText';
import { RsvpWord } from './RsvpWord';
import { sentencesOf, wordMs, wordsIn } from './rsvp';
import { useHeld, useReportCard } from './session';
import { Slide } from './slides';
import type { Card, ReaderLayoutProps } from './types';
import { useReaderKeys } from './useReaderKeys';

const SWIPE_PX = 50;
const TAP_PX = 10;

/** What a card asks of the reader: words to flash first, how long it then stays up, and whether it waits for them. */
interface Plan {
  words: string[];
  holdMs: number;
  /** A quiz waits for an answer before its hold; a visualization waits for Next. */
  waits: 'answer' | 'next' | null;
}

/**
 * Where the reader is. `visit` counts entries into a card, so repeating a card restarts its timers.
 * `end` is the end card, at `card === cards.length`.
 */
type Step = { card: number; visit: number } & ({ phase: 'flash'; word: number } | { phase: 'hold' } | { phase: 'wait' } | { phase: 'end' });

/** Cards to look at rather than read in a line skip the fast pass. */
const looksAt = (card: Card) =>
  card.type === 'table' || card.type === 'quote' || card.type === 'quiz' || card.type === 'visualization' || Boolean(card.levelId) || /!\[/.test(card.content);

const holdSeconds = (words: number, review: ReviewSeconds) =>
  review === 'auto' ? clamp(2.5 + (0.25 * words) / 10, { min: 3, max: 10 }) : clamp(review, READER_LIMITS.reviewSeconds);

function planOf(card: Card, review: ReviewSeconds): Plan {
  const quizText = card.quiz ? [card.quiz.question, card.quiz.explanation, ...card.quiz.options].join(' ') : '';
  const { title, paragraphs } = proseOf(card);
  const count = wordsIn([title, ...paragraphs.flat(), quizText].join(' ')).length;
  return {
    words: looksAt(card) ? [] : sentencesOf(card, false).flatMap(wordsIn),
    holdMs: holdSeconds(count, review) * 1000,
    waits: card.type === 'quiz' ? 'answer' : card.type === 'visualization' ? 'next' : null,
  };
}

function enter(plans: Plan[], card: number, visit: number): Step {
  const plan = plans[card];
  if (!plan) return { card: plans.length, visit, phase: 'end' };
  if (plan.words.length) return { card, visit, phase: 'flash', word: 0 };
  return { card, visit, phase: plan.waits ? 'wait' : 'hold' };
}

/** The smoke test shortens every timer through this; readers always run at 1. */
const timeScale = (): number => (window as Window & { __readerTimeScale?: number }).__readerTimeScale ?? 1;

/** A slim bar that fills over `ms` of running time, then calls `onDone`. Pausing keeps the time already spent. */
function HoldBar({ ms, running, onDone }: { ms: number; running: boolean; onDone: () => void }) {
  const bar = useRef<HTMLDivElement>(null);
  const elapsed = useRef(0);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    if (!running) return;
    const total = ms * timeScale();
    let last = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      elapsed.current += now - last;
      last = now;
      const share = Math.min(1, elapsed.current / total);
      if (bar.current) bar.current.style.transform = `scaleX(${share})`;
      if (share >= 1) done.current();
      else frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [ms, running]);

  return (
    <div className="h-[3px] overflow-hidden rounded-full bg-ink/[0.08]" aria-hidden data-testid="twice-countdown">
      <div ref={bar} className="h-full origin-left bg-accent" style={{ transform: 'scaleX(0)' }} />
    </div>
  );
}

/** Read twice: each card flashes by word by word, then stays up whole for a short review, then the next card comes. */
export default function ReadTwice({ moduleId, lesson, cards, onComplete, next, start }: ReaderLayoutProps) {
  const { wpm, reviewSeconds } = usePrefs((s) => s.reader);
  const plans = useMemo(() => cards.map((card) => planOf(card, reviewSeconds)), [cards, reviewSeconds]);
  const [stored, setStep] = useState<Step>(() => enter(plans, start, 0));
  // Cards can shrink under an open step (quiz checks turned off in the quick sheet on the quiz card),
  // so a step past the last card reads as the end.
  const step = stored.phase !== 'end' && !plans[stored.card] ? enter(plans, stored.card, stored.visit) : stored;
  const [playing, setPlaying] = useState(true);
  const held = useHeld();
  const running = playing && !held;
  const press = useRef<{ x: number; y: number } | null>(null);
  const plan = plans[step.card];
  const card = cards[step.card];
  useReportCard(step.card);

  const goTo = useCallback((target: number) => setStep((s) => enter(plans, Math.max(0, Math.min(target, plans.length)), s.visit + 1)), [plans]);
  const forward = () => goTo(step.card + 1);
  const repeat = () => {
    goTo(step.phase === 'end' ? 0 : step.card);
    setPlaying(true);
  };
  const toggle = () => (step.phase === 'end' ? repeat() : setPlaying((p) => !p));

  useEffect(() => {
    if (step.phase === 'end') onComplete();
  }, [step.phase, onComplete]);

  useEffect(() => {
    if (!running || step.phase !== 'flash') return;
    const timer = setTimeout(
      () => setStep((s) => (s.phase !== 'flash' ? s : s.word + 1 < plans[s.card].words.length ? { ...s, word: s.word + 1 } : { card: s.card, visit: s.visit, phase: 'hold' })),
      wordMs(plan.words[step.word], wpm) * timeScale(),
    );
    return () => clearTimeout(timer);
  }, [running, step, plan, plans, wpm]);

  useReaderKeys({ ' ': toggle, ArrowRight: forward, ArrowLeft: repeat });

  const onPointerDown = (e: React.PointerEvent) => {
    press.current = (e.target as HTMLElement).closest('button, a, input, select, textarea, table') ? null : { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const down = press.current;
    press.current = null;
    if (!down || window.getSelection()?.toString()) return;
    const dx = e.clientX - down.x;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(e.clientY - down.y)) {
      if (dx < 0) forward();
      else repeat();
    } else if (Math.hypot(dx, e.clientY - down.y) < TAP_PX) toggle();
  };

  const status =
    step.phase === 'end' ? 'Finished'
    : !running ? 'Paused'
    : step.phase === 'flash' ? 'First read'
    : step.phase === 'wait' ? (plan.waits === 'answer' ? 'Answer to go on' : 'Next when you are done')
    : 'Read it again';

  return (
    <div className="relative mx-auto flex h-full w-full max-w-2xl flex-col" data-testid="twice" data-phase={step.phase} data-card={step.card}>
      <p className="flex justify-between gap-3 px-6 pt-16 text-sm text-ink-2 md:px-0" role="status">
        <span className="tabular-nums">{step.phase === 'end' ? lesson.title : `${step.card + 1} of ${cards.length}`}</span>
        <span className={running ? 'text-accent' : ''}>{status}</span>
      </p>

      <div className="relative flex min-h-0 flex-1 select-none flex-col overflow-y-auto" onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => (press.current = null)}>
        {step.phase === 'end' ? (
          <div className="flex flex-1 flex-col justify-center gap-6 px-6 py-10 md:px-0">
            <EndCard moduleId={moduleId} lesson={lesson} next={next} active />
          </div>
        ) : step.phase === 'flash' ? (
          <div className="flex flex-1 flex-col justify-center px-6 md:px-0">
            <p className="mb-8 truncate text-center text-sm text-accent">{card.title || card.kicker || lesson.title}</p>
            <RsvpWord word={plan.words[step.word]} />
            <div className="mx-auto mt-8 h-[2px] w-24 bg-ink/[0.06]" aria-hidden>
              <div className="h-full origin-left bg-accent/50" style={{ transform: `scaleX(${(step.word + 1) / plan.words.length})` }} />
            </div>
          </div>
        ) : (
          <div className="flex min-h-full flex-col pt-3">
            <Slide card={card} meta={`${lesson.duration} min read`} onAnswer={() => setStep((s) => (s.phase === 'wait' && s.card === step.card ? { card: s.card, visit: s.visit, phase: 'hold' } : s))} />
          </div>
        )}
      </div>

      <div className="px-4 pb-3 pt-2 md:px-0">
        <div className="mb-2 h-[3px]">{step.phase === 'hold' && <HoldBar key={`${step.visit}`} ms={plan.holdMs} running={running} onDone={forward} />}</div>
        <div className="flex items-center justify-between">
          <button type="button" onClick={repeat} aria-label={step.phase === 'end' ? 'Read the lesson again' : 'Repeat this card'} className="grid h-11 w-11 place-items-center rounded-full text-ink-2 hover:text-ink">
            <RotateCcw size={19} aria-hidden />
          </button>
          <button type="button" onClick={toggle} disabled={step.phase === 'end'} className="btn btn-ghost disabled:opacity-0">
            {playing ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <button type="button" onClick={forward} disabled={step.phase === 'end'} aria-label="Next card" className="grid h-11 w-11 place-items-center rounded-full text-ink-2 hover:text-ink disabled:opacity-30">
            <SkipForward size={19} aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
