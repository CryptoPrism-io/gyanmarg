import { Bookmark } from 'lucide-react';
import { useTheme } from '@/app/theme';
import { DrawsOn } from '@/components/BookTitles';
import { levelPlate } from '@/lib/levelPlates';
import { useProgress } from '@/state/progress';
import { Markdown, parseInline } from './Markdown';
import { QuizCard } from './QuizCard';
import { VizCardRenderer } from './Viz';
import type { Card } from './types';

/**
 * How a layout sets its opening card. Reels anchor the text low under the thumb, a book page centres the title
 * over justified text, stories lead with the level's plate and one big line, the rest read top-down.
 */
export type CoverLook = 'reel' | 'page' | 'story' | 'plain';

const body = 'text-[calc(1.0625rem*var(--reader-scale))] leading-[1.62] text-ink';

function SaveButton({ card }: { card: Card }) {
  const saved = useProgress((s) => s.starredCards.some((c) => c.cardId === card.id));
  const toggleStar = useProgress((s) => s.toggleStar);
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? 'Remove this card from saved' : 'Save this card'}
      onClick={() =>
        toggleStar({
          cardId: card.id,
          lessonId: card.lessonId,
          moduleId: card.moduleId,
          cardType: card.type,
          title: card.title || card.kicker || '',
          content: card.quote?.text ?? card.content,
        })
      }
      className={`icon-btn shrink-0 ${saved ? 'text-accent' : ''}`}
    >
      <Bookmark size={19} strokeWidth={1.6} fill={saved ? 'currentColor' : 'none'} aria-hidden />
    </button>
  );
}

function Heading({ card }: { card: Card }) {
  if (!card.title && !card.kicker) return null;
  return (
    <header className="mb-4">
      {card.kicker && <p className="mb-1 italic text-accent">{card.kicker}</p>}
      {card.title && <h2 className="text-[1.6rem] font-medium leading-[1.15] tracking-[-0.01em] text-ink md:text-[1.75rem]">{parseInline(card.title)}</h2>}
    </header>
  );
}

function LevelPlate({ card, className }: { card: Card; className: string }) {
  const theme = useTheme();
  if (!card.levelId) return null;
  return (
    <span className={`plate plate-hero ${className}`} style={{ aspectRatio: '3 / 2' }}>
      <img src={levelPlate(card.levelId, card.moduleId, theme)} alt="" width={480} height={320} decoding="async" />
    </span>
  );
}

function Cover({ card, meta, look }: { card: Card; meta: string; look: CoverLook }) {
  if (look === 'story') {
    return (
      <div className="flex flex-1 flex-col gap-6 pt-2">
        <LevelPlate card={card} className="w-full" />
        <div className="flex flex-1 flex-col justify-center pb-6">
          <h1 className="text-[1.75rem] font-medium leading-[1.18] tracking-[-0.01em] text-ink md:text-[2.25rem]">{card.title}</h1>
          <DrawsOn moduleId={card.moduleId} lessonId={card.lessonId} className="mt-2 text-[15px]" />
          <p className={`mt-4 ${body}`}>{card.content}</p>
        </div>
      </div>
    );
  }
  if (look === 'page') {
    return (
      <div className="pt-2">
        <h1 className="mb-4 mt-2 text-center text-[1.4rem] font-medium leading-[1.2] text-ink md:text-[1.6rem]">{card.title}</h1>
        <DrawsOn moduleId={card.moduleId} lessonId={card.lessonId} className="-mt-2 mb-4 text-center text-[15px]" />
        <p className={`drop-cap hyphens-auto text-justify ${body}`}>{card.content}</p>
      </div>
    );
  }
  if (look === 'reel') {
    return (
      <div className="flex flex-1 flex-col justify-end pb-4 lg:justify-center">
        <p className="mb-3 italic text-ink-2">{meta}</p>
        <h1 className="mb-4 text-[1.9rem] font-medium leading-[1.08] tracking-[-0.015em] text-ink md:text-[2.4rem]">{card.title}</h1>
        <DrawsOn moduleId={card.moduleId} lessonId={card.lessonId} className="-mt-2 mb-4 text-[15px]" />
        <p className={`drop-cap ${body}`}>{card.content}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col pb-6">
      <LevelPlate card={card} className="mb-6 w-full max-w-md" />
      <p className="mb-2 italic text-ink-2">{meta}</p>
      <h1 className="text-[2rem] font-medium leading-[1.1] tracking-[-0.015em] text-ink md:text-[2.6rem]">{card.title}</h1>
      <DrawsOn moduleId={card.moduleId} lessonId={card.lessonId} className="mt-3 text-[15px]" />
      <p className={`drop-cap mt-5 ${body}`}>{card.content}</p>
    </div>
  );
}

const standalone = (flow: boolean) => (flow ? 'py-6' : 'flex min-h-full flex-col justify-center py-10');

function Quote({ card, flow }: { card: Card; flow: boolean }) {
  const quote = card.quote!;
  return (
    <figure className={standalone(flow)}>
      <Heading card={card} />
      <blockquote className="border-t border-rule pt-5 text-[calc(1.4rem*var(--reader-scale))] italic leading-[1.4] text-ink md:text-[calc(1.6rem*var(--reader-scale))]">
        {parseInline(quote.text)}
      </blockquote>
      {quote.cite && <figcaption className="mt-4 text-ink-2">{parseInline(quote.cite)}</figcaption>}
    </figure>
  );
}

function Table({ card }: { card: Card }) {
  const table = card.table!;
  return (
    <div className="py-2">
      <Heading card={card} />
      <div className="-mx-6 overflow-x-auto px-6 md:mx-0 md:px-0">
        <table className="w-full min-w-[320px] border-collapse text-left text-[calc(0.95rem*var(--reader-scale))]">
          <thead>
            <tr>
              {table.headers.map((h, i) => (
                <th key={i} scope="col" className="border-b border-accent py-2.5 pr-4 align-bottom font-medium text-ink">
                  {parseInline(h)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, r) => (
              <tr key={r}>
                {row.map((cell, c) => (
                  <td key={c} className={`border-b border-rule py-2.5 pr-4 align-top leading-snug ${c === 0 ? 'font-medium text-ink' : 'text-ink-2'}`}>
                    {parseInline(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Statement({ card, label, flow }: { card: Card; label: string; flow: boolean }) {
  return (
    <div className={standalone(flow)}>
      <p className="mb-3 italic text-ink-2">{label}</p>
      <p className="text-[calc(1.4rem*var(--reader-scale))] italic leading-[1.38] text-ink md:text-[calc(1.6rem*var(--reader-scale))]">{card.content}</p>
    </div>
  );
}

/**
 * One card of a lesson. `meta` is the line above the title on the opening card; `look` is how that card is set.
 * `flow` drops the full-screen centring, for layouts that run cards one after another down a page.
 */
export function Slide({ card, meta, flow = false, look = 'plain', onAnswer }: { card: Card; meta: string; flow?: boolean; look?: CoverLook; onAnswer?: () => void }) {
  const content = (() => {
    switch (card.type) {
      case 'overview': return <Cover card={card} meta={meta} look={look} />;
      case 'quote': return <Quote card={card} flow={flow} />;
      case 'table': return <Table card={card} />;
      case 'takeaway': return <Statement card={card} label="Key takeaway" flow={flow} />;
      case 'action': return <Statement card={card} label="Try this" flow={flow} />;
      case 'quiz': return card.quiz ? <QuizCard quiz={card.quiz} onAnswer={onAnswer} /> : null;
      case 'visualization': return <div className="h-full min-h-[60vh]">{card.vizId && <VizCardRenderer vizId={card.vizId} />}</div>;
      case 'content':
        return (
          <div className="py-2">
            <Heading card={card} />
            <div className={`reader-prose ${body}`}>
              <Markdown content={card.content} />
            </div>
          </div>
        );
    }
  })();

  const overlaySave = flow || (card.type === 'overview' && look !== 'page');
  return (
    <div className={`relative flex flex-col px-6 md:px-0 ${flow ? 'py-2 [&_header]:pr-7 md:[&_header]:pr-0' : 'flex-1 pb-8 pt-2'}`}>
      {card.type !== 'quiz' && (
        <div className={`flex justify-end ${overlaySave ? 'absolute right-2 top-1 z-10 md:-right-14' : '-mr-3 md:-mr-12'}`}>
          <SaveButton card={card} />
        </div>
      )}
      <div className={`flex flex-col ${flow ? '' : 'flex-1'} ${card.type === 'overview' || flow ? '' : 'justify-center pb-[8vh]'}`}>{content}</div>
    </div>
  );
}
