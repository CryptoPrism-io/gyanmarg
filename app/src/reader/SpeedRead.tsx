import { useEffect, useMemo, useState } from 'react';
import { Pause, Play, SkipBack } from 'lucide-react';
import { EndCard } from './EndCard';
import { proseOf } from './plainText';
import { Slide } from './slides';
import type { Card, ReaderLayoutProps } from './types';
import { useReaderKeys } from './useReaderKeys';

interface Word {
  text: string;
  /** Index into `cards`, for the heading shown above the word. */
  card: number;
  startsSentence: boolean;
}

function toWords(cards: Card[]): Word[] {
  return cards.flatMap((card, c) => {
    const { title, paragraphs } = proseOf(card);
    const sentences = [...(title && card.type !== 'overview' ? [title] : []), ...paragraphs.flat()];
    return sentences.flatMap((s) => s.split(/\s+/).filter(Boolean).map((text, k) => ({ text, card: c, startsSentence: k === 0 })));
  });
}

/** The optimal recognition point: the letter the eye should land on, a little left of centre. */
function pivotOf(word: string): number {
  const lead = word.match(/^[^\p{L}\p{N}]*/u)?.[0].length ?? 0;
  const letters = word.length - lead;
  const at = letters <= 1 ? 0 : letters <= 5 ? 1 : letters <= 9 ? 2 : letters <= 13 ? 3 : 4;
  return Math.min(word.length - 1, lead + at);
}

/** Longer stops at the ends of sentences and clauses give the reader a breath. */
function pauseFactor(word: string): number {
  if (/[.!?]["”’)]*$/.test(word)) return 2.2;
  if (/[,;:—–]["”’)]*$/.test(word)) return 1.5;
  return word.length > 9 ? 1.2 : 1;
}

/** Speed read: one word at a time in a fixed spot, its recognition point lit, at a pace the reader sets. */
export default function SpeedRead({ lesson, cards, onComplete, next }: ReaderLayoutProps) {
  const words = useMemo(() => toWords(cards), [cards]);
  const extras = useMemo(() => cards.filter((c) => c.type === 'quiz' || c.type === 'visualization'), [cards]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [wpm, setWpm] = useState(300);
  const finished = index >= words.length;

  useEffect(() => {
    if (finished) onComplete();
  }, [finished, onComplete]);

  useEffect(() => {
    if (!playing || finished) return;
    const timer = setTimeout(() => setIndex((i) => i + 1), (60000 / wpm) * pauseFactor(words[index].text));
    return () => clearTimeout(timer);
  }, [playing, index, wpm, words, finished]);

  const toggle = () => {
    if (finished) {
      setIndex(0);
      setPlaying(true);
    } else setPlaying((p) => !p);
  };

  const backASentence = () =>
    setIndex((i) => {
      let k = Math.min(i, words.length - 1);
      while (k > 0 && !words[k].startsSentence) k--;
      if (k > 0 && i - k < 3) {
        k--;
        while (k > 0 && !words[k].startsSentence) k--;
      }
      return Math.max(0, k);
    });

  useReaderKeys({ ' ': toggle, ArrowLeft: backASentence });

  const word = words[Math.min(index, words.length - 1)]?.text ?? '';
  const pivot = pivotOf(word);
  const heading = words[index] ? cards[words[index].card].title || cards[words[index].card].kicker || lesson.title : '';
  const started = index > 0 || playing;

  return (
    <div className="relative h-full overflow-y-auto">
      <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col px-6 pb-8 pt-16 md:px-0">
        {!finished ? (
          <div className="flex flex-1 flex-col">
            <p className="truncate text-sm text-[var(--color-accent)]">{started ? heading : `${lesson.title} · ${words.length} words`}</p>
            <div className="flex flex-1 flex-col items-center justify-center py-10">
              <div aria-hidden className="h-3 w-px bg-[var(--color-accent-dim)]" />
              <div
                className="grid w-full grid-cols-[1fr_auto_1fr] py-3 font-serif text-[calc(2.25rem*var(--reader-scale))] leading-none text-text-primary md:text-[calc(3rem*var(--reader-scale))]"
                aria-live="off"
                data-testid="rsvp-word"
              >
                {started ? (
                  <>
                    <span className="whitespace-pre text-right">{word.slice(0, pivot)}</span>
                    <span className="text-[var(--color-accent-bright)]">{word.charAt(pivot)}</span>
                    <span className="whitespace-pre">{word.slice(pivot + 1)}</span>
                  </>
                ) : (
                  <span className="col-span-3 text-center text-[var(--color-text-muted)]">Ready</span>
                )}
              </div>
              <div aria-hidden className="h-3 w-px bg-[var(--color-accent-dim)]" />
            </div>
            <div className="h-[2px] bg-white/[0.06]" aria-hidden>
              <div className="h-full origin-left bg-[var(--color-accent)]" style={{ transform: `scaleX(${index / Math.max(1, words.length)})` }} />
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button type="button" onClick={toggle} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--color-accent)] px-5 text-sm font-medium text-[#1a1612]">
                {playing ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
                {playing ? 'Pause' : index > 0 ? 'Resume' : 'Start'}
              </button>
              <button type="button" onClick={backASentence} disabled={index === 0} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/15 px-4 text-sm text-text-primary disabled:opacity-40">
                <SkipBack size={16} aria-hidden /> Back a sentence
              </button>
              <button type="button" onClick={() => setIndex(words.length)} className="ml-auto min-h-11 px-1 text-sm text-[var(--color-text-muted)] underline underline-offset-4 hover:text-text-primary">
                Skip to the end
              </button>
            </div>
            <label className="mt-5 block text-sm text-[var(--color-text-muted)]">
              <span className="flex justify-between">
                Speed <span className="tabular-nums text-text-primary">{wpm} words a minute</span>
              </span>
              <input type="range" min={150} max={600} step={25} value={wpm} onChange={(e) => setWpm(Number(e.target.value))} className="mt-1 h-11 w-full accent-[var(--color-accent)]" />
            </label>
          </div>
        ) : (
          <div className="flex flex-1 flex-col justify-center gap-6">
            {extras.map((card) => (
              <div key={card.id} className="-mx-6 md:mx-0">
                <Slide card={card} meta="" flow />
              </div>
            ))}
            <EndCard lessonId={lesson.id} xpReward={lesson.xpReward} next={next} active />
            <button type="button" onClick={toggle} className="self-start min-h-11 text-sm text-[var(--color-text-muted)] underline underline-offset-4 hover:text-text-primary">
              Read it again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
