import { useEffect, useMemo, useState } from 'react';
import { Pause, Play, SkipBack } from 'lucide-react';
import { READER_LIMITS } from '@/state/migrate';
import { usePrefs } from '@/state/prefs';
import { EndCard } from './EndCard';
import { RsvpWord } from './RsvpWord';
import { sentencesOf, wordMs, wordsIn } from './rsvp';
import { useHeld, useReportCard } from './session';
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
  return cards.flatMap((card, c) =>
    sentencesOf(card, true).flatMap((s) => wordsIn(s).map((text, k) => ({ text, card: c, startsSentence: k === 0 }))),
  );
}

/** Speed read: one word at a time in a fixed spot, its recognition point lit, at a pace the reader sets. */
export default function SpeedRead({ lesson, cards, onComplete, next, start }: ReaderLayoutProps) {
  const words = useMemo(() => toWords(cards), [cards]);
  const extras = useMemo(() => cards.filter((c) => c.type === 'quiz' || c.type === 'visualization'), [cards]);
  const [index, setIndex] = useState(() => {
    const first = words.findIndex((w) => w.card >= start);
    return first === -1 ? words.length : first;
  });
  const [playing, setPlaying] = useState(false);
  const wpm = usePrefs((s) => s.reader.wpm);
  const setReader = usePrefs((s) => s.setReader);
  const held = useHeld();
  const finished = index >= words.length;
  useReportCard(words[index]?.card ?? cards.length);

  useEffect(() => {
    if (finished) onComplete();
  }, [finished, onComplete]);

  useEffect(() => {
    if (!playing || held || finished) return;
    const timer = setTimeout(() => setIndex((i) => i + 1), wordMs(words[index].text, wpm));
    return () => clearTimeout(timer);
  }, [playing, held, index, wpm, words, finished]);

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
  const heading = words[index] ? cards[words[index].card].title || cards[words[index].card].kicker || lesson.title : '';
  const started = index > 0 || playing;

  return (
    <div className="relative h-full overflow-y-auto">
      <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col px-6 pb-8 pt-16 md:px-0">
        {!finished ? (
          <div className="flex flex-1 flex-col">
            <p className="truncate text-sm text-[var(--color-accent)]">{started ? heading : `${lesson.title} · ${words.length} words`}</p>
            <div className="flex flex-1 flex-col justify-center py-10">
              <RsvpWord word={word} idle={started ? undefined : 'Ready'} />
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
              <input type="range" min={READER_LIMITS.wpm.min} max={READER_LIMITS.wpm.max} step={READER_LIMITS.wpm.step} value={wpm} onChange={(e) => setReader({ wpm: Number(e.target.value) })} className="mt-1 h-11 w-full accent-[var(--color-accent)]" />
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
