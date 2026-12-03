import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useVoice } from './voices';
import { Pause, Play } from 'lucide-react';
import { usePrefs } from '@/state/prefs';
import { EndCard } from './EndCard';
import { proseOf } from './plainText';
import { useHeld, useReportCard } from './session';
import { Slide } from './slides';
import type { Card, ReaderLayoutProps } from './types';
import { useSeen } from './useSeen';

const RATES = [0.75, 1, 1.25, 1.5] as const;

/** Set when a lesson finishes while playing, so the next lesson starts speaking as it opens. */
let keepListening = false;

interface Section {
  card: Card;
  /** Sentence index of the spoken heading, if the card has one. */
  title?: number;
  paragraphs: number[][];
}

/** `owner[k]` is the card sentence `k` belongs to. */
function layout(cards: Card[]): { sections: Section[]; sentences: string[]; owner: number[] } {
  const sentences: string[] = [];
  const owner: number[] = [];
  const sections = cards.map((card, c): Section => {
    const add = (s: string) => {
      owner.push(c);
      return sentences.push(s) - 1;
    };
    const prose = proseOf(card);
    return { card, title: prose.title ? add(prose.title) : undefined, paragraphs: prose.paragraphs.map((p) => p.map(add)) };
  });
  return { sections, sentences, owner };
}

const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Listen: the lesson read aloud sentence by sentence, the current sentence highlighted and kept in view. */
export default function Listen({ moduleId, lesson, cards, onComplete, next, start }: ReaderLayoutProps) {
  const { sections, sentences, owner } = useMemo(() => layout(cards), [cards]);
  const [current, setCurrent] = useState(() => Math.max(0, owner.findIndex((c) => c >= start)));
  const held = useHeld();
  useReportCard(current < sentences.length ? owner[current] : cards.length);
  const [playing, setPlaying] = useState(() => keepListening && speechSupported);
  const [rate, setRate] = useState<number>(1);
  const { voices, voice, choose } = useVoice();
  const [problem, setProblem] = useState<string | null>(speechSupported ? null : 'This browser cannot read aloud. The text is all here to read.');
  const [done, setDone] = useState(false);
  const autoNext = usePrefs((s) => s.reader.autoNext);
  const scroller = useRef<HTMLDivElement>(null);
  const end = useRef<HTMLDivElement>(null);

  const finish = useCallback(() => {
    setDone(true);
    onComplete();
  }, [onComplete]);

  useSeen(scroller, end, '0px', finish);

  useEffect(() => {
    if (!speechSupported) return;
    const check = () => {
      if (speechSynthesis.getVoices().length === 0) setProblem('No voice is installed for reading aloud on this device.');
      else setProblem(null);
    };
    const timer = setTimeout(check, 1500);
    speechSynthesis.addEventListener('voiceschanged', check);
    return () => {
      clearTimeout(timer);
      speechSynthesis.removeEventListener('voiceschanged', check);
      speechSynthesis.cancel();
    };
  }, []);

  useEffect(() => {
    if (!playing || held || current >= sentences.length) return;
    let live = true;
    const utterance = new SpeechSynthesisUtterance(sentences[current]);
    utterance.rate = rate;
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else utterance.lang = document.documentElement.lang || 'en';
    utterance.onend = () => {
      if (!live) return;
      if (current + 1 < sentences.length) {
        setCurrent(current + 1);
        return;
      }
      setPlaying(false);
      setCurrent(sentences.length);
      keepListening = autoNext && next.kind !== 'library';
      finish();
      end.current?.scrollIntoView({ block: 'center' });
    };
    utterance.onerror = (e) => {
      if (!live || e.error === 'interrupted' || e.error === 'canceled') return;
      setPlaying(false);
      setProblem('Reading aloud stopped: the voice is not available.');
    };
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
    return () => {
      live = false;
      speechSynthesis.cancel();
    };
  }, [playing, held, current, rate, voice, sentences, finish, autoNext, next.kind]);

  useEffect(() => {
    keepListening = false;
    if (current > 0) scroller.current?.querySelector(`[data-sentence="${current}"]`)?.scrollIntoView({ block: 'center' });
    // Opens at `start` once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!playing) return;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    scroller.current?.querySelector(`[data-sentence="${current}"]`)?.scrollIntoView({ block: 'center', behavior: smooth ? 'smooth' : 'auto' });
  }, [current, playing]);

  const toggle = () => {
    if (!playing && current >= sentences.length) setCurrent(0);
    keepListening = false;
    setPlaying((p) => !p);
  };

  const sentence = (k: number) => (
    <span
      key={k}
      data-sentence={k}
      onClick={() => {
        setCurrent(k);
        if (speechSupported) setPlaying(true);
      }}
      className={`cursor-pointer rounded-sm transition-colors motion-reduce:transition-none ${k === current && (playing || current > 0) ? 'bg-[color-mix(in_srgb,var(--pm-accent)_24%,transparent)] text-ink' : ''}`}
    >
      {sentences[k]}{' '}
    </span>
  );

  return (
    <div className="relative flex h-full flex-col">
      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto" data-testid="listen">
        <div className="mx-auto w-full max-w-2xl px-6 pb-10 pt-16 md:px-0">
          <h1 className="mb-6 text-[2rem] font-medium leading-[1.12] tracking-tight text-ink md:text-[2.5rem]">{lesson.title}</h1>
          {sections.map(({ card, title, paragraphs }) =>
            card.type === 'quiz' || card.type === 'visualization' ? (
              <div key={card.id} className="-mx-6 my-6 md:mx-0">
                <Slide card={card} meta="" flow />
              </div>
            ) : (
              <section key={card.id} className="mb-6">
                {title !== undefined && card.type !== 'overview' && (
                  <h2 className="mb-2 text-[calc(1.25rem*var(--reader-scale))] font-medium text-ink">{sentence(title)}</h2>
                )}
                {paragraphs.map((p, i) => (
                  <p key={i} className="mb-3 text-[calc(1.0625rem*var(--reader-scale))] leading-[1.75] text-ink-2">
                    {card.type === 'overview' && i === 0 && title !== undefined && <span className="sr-only">{sentence(title)}</span>}
                    {p.map((k) => <Fragment key={k}>{sentence(k)}</Fragment>)}
                  </p>
                ))}
              </section>
            ),
          )}
          <div ref={end} className="pt-6">
            <EndCard moduleId={moduleId} lesson={lesson} next={next} active={done} />
          </div>
        </div>
      </div>

      <div className="border-t border-rule bg-bg">
        <div className="mx-auto flex w-full max-w-2xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2 md:px-0">
          <button type="button" onClick={toggle} disabled={!speechSupported} className="btn">
            {playing ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
            {playing ? 'Pause' : current > 0 && current < sentences.length ? 'Resume' : 'Play'}
          </button>
          <div role="group" aria-label="Speed" className="flex">
            {RATES.map((r) => (
              <button key={r} type="button" aria-pressed={rate === r} onClick={() => setRate(r)} className={`min-h-11 min-w-11 rounded-md px-1.5 text-sm tabular-nums ${rate === r ? 'text-accent' : 'text-ink-2 hover:text-ink'}`}>
                {r}×
              </button>
            ))}
          </div>
          {voices.length > 1 && (
            <label className="flex min-h-11 items-center gap-1.5 text-sm text-ink-2">
              <span>Voice</span>
              <select
                value={voice?.name ?? ''}
                onChange={(e) => choose(e.target.value)}
                data-testid="listen-voice"
                className="max-w-[11rem] truncate rounded-md border border-rule bg-bg px-2 py-1.5 text-ink"
              >
                {voices.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name.replace(/\s*\(.*\)$/, '')} ({v.lang.replace(/^en-/, '')})
                  </option>
                ))}
              </select>
            </label>
          )}
          <span className="text-xs text-ink-2" role="status" data-testid="listen-status">
            {problem ?? `${Math.min(current + 1, sentences.length)} of ${sentences.length}`}
          </span>
        </div>
      </div>
    </div>
  );
}
