import { Link } from 'react-router-dom';
import { lessonPath } from '@/lib/catalog';
import { moduleTitle } from '@/lib/insights/lessons';
import type { Balance, PickKind } from '@/lib/insights/path';
import { Heading, type TabProps } from './parts';

const SCALE: Balance[] = ['too easy', 'just right', 'too hard'];
const SCALE_LABEL: Record<Balance, string> = { 'too easy': 'Too easy', 'just right': 'Just right', 'too hard': 'Too hard' };
const KIND_LABEL: Record<PickKind, string> = { comfort: 'Comfort', 'just right': 'Just right', stretch: 'Stretch' };

function BalanceScale({ x }: TabProps) {
  const b = x.path.balance;
  return (
    <div data-testid="you-balance">
      <p className="sr-only">Reading feels {b.settled ? b.state : 'not judged yet'}.</p>
      <div aria-hidden className="grid grid-cols-3 border border-rule text-center font-sans text-[13px]">
        {SCALE.map((s) => (
          <span key={s} className={`py-2.5 [&+&]:border-l [&+&]:border-rule ${b.settled && s === b.state ? 'bg-surface-2 font-semibold text-ink' : 'text-ink-2'}`}>
            {SCALE_LABEL[s]}
          </span>
        ))}
      </div>
      {b.settled && (
        <div aria-hidden className="relative mt-1 h-3">
          <i className="absolute top-0 h-3 w-px bg-accent" style={{ left: `${Math.round(b.score * 100)}%` }} />
        </div>
      )}
      <div className="mt-3 space-y-1.5 text-[16px] leading-relaxed text-ink-2">
        {b.evidence.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </div>
  );
}

export function PathTab({ x }: TabProps) {
  const { picks, trail, nextModules, balance } = x.path;
  return (
    <>
      <Heading>How hard it feels</Heading>
      <BalanceScale x={x} />

      <Heading note={balance.settled ? 'pitched to how you read' : 'a few places to begin'}>Pick the next one</Heading>
      {picks.length ? (
        <div className="grid gap-3 md:grid-cols-3">
          {picks.map((p) => (
            <article key={p.lessonId} data-testid="you-pick" data-kind={p.kind} className="flex flex-col border border-rule p-4">
              <p className="text-[15px] italic text-accent">{KIND_LABEL[p.kind]}</p>
              <h3 className="mt-1 text-[17px] font-medium leading-snug text-head">{p.title}</h3>
              <p className="mt-1.5 flex-1 text-[15px] leading-normal text-ink-2">{p.reason}</p>
              <Link
                to={lessonPath(p.moduleId, p.lessonId)}
                data-testid="you-pick-start"
                aria-label={`Start ${p.title}`}
                className="btn btn-ghost mt-4 self-start"
              >
                Start
              </Link>
            </article>
          ))}
        </div>
      ) : (
        <p className="italic text-ink-2">You have read everything on offer. New modules land on the library shelves.</p>
      )}

      {trail.length > 1 && (
        <>
          <Heading note={moduleTitle(trail[0].moduleId)}>Next on your path</Heading>
          <ol className="m-0 list-none p-0" data-testid="you-trail">
            {trail.map((s, i) => (
              <li key={s.lessonId} className="relative grid grid-cols-[22px_minmax(0,1fr)_auto] items-baseline gap-2.5 py-2 text-[16px]">
                <span aria-hidden className={`absolute left-[5px] w-px bg-rule ${i === 0 ? 'top-1/2' : 'top-0'} ${i === trail.length - 1 ? 'bottom-1/2' : 'bottom-0'}`} />
                <span aria-hidden className={`relative z-[1] h-[11px] w-[11px] translate-y-0.5 rotate-45 border border-accent ${s.state === 'ahead' ? 'bg-bg' : 'bg-accent'}`} />
                <span className={s.state === 'done' ? 'text-ink-2' : s.state === 'now' ? 'font-medium text-ink' : 'text-ink'}>
                  {s.state === 'now' ? <Link to={lessonPath(s.moduleId, s.lessonId)} className="underline decoration-accent underline-offset-4">{s.title}</Link> : s.title}
                  {s.state === 'done' && <span className="sr-only"> (read)</span>}
                </span>
                <em className="whitespace-nowrap text-[14px] italic tabular-nums text-ink-2">{s.state === 'done' ? 'read' : `${s.minutes} min`}</em>
              </li>
            ))}
          </ol>
        </>
      )}

      {nextModules.length > 0 && (
        <p className="mt-6 text-[16px] leading-relaxed text-ink-2">
          Same shelf, not started yet:{' '}
          {nextModules.map((id, i) => (
            <span key={id}>
              {i > 0 && (i === nextModules.length - 1 ? ' and ' : ', ')}
              <Link to={`/m/${id}`} className="text-ink underline decoration-rule underline-offset-4 hover:decoration-accent">{moduleTitle(id)}</Link>
            </span>
          ))}
          .
        </p>
      )}
    </>
  );
}
