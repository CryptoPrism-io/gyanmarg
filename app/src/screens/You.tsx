import { isNative } from '@/native/platform';
import { isSyncConfigured } from '@/sync/session';
import { lazy, Suspense, useEffect, useRef, type KeyboardEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useInsights } from '@/lib/insights/useInsights';
import { PathTab } from './you/PathTab';
import { ReadingTab } from './you/ReadingTab';
import { RememberTab } from './you/RememberTab';

const LazyBadges = lazy(() => import('@/gamify/BadgesTab'));
function BadgesTab() {
  return (
    <Suspense fallback={null}>
      <LazyBadges />
    </Suspense>
  );
}

const LeagueTab = lazy(() => import('@/league/LeagueTab'));

/** The league code (and Firebase, when signed in) loads only when this tab opens. */
function LeaguePanel() {
  return (
    <Suspense fallback={<p className="text-[17px] text-ink-2" role="status">Loading your league…</p>}>
      <LeagueTab />
    </Suspense>
  );
}

const ALL_TABS = [
  { id: 'reading', name: 'Reading', Panel: ReadingTab },
  { id: 'remember', name: 'Things to remember', Panel: RememberTab },
  { id: 'path', name: 'Your path', Panel: PathTab },
  { id: 'badges', name: 'Badges', Panel: BadgesTab },
  { id: 'league', name: 'League', Panel: LeaguePanel },
] as const;
// The store app without sign-in has no league to show; the website keeps the tab and its one-line explanation.
const TABS = ALL_TABS.filter((t) => t.id !== 'league' || !isNative || isSyncConfigured);

/** The reader's ledger: what they read, what to remember, and where to go next. The tab lives in the URL, so Back returns to it. */
export function You() {
  const [params, setParams] = useSearchParams();
  const at = Math.max(0, TABS.findIndex((t) => t.id === params.get('tab')));
  const tab = TABS[at];
  const insights = useInsights(tab.id === 'remember');
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  // Badges earned since the last check (a feed read, a review round, a sync) are stamped when You opens.
  useEffect(() => {
    import('@/gamify/store').then((m) => m.checkBadges(), () => {});
  }, []);

  // On a narrow phone the tab row scrolls sideways; keep the open tab in view without moving the page.
  useEffect(() => {
    const b = buttons.current[at];
    const list = b?.parentElement;
    if (!b || !list || list.scrollWidth <= list.clientWidth) return;
    const box = b.getBoundingClientRect();
    const frame = list.getBoundingClientRect();
    if (box.right > frame.right) list.scrollLeft += box.right - frame.right;
    else if (box.left < frame.left) list.scrollLeft -= frame.left - box.left;
  }, [at]);

  const select = (i: number) => setParams(i === 0 ? {} : { tab: TABS[i].id }, { replace: true });
  const onKey = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (at + step + TABS.length) % TABS.length;
    select(next);
    buttons.current[next]?.focus();
  };

  return (
    <div className="mx-auto w-full max-w-2xl px-5 pb-24 pt-8 md:px-8 md:pt-14">
      <h1 className="text-[2rem] font-normal leading-[1.08] tracking-[-0.01em] text-head md:text-[2.75rem]">Your reading</h1>
      <div role="tablist" aria-label="Your reading" className="mt-6 flex overflow-x-auto border-b border-rule [scrollbar-width:none]" onKeyDown={onKey}>
        {TABS.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`you-tab-${t.id}`}
            data-testid={`you-tab-${t.id}`}
            aria-selected={i === at}
            aria-controls="you-panel"
            tabIndex={i === at ? 0 : -1}
            onClick={() => select(i)}
            className={`-mb-px min-h-11 flex-auto whitespace-nowrap md:flex-1 border-b-2 px-2 font-sans text-[13.5px] md:text-[14px] font-medium transition-colors ${i === at ? 'border-accent text-ink' : 'border-transparent text-ink-2 hover:text-ink'}`}
          >
            {t.name}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="you-panel" aria-labelledby={`you-tab-${tab.id}`} className="pt-8">
        <tab.Panel x={insights} />
      </div>
    </div>
  );
}
