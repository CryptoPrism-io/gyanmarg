import { useEffect, useMemo, useState } from 'react';
import { parseBlocks, renderBlock } from '@/lib/lessonCards';
import { EndCard } from './EndCard';
import { Markdown, parseInline } from './Markdown';
import { useReportCard } from './session';
import { Slide } from './slides';
import type { Card, ReaderLayoutProps } from './types';
import { useReaderKeys } from './useReaderKeys';

/** One step of Focus: a single block of a text card, or a whole card of any other kind. */
interface Thought {
  card: Card;
  /** Markdown of one block; absent when the whole card is shown. */
  block?: string;
  /** The first thought of a card carries its heading. */
  first: boolean;
}

function toThoughts(cards: Card[]): Thought[] {
  return cards.flatMap((card): Thought[] => {
    if (card.type !== 'content') return [{ card, first: true }];
    return parseBlocks(card.content)
      .filter((b) => b.kind !== 'rule')
      .map((b, k) => ({ card, block: renderBlock(b), first: k === 0 }));
  });
}

/** Focus: one thought at a time in large type. Tap or press space for the next, tap the left edge to go back. */
export default function Focus({ lesson, cards, onComplete, next, start }: ReaderLayoutProps) {
  const thoughts = useMemo(() => toThoughts(cards), [cards]);
  const [index, setIndex] = useState(() => Math.max(0, thoughts.findIndex((t) => t.card === cards[start])));
  const last = thoughts.length;
  const atEnd = index === last;
  useReportCard(thoughts[index] ? cards.indexOf(thoughts[index].card) : cards.length);
  const go = (step: number) => setIndex((i) => Math.max(0, Math.min(last, i + step)));

  useEffect(() => {
    if (atEnd) onComplete();
  }, [atEnd, onComplete]);

  useReaderKeys({ ' ': () => go(1), Enter: () => go(1), ArrowRight: () => go(1), ArrowDown: () => go(1), ArrowLeft: () => go(-1), ArrowUp: () => go(-1), Backspace: () => go(-1) });

  const onTap = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, a, input, select, textarea, table')) return;
    if (window.getSelection()?.toString()) return;
    const box = e.currentTarget.getBoundingClientRect();
    go(e.clientX - box.left < box.width / 4 ? -1 : 1);
  };

  const thought = thoughts[index];
  const heading = thought?.first ? thought.card.title || thought.card.kicker : '';

  return (
    <div className="relative mx-auto flex h-full w-full max-w-3xl flex-col">
      <div className="min-h-0 flex-1 cursor-pointer overflow-y-auto" onClick={onTap} data-testid="focus">
        {!thought ? (
          <div className="flex min-h-full flex-col justify-center px-6 py-10 md:px-0">
            <EndCard lessonId={lesson.id} xpReward={lesson.xpReward} next={next} active={atEnd} />
          </div>
        ) : thought.block ? (
          <div key={index} className="flex min-h-full flex-col justify-center px-6 py-16 motion-safe:animate-fade-in md:px-4">
            {heading && <p className="mb-5 text-sm text-[var(--color-accent)]">{parseInline(heading)}</p>}
            <div className="reader-prose font-serif text-[calc(1.5rem*var(--reader-scale))] leading-[1.45] text-text-primary md:text-[calc(1.875rem*var(--reader-scale))]">
              <Markdown content={thought.block} />
            </div>
          </div>
        ) : (
          <div key={index} className="flex min-h-full flex-col pt-3">
            <Slide card={thought.card} meta={`${lesson.duration} min read`} />
          </div>
        )}
      </div>
      <p className="pb-3 pt-1 text-center text-xs tabular-nums text-[var(--color-text-muted)]" aria-live="polite">
        {atEnd ? 'Finished' : `${index + 1} of ${last}`}
        <span className="hidden md:inline"> · space for the next, left arrow to go back</span>
      </p>
    </div>
  );
}
