import { Bookmark } from 'lucide-react';
import { useProgress } from '@/state/progress';
import { Markdown, parseInline } from './Markdown';
import { QuizCard } from './QuizCard';
import { VizCardRenderer } from './Viz';
import type { Card } from './types';

const body = 'text-[calc(1.0625rem*var(--reader-scale))] leading-[1.7] text-[var(--color-text-secondary)]';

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
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-full transition-colors hover:bg-white/[0.06] ${saved ? 'text-[var(--color-accent)]' : 'text-[var(--color-text-muted)]'}`}
    >
      <Bookmark size={19} strokeWidth={1.6} fill={saved ? 'currentColor' : 'none'} aria-hidden />
    </button>
  );
}

function Heading({ card }: { card: Card }) {
  if (!card.title && !card.kicker) return null;
  return (
    <header className="mb-4">
      {card.kicker && <p className="mb-1.5 text-sm text-[var(--color-accent)]">{card.kicker}</p>}
      {card.title && <h2 className="font-serif text-[1.5rem] font-medium leading-[1.2] tracking-tight text-text-primary md:text-[1.75rem]">{parseInline(card.title)}</h2>}
    </header>
  );
}

function Cover({ card, meta }: { card: Card; meta: string }) {
  return (
    <div className="flex min-h-full flex-col">
      {card.image && (
        <div className="relative -mx-6 h-[34vh] min-h-[180px] shrink-0 overflow-hidden md:mx-0 md:mt-6 md:rounded-lg">
          <img src={card.image} alt="" decoding="async" className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-base via-base/30 to-transparent" />
        </div>
      )}
      <div className={`flex flex-1 flex-col ${card.image ? '-mt-10' : 'justify-center'} relative pb-6`}>
        <p className="mb-3 text-sm text-[var(--color-accent)]">{meta}</p>
        <h1 className="font-serif text-[2rem] font-medium leading-[1.12] tracking-tight text-text-primary md:text-[2.75rem]">{card.title}</h1>
        <p className={`mt-5 ${body}`}>{card.content}</p>
      </div>
    </div>
  );
}

const standalone = (flow: boolean) => (flow ? 'py-6' : 'flex min-h-full flex-col justify-center py-10');

function Quote({ card, flow }: { card: Card; flow: boolean }) {
  const quote = card.quote!;
  return (
    <figure className={standalone(flow)}>
      <Heading card={card} />
      <span aria-hidden className="font-serif text-6xl leading-none text-[var(--color-accent)]">&ldquo;</span>
      <blockquote className="-mt-3 font-serif text-[calc(1.5rem*var(--reader-scale))] italic leading-[1.35] text-text-primary md:text-[calc(1.875rem*var(--reader-scale))]">
        {parseInline(quote.text)}
      </blockquote>
      {quote.cite && <figcaption className="mt-5 text-sm text-[var(--color-text-muted)]">{parseInline(quote.cite)}</figcaption>}
    </figure>
  );
}

function Table({ card }: { card: Card }) {
  const table = card.table!;
  return (
    <div className="py-2">
      <Heading card={card} />
      <div className="-mx-6 overflow-x-auto px-6 md:mx-0 md:px-0">
        <table className="w-full min-w-[320px] border-collapse text-left text-[calc(0.9375rem*var(--reader-scale))]">
          <thead>
            <tr>
              {table.headers.map((h, i) => (
                <th key={i} scope="col" className="border-b border-[var(--color-border-accent)] py-2.5 pr-4 align-bottom font-semibold text-[var(--color-accent-bright)]">
                  {parseInline(h)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, r) => (
              <tr key={r}>
                {row.map((cell, c) => (
                  <td key={c} className={`border-b border-white/[0.07] py-3 pr-4 align-top leading-snug ${c === 0 ? 'text-text-primary' : 'text-[var(--color-text-secondary)]'}`}>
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

function Statement({ card, label, rule, flow }: { card: Card; label: string; rule: string; flow: boolean }) {
  return (
    <div className={standalone(flow)}>
      <div className={`mb-6 h-px w-12 ${rule}`} />
      <p className="mb-3 text-sm text-[var(--color-text-muted)]">{label}</p>
      <p className="font-serif text-[calc(1.5rem*var(--reader-scale))] leading-[1.35] text-text-primary md:text-[calc(1.75rem*var(--reader-scale))]">{card.content}</p>
    </div>
  );
}

/**
 * One card of a lesson. `meta` is the line above the title on the opening card.
 * `flow` drops the full-screen centring, for layouts that run cards one after another down a page.
 */
export function Slide({ card, meta, flow = false, onAnswer }: { card: Card; meta: string; flow?: boolean; onAnswer?: () => void }) {
  const content = (() => {
    switch (card.type) {
      case 'overview': return <Cover card={card} meta={meta} />;
      case 'quote': return <Quote card={card} flow={flow} />;
      case 'table': return <Table card={card} />;
      case 'takeaway': return <Statement card={card} label="Remember this" rule="bg-[var(--color-sage)]" flow={flow} />;
      case 'action': return <Statement card={card} label="Your move" rule="bg-[var(--color-accent)]" flow={flow} />;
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

  return (
    <div className={`relative flex flex-col px-6 md:px-0 ${flow ? 'py-2 [&_header]:pr-7 md:[&_header]:pr-0' : 'flex-1 pb-8 pt-2'}`}>
      {card.type !== 'quiz' && (
        <div className={`flex justify-end ${card.type === 'overview' && card.image ? 'absolute right-2 top-2 z-10 md:right-2 md:top-8' : flow ? 'absolute right-0 top-1 z-10 md:-right-14' : '-mr-3 md:-mr-12'}`}>
          <SaveButton card={card} />
        </div>
      )}
      <div className={`flex flex-col ${flow ? '' : 'flex-1'} ${card.type === 'overview' || flow ? '' : 'justify-center pb-[8vh]'}`}>{content}</div>
    </div>
  );
}
