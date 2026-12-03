import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { lessonPath } from '@/lib/catalog';
import type { Insights } from '@/lib/insights/useInsights';

export interface TabProps {
  x: Insights;
}

export function Heading({ children, note }: { children: ReactNode; note?: string }) {
  return (
    <h2 className="mb-3 mt-12 text-[19px] font-medium text-head first:mt-0">
      {children}
      {note && <span className="ml-2 text-[15px] font-normal italic text-ink-2">{note}</span>}
    </h2>
  );
}

/** A label, a dotted leader and a figure, like a line in an account book. */
export function Ledger({ rows, testId }: { rows: [string, string][]; testId?: string }) {
  return (
    <dl data-testid={testId} className="m-0">
      {rows.map(([label, value]) => (
        <div key={label} className="flex items-baseline gap-2 py-1.5 text-[17px]">
          <dt className="italic text-ink-2">{label}</dt>
          <span aria-hidden className="min-w-4 flex-1 -translate-y-1 border-b border-dotted border-ink-3" />
          <dd className="m-0 font-medium tabular-nums text-accent">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Bars({ rows, unit }: { rows: { label: string; value: number }[]; unit: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="m-0 grid list-none gap-2.5 p-0">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[7.5rem_minmax(0,1fr)_2.5rem] items-center gap-3 text-[15px]">
          <span className="text-ink-2">{r.label}</span>
          <span aria-hidden className="h-[5px] bg-surface-2">
            <span className="block h-full bg-accent" style={{ width: `${Math.round((r.value / max) * 100)}%` }} />
          </span>
          <span className="text-right font-medium tabular-nums text-accent">
            {r.value}
            <span className="sr-only"> {unit}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** What a reader with nothing here yet should do next, with a way to do it. */
export function Empty({ title, children, start }: { title: string; children: ReactNode; start?: { moduleId: string; lessonId: string; title: string } }) {
  return (
    <div data-testid="you-empty" className="border-y border-rule py-10">
      <p className="text-[22px] leading-snug text-ink">{title}</p>
      <p className="mt-2 max-w-prose text-[16px] italic leading-relaxed text-ink-2">{children}</p>
      {start ? (
        <Link to={lessonPath(start.moduleId, start.lessonId)} data-testid="you-empty-start" aria-label={`Start reading: ${start.title}`} className="btn mt-6">
          Start reading
        </Link>
      ) : (
        <Link to="/" className="btn mt-6">Open the library</Link>
      )}
    </div>
  );
}
