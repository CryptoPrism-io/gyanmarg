import { useRef, type KeyboardEvent } from 'react';
import { FILTERS, FILTER_ORDER, VIEW_LABELS, VIEW_ORDER, tabId, type Filter, type LibraryView } from './model';

const STEP: Record<string, (i: number, n: number) => number> = {
  ArrowRight: (i, n) => (i + 1) % n,
  ArrowLeft: (i, n) => (i - 1 + n) % n,
  Home: () => 0,
  End: (_i, n) => n - 1,
};

/** The view switch: a tab row, arrow keys move between views and choose them. */
export function ViewTabs({ view, panelId, onChange }: { view: LibraryView; panelId: string; onChange: (v: LibraryView) => void }) {
  const tabs = useRef(new Map<LibraryView, HTMLButtonElement>());
  const onKeyDown = (e: KeyboardEvent) => {
    const step = STEP[e.key];
    if (!step) return;
    e.preventDefault();
    const from = VIEW_ORDER.find((v) => tabs.current.get(v) === e.target) ?? view;
    const next = VIEW_ORDER[step(VIEW_ORDER.indexOf(from), VIEW_ORDER.length)];
    onChange(next);
    tabs.current.get(next)?.focus();
  };
  return (
    <div role="tablist" aria-label="Library view" onKeyDown={onKeyDown} className="-mx-2 flex overflow-x-auto">
      {VIEW_ORDER.map((v) => (
        <button
          key={v}
          ref={(el) => void (el ? tabs.current.set(v, el) : tabs.current.delete(v))}
          type="button"
          role="tab"
          id={tabId(v)}
          aria-selected={v === view}
          aria-controls={panelId}
          tabIndex={v === view ? 0 : -1}
          onClick={() => onChange(v)}
          className={`min-h-11 shrink-0 border-b-2 px-2.5 font-sans text-[15px] transition-colors sm:px-3.5 ${
            v === view ? 'border-accent text-ink' : 'border-transparent text-ink-2 hover:text-ink'
          }`}
        >
          {VIEW_LABELS[v]}
        </button>
      ))}
    </div>
  );
}

export function FilterChips({ filter, onChange }: { filter: Filter; onChange: (f: Filter) => void }) {
  return (
    <div role="group" aria-label="Show books" className="flex flex-wrap gap-2">
      {FILTER_ORDER.map((f) => (
        <button
          key={f}
          type="button"
          aria-pressed={f === filter}
          onClick={() => onChange(f)}
          data-filter={f}
          className={`min-h-11 rounded-full border px-4 font-sans text-[14px] transition-colors ${
            f === filter ? 'border-ink bg-surface-2 text-ink' : 'border-rule text-ink-2 hover:border-accent hover:text-ink'
          }`}
        >
          {FILTERS[f].label}
        </button>
      ))}
    </div>
  );
}
