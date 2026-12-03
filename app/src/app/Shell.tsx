import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { Link, Outlet, useLocation, useMatch, useOutletContext } from 'react-router-dom';
import { Flame, Search, Settings as SettingsIcon } from 'lucide-react';
import { ErrorBoundary } from '@/components/atoms/ErrorBoundary';
import { liveStreak } from '@/state/migrate';
import { usePrefs } from '@/state/prefs';
import { useProgress } from '@/state/progress';

// Search needs the lesson index, so it downloads the first time it opens rather than with every screen.
const SearchDialog = lazy(() => import('./SearchDialog').then((m) => ({ default: m.SearchDialog })));

export interface ShellContext {
  openSearch: () => void;
}

export const useShell = (): ShellContext => useOutletContext<ShellContext>();

function ScreenFallback() {
  return (
    <div className="mx-auto w-full max-w-6xl animate-pulse px-5 pt-8 md:px-8" aria-busy="true" aria-label="Loading">
      <div className="mb-6 h-8 w-40 rounded bg-white/[0.06]" />
      <div className="mb-3 h-4 w-3/4 rounded bg-white/[0.06]" />
      <div className="h-4 w-1/2 rounded bg-white/[0.06]" />
    </div>
  );
}

/** The one layout every screen renders in. The reader takes the whole viewport, so it gets no top bar. */
export function Shell() {
  const { pathname } = useLocation();
  const reading = useMatch('/m/:moduleId/:lessonId') !== null;
  // Search belongs to the screen it opened on, so moving to another screen (a result, or Back) closes it.
  const [searchingOn, setSearchingOn] = useState<string | null>(null);
  const searching = searchingOn === pathname;
  const openSearch = useCallback(() => setSearchingOn(window.location.pathname), []);
  const closeSearch = useCallback(() => setSearchingOn(null), []);

  const xp = useProgress((s) => s.xp);
  const streak = useProgress((s) => liveStreak(s.streak, new Date()));
  const showXp = usePrefs((s) => s.reader.showXp);
  const showStreak = usePrefs((s) => s.reader.showStreak);

  // Every screen opens at its top. Without this a module opened from far down the Library starts mid-page.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchingOn((on) => (on === window.location.pathname ? null : window.location.pathname));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);


  const context: ShellContext = { openSearch };
  const iconButton = 'grid h-11 w-11 place-items-center rounded-full text-[var(--color-text-muted)] transition-colors hover:bg-white/[0.06] hover:text-text-primary';

  return (
    <div className={reading ? 'h-dvh overflow-hidden bg-base' : 'min-h-dvh bg-base'}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded focus:bg-elevated focus:px-3 focus:py-2 focus:text-sm">
        Skip to content
      </a>
      {!reading && (
        <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-base/95 backdrop-blur-sm">
          <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-1 pl-5 pr-2 md:px-8">
            <Link to="/" className="mr-auto flex min-h-11 items-center font-display text-[17px] font-semibold tracking-[0.14em] text-[var(--color-accent)]">
              POLYMIND
            </Link>
            {(showXp || (showStreak && streak > 0)) && (
              <p className="mr-1 flex items-center gap-3 text-[13px] tabular-nums text-[var(--color-text-muted)]" data-testid="header-stats">
                {showStreak && streak > 0 && (
                  <span className="inline-flex items-center gap-1" title={`${streak} day streak`}>
                    <Flame size={14} aria-hidden />
                    <span>{streak}</span>
                    <span className="sr-only">day streak</span>
                  </span>
                )}
                {showXp && <span>{xp.toLocaleString()} XP</span>}
              </p>
            )}
            <button type="button" onClick={openSearch} aria-label="Search" aria-keyshortcuts="Control+K Meta+K" className={iconButton}>
              <Search size={19} aria-hidden />
            </button>
            <Link to="/settings" aria-label="Settings" className={iconButton}>
              <SettingsIcon size={19} aria-hidden />
            </Link>
          </div>
        </header>
      )}
      <main id="main" className={reading ? 'h-full' : ''}>
        <ErrorBoundary>
          <Suspense fallback={<ScreenFallback />}>
            <Outlet context={context} />
          </Suspense>
        </ErrorBoundary>
      </main>
      {searching && (
        <Suspense fallback={null}>
          <SearchDialog open onClose={closeSearch} />
        </Suspense>
      )}
    </div>
  );
}
