import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Share2 } from 'lucide-react';
import { openShare } from '@/share/open';
import { useTheme } from '@/app/theme';
import { lessonPath } from '@/lib/catalog';
import { moduleTitle } from '@/lib/insights/lessons';
import { coverPlate } from '@/lib/plates';
import { Empty, Heading, type TabProps } from './parts';

/** Five finished lessons, one at a time: recall what it taught, show the note, and mark it reviewed. */
function ReviewFive({ x }: TabProps) {
  const [at, setAt] = useState(0);
  const [shown, setShown] = useState(false);
  const n = x.review.length;
  const go = (reviewed: boolean) => {
    if (reviewed) x.markReviewed(x.review[at].lessonId);
    setShown(false);
    setAt(at + 1);
  };

  if (at >= n) {
    return (
      <div data-testid="you-review" className="border border-rule bg-surface p-5">
        <p className="text-[20px] font-medium text-ink">{n === 1 ? 'Reviewed.' : `All ${n} reviewed.`}</p>
        <p className="mt-1 italic text-ink-2">They come back after a day or more, the ones you have not seen longest first.</p>
      </div>
    );
  }
  const card = x.review[at];
  return (
    <div data-testid="you-review" className="border border-rule bg-surface p-5" aria-live="polite">
      <div className="flex justify-between gap-3 font-sans text-[12.5px] text-ink-2">
        <span className="truncate">{card.moduleTitle}</span>
        <span className="shrink-0 tabular-nums">{at + 1} of {n}</span>
      </div>
      <h3 className="mt-3 text-[20px] font-medium leading-snug text-head">{card.title}</h3>
      <p className="mt-1 italic text-ink-2">What did this lesson teach?</p>
      {shown && (
        <p data-testid="you-review-note" className="mt-3 border-t border-rule pt-3 text-[17px] leading-relaxed text-ink">
          {card.takeaway ?? (x.reviewLoading ? 'Loading the note…' : 'This lesson has no note. Open it to read again.')}
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {shown ? (
          <button type="button" data-testid="you-review-next" className="btn" onClick={() => go(true)}>
            Reviewed, next
          </button>
        ) : (
          <>
            <button type="button" data-testid="you-review-show" className="btn" onClick={() => setShown(true)}>
              Show the note
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => go(false)}>
              Skip
            </button>
          </>
        )}
        <Link to={lessonPath(card.moduleId, card.lessonId)} className="ml-auto inline-flex min-h-11 items-center font-sans text-[14px] text-ink-2 underline decoration-rule underline-offset-4 hover:text-ink hover:decoration-accent">
          Open lesson
        </Link>
      </div>
    </div>
  );
}

function ShareButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" data-testid="you-saved-share" aria-label={label} title="Share" onClick={onClick} className="icon-btn -mr-2 shrink-0">
      <Share2 size={17} aria-hidden />
    </button>
  );
}

function Saved({ x }: TabProps) {
  const { quotes, cards } = x.saved;
  const others = cards.map((g) => ({ ...g, items: g.items.filter((c) => c.cardType !== 'quote') })).filter((g) => g.items.length);
  if (!quotes.length && !others.length) {
    return <p className="italic text-ink-2">Tap “Save this card” on any card while you read, and it waits for you here.</p>;
  }
  return (
    <div data-testid="you-saved">
      {quotes.map((q) => (
        <div key={q.cardId} className="flex items-start gap-2 border-b border-rule py-3">
          <blockquote className="m-0 min-w-0 flex-1 text-[17px] italic leading-relaxed text-ink">
            {q.content}
            <cite className="mt-1 block text-[15px] not-italic text-ink-2">{q.title || moduleTitle(q.moduleId)}</cite>
          </blockquote>
          <ShareButton label="Share this quote" onClick={() => openShare({ kind: 'quote', text: q.content, author: q.title || undefined, source: moduleTitle(q.moduleId), moduleId: q.moduleId, lessonId: q.lessonId })} />
        </div>
      ))}
      {others.map((g) => (
        <div key={g.moduleId} className="mt-5">
          <h3 className="text-[16px] font-medium text-head">{g.title}</h3>
          <ul className="m-0 list-none p-0">
            {g.items.map((c) => (
              <li key={c.cardId} className="flex items-start gap-2 border-b border-rule py-3">
                <Link to={lessonPath(c.moduleId, c.lessonId)} className="row-link block min-w-0 flex-1">
                  <span className="row-title block text-[16px] text-ink">{c.title}</span>
                  <span className="mt-0.5 line-clamp-2 block text-[15px] text-ink-2">{c.content}</span>
                </Link>
                <ShareButton label={`Share “${c.title}”`} onClick={() => openShare({ kind: 'quote', text: c.content, author: c.title || undefined, source: g.title, moduleId: c.moduleId, lessonId: c.lessonId })} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Notes({ x }: TabProps) {
  const theme = useTheme();
  return (
    <div>
      {x.notes.map((g, i) => (
        <details key={g.moduleId} open={i === 0} data-testid="you-notes" className="group border-b border-rule">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 py-2 [&::-webkit-details-marker]:hidden">
            <span className="plate w-[26px] shrink-0">
              <img src={coverPlate(g.moduleId, theme)} alt="" width={26} height={32} loading="lazy" decoding="async" />
            </span>
            <span className="flex-1 text-[17px] font-medium text-ink">{g.title}</span>
            <span className="italic tabular-nums text-ink-2">{g.notes.length === 1 ? '1 note' : `${g.notes.length} notes`}</span>
            <span aria-hidden className="font-sans text-ink-2 transition-transform group-open:rotate-90">›</span>
          </summary>
          {g.status === 'error' ? (
            <p className="pb-4">
              <button type="button" className="btn btn-ghost" onClick={x.retryNotes}>Notes did not load. Try again</button>
            </p>
          ) : (
            <dl className="m-0 pb-4">
              {g.notes.map((n) => (
                <div key={n.lessonId} className="border-t border-rule py-3 first:border-t-0">
                  <dt className="text-[15px] italic text-ink-2">{n.title}</dt>
                  <dd className="m-0 mt-1 text-[16.5px] leading-relaxed text-ink">{n.takeaway ?? (g.status === 'loading' ? 'Loading…' : '')}</dd>
                </div>
              ))}
            </dl>
          )}
        </details>
      ))}
    </div>
  );
}

export function RememberTab({ x }: TabProps) {
  const finished = x.notes.length > 0;
  return (
    <>
      <Heading note="one at a time">Review 5</Heading>
      {x.review.length ? (
        <ReviewFive x={x} />
      ) : (
        <Empty title="No notes yet." start={x.path.picks[0]}>
          Finish your first lesson and your notes start here. Each lesson leaves one key takeaway to come back to.
        </Empty>
      )}

      <Heading>Saved cards and quotes</Heading>
      <Saved x={x} />

      {finished && (
        <>
          <Heading note="each lesson’s key takeaway">Notes from finished lessons</Heading>
          <Notes x={x} />
        </>
      )}
    </>
  );
}
