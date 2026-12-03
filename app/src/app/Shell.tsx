import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { Link, Outlet, useLocation, useMatch, useOutletContext } from 'react-router-dom';
import { Flame, Moon, Search, Settings as SettingsIcon, Sun } from 'lucide-react';
import { useThemeToggle, useThemeChoice } from './theme';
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
    <div className="mx-auto w-full max-w-6xl animate-pulse px-5 pt-8 motion-reduce:animate-none md:px-8" aria-busy="true" aria-label="Loading">
      <div className="mb-6 h-8 w-40 bg-surface-2" />
      <div className="mb-3 h-4 w-3/4 bg-surface-2" />
      <div className="h-4 w-1/2 bg-surface-2" />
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

  useThemeChoice();
  const xp = useProgress((s) => s.xp);
  const streak = useProgress((s) => liveStreak(s.streak, new Date()));
  const showXp = usePrefs((s) => s.reader.showXp);
  const showStreak = usePrefs((s) => s.reader.showStreak);
  const stats = [showStreak && streak > 0 && `${streak} ${streak === 1 ? 'day' : 'days'}`, showXp && `${xp.toLocaleString()} XP`].filter(Boolean).join(', ');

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

  return (
    <div className={reading ? 'h-dvh overflow-hidden bg-bg' : 'min-h-dvh bg-bg'}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:bg-surface focus:px-3 focus:py-2 focus:text-sm">
        Skip to content
      </a>
      {!reading && (
        <header className="sticky top-0 z-30 border-b border-rule bg-bg">
          <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-1 pl-5 pr-2 md:px-8">
            <Link to="/" className="wordmark mr-auto inline-flex min-h-11 items-center text-[21px] font-medium text-ink">
              Polymind
            </Link>
            <Link
              to="/you"
              data-testid="header-stats"
              aria-label={stats ? `You: ${stats}` : 'You'}
              className="pill mr-1 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-rule px-3 font-sans text-[13px] tabular-nums text-ink-2"
            >
              {showStreak && streak > 0 && <Flame size={15} className="text-accent" aria-hidden />}
              <span>{stats || 'You'}</span>
            </Link>
            <ThemeButton />
            <button type="button" onClick={openSearch} aria-label="Search" aria-keyshortcuts="Control+K Meta+K" className="icon-btn">
              <Search size={19} strokeWidth={1.6} aria-hidden />
            </button>
            <Link to="/settings" aria-label="Settings" className="icon-btn">
              <SettingsIcon size={19} strokeWidth={1.6} aria-hidden />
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

/** Light / dark switch in the header; Settings keeps the full Light / Auto / Dark choice. */
function ThemeButton() {
  const { theme, toggle } = useThemeToggle();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <button type="button" onClick={toggle} aria-label={`Switch to ${next} theme`} title={`Switch to ${next} theme`} className="icon-btn" data-testid="theme-toggle">
      {theme === 'dark' ? <Sun size={19} strokeWidth={1.6} aria-hidden /> : <Moon size={19} strokeWidth={1.6} aria-hidden />}
    </button>
  );
}
