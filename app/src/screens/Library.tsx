import { useMemo, useState, useSyncExternalStore, type ComponentType } from 'react';
import { Link } from 'react-router-dom';
import { Share2 } from 'lucide-react';
import { openShare } from '@/share/open';
import { isReadable, modulePath, moduleById } from '@/lib/catalog';
import { usePrefs } from '@/state/prefs';
import { useProgress } from '@/state/progress';
import loaderFacts from '@/data/loader-facts.generated.json';
import { FilterChips, ViewTabs } from './library/Controls';
import { FILTERS, collectionsFor, libraryCounts, tabId, type Filter, type LibraryView } from './library/model';
import { ReadingNow } from './library/ReadingNow';
import { GridView, ListView, ShelvesView, SpinesView, StackView, type ViewProps } from './library/views';

const VIEWS: Record<LibraryView, ComponentType<ViewProps>> = { list: ListView, grid: GridView, shelves: ShelvesView, stack: StackView, spines: SpinesView };

type Quote = { text: string; by: string; moduleId: string };
const quotes = (loaderFacts as { kind: string; text: string; by?: string; moduleId: string }[]).filter(
  (f): f is Quote & { kind: string } => f.kind === 'quote' && !!f.by,
);

/** One quote per calendar day, the same for every reader, from the lessons' own quotes. */
function QuoteOfTheDay() {
  // Local calendar day number, read once when the Library opens.
  const [day] = useState(() => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60_000) / 86_400_000));
  const quote = quotes[day % quotes.length];
  if (!quote) return null;
  const from = moduleById.get(quote.moduleId);
  return (
    <figure data-testid="quote-of-the-day" className="border-y border-rule py-4 md:border-y-0 md:border-l md:py-1 md:pl-8">
      <figcaption className="font-sans text-[12.5px] text-ink-2">Quote of the day</figcaption>
      <blockquote className="mt-1.5 text-[19px] italic leading-snug text-ink md:text-[21px]">“{quote.text}”</blockquote>
      <div className="mt-1 flex items-center justify-between gap-2">
        <p className="m-0 text-[15px] text-ink-2">
          {quote.by}
          {from && isReadable(from.id) && (
            <>
              {', from '}
              <Link to={modulePath(from.id)} className="text-accent underline-offset-4 hover:underline">
                {from.title}
              </Link>
            </>
          )}
        </p>
        <button
          type="button"
          data-testid="quote-share"
          aria-label="Share the quote of the day"
          title="Share"
          onClick={() => openShare({ kind: 'quote', text: quote.text, author: quote.by, source: from?.title, moduleId: from?.id })}
          className="icon-btn -mr-2 shrink-0"
        >
          <Share2 size={17} aria-hidden />
        </button>
      </div>
    </figure>
  );
}

const wideQuery = () => window.matchMedia('(min-width: 768px)');
const subscribeWide = (onChange: () => void) => {
  const q = wideQuery();
  q.addEventListener('change', onChange);
  return () => q.removeEventListener('change', onChange);
};
const useWide = (): boolean => useSyncExternalStore(subscribeWide, () => wideQuery().matches, () => false);

const PANEL_ID = 'library-books';

export function Library() {
  const completedList = useProgress((s) => s.completed);
  const completed = useMemo(() => new Set(completedList), [completedList]);
  const choice = usePrefs((s) => s.libraryView);
  const setLibraryView = usePrefs((s) => s.setLibraryView);
  const wide = useWide();
  const view: LibraryView = choice === 'auto' ? (wide ? 'spines' : 'list') : choice;
  const [filter, setFilter] = useState<Filter>('all');
  const collections = useMemo(() => collectionsFor(completed, filter), [completed, filter]);
  const View = VIEWS[view];

  return (
    <div className="mx-auto w-full max-w-6xl px-5 pb-24 pt-7 md:px-8 md:pt-12">
      <header>
        <h1 className="text-[2rem] font-normal leading-[1.08] tracking-[-0.01em] text-head md:text-[2.75rem]">The library</h1>
        <p className="mt-2 text-[16px] text-ink-2">
          {libraryCounts.modules} modules on {libraryCounts.collections} shelves. {libraryCounts.lessons.toLocaleString()} lessons, read your way.
        </p>
      </header>

      <div className="mt-7 grid gap-7 md:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] md:items-start md:gap-12">
        <ReadingNow completed={completed} />
        <QuoteOfTheDay />
      </div>

      <div className="mt-9 flex flex-col gap-3 border-b border-rule pb-3 md:flex-row md:items-end md:justify-between">
        <ViewTabs view={view} panelId={PANEL_ID} onChange={setLibraryView} />
        <FilterChips filter={filter} onChange={setFilter} />
      </div>

      <div role="tabpanel" id={PANEL_ID} aria-labelledby={tabId(view)} data-view={view}>
        {collections.length > 0 ? (
          <View collections={collections} />
        ) : (
          <div data-testid="library-empty" className="py-10">
            <p className="max-w-md text-[17px] text-ink">{FILTERS[filter].empty}</p>
            <button type="button" className="btn btn-ghost mt-4" onClick={() => setFilter('all')}>
              Show all books
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
