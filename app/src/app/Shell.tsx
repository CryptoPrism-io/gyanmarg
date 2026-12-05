import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { Outlet, useLocation, useMatch, useOutletContext } from 'react-router-dom';
import { useThemeChoice } from './theme';
import { TabBar, TopBar } from './nav/Nav';
import { ErrorBoundary } from '@/components/atoms/ErrorBoundary';
import { ShareHost } from '@/share/ShareHost';
import { analytics } from '@/lib/analytics';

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

/** The one layout every screen renders in. The reader takes the whole viewport, so it gets neither the top bar nor the phone tabs. */
export function Shell() {
  const { pathname } = useLocation();
  const reading = useMatch('/m/:moduleId/:lessonId') !== null;
  // Search belongs to the screen it opened on, so moving to another screen (a result, or Back) closes it.
  const [searchingOn, setSearchingOn] = useState<string | null>(null);
  const searching = searchingOn === pathname;
  const openSearch = useCallback(() => setSearchingOn(window.location.pathname), []);
  const closeSearch = useCallback(() => setSearchingOn(null), []);

  useThemeChoice();

  // Every screen opens at its top. Without this a module opened from far down the Library starts mid-page.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  // index.html carries the home page's canonical link; every screen is served from it, so each route points the
  // link at itself, or search engines would read every module page as a copy of the home page.
  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (link) link.href = new URL(pathname, link.href).href;
    analytics.page(pathname);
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
      {!reading && <TopBar onSearch={openSearch} />}
      <main id="main" className={reading ? 'h-full' : 'under-tabs'}>
        <ErrorBoundary>
          <Suspense fallback={<ScreenFallback />}>
            <Outlet context={context} />
          </Suspense>
        </ErrorBoundary>
      </main>
      {!reading && <TabBar onSearch={openSearch} searching={searching} />}
      {searching && (
        <Suspense fallback={null}>
          <SearchDialog open onClose={closeSearch} />
        </Suspense>
      )}
      <ShareHost />
    </div>
  );
}
