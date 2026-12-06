import { lazy, useEffect } from 'react';
import { BrowserRouter, HashRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { ErrorBoundary } from '@/components/atoms/ErrorBoundary';
import { NotFound } from '@/screens/NotFound';
import { Shell } from './Shell';

const Library = lazy(() => import('@/screens/Library').then((m) => ({ default: m.Library })));
const Module = lazy(() => import('@/screens/Module').then((m) => ({ default: m.Module })));
const Reader = lazy(() => import('@/screens/Reader').then((m) => ({ default: m.Reader })));
const You = lazy(() => import('@/screens/You').then((m) => ({ default: m.You })));
const Settings = lazy(() => import('@/screens/Settings').then((m) => ({ default: m.Settings })));
const PrivacyPolicy = lazy(() => import('@/screens/PrivacyPolicy').then((m) => ({ default: m.PrivacyPolicy })));
const TermsOfService = lazy(() => import('@/screens/TermsOfService').then((m) => ({ default: m.TermsOfService })));

const REDIRECTS: Record<string, string> = {
  '/pathway': '/',
  '/dashboard': '/',
  '/explore': '/',
  '/lab': '/',
  '/onboarding': '/',
  '/challenges': '/',
  '/connections': '/',
  '/visualizations': '/',
  '/profile': '/settings',
  '/saved': '/settings',
  '/review': '/settings',
};

/** Old lesson and module links: `/pathway/:m/:level/:lesson`, `/lab/:mode/:m/:lesson`, `/preview/:m/:lesson`. */
function LegacyLink() {
  const { moduleId, lessonId } = useParams();
  return <Navigate to={lessonId ? `/m/${moduleId}/${lessonId}` : `/m/${moduleId}`} replace />;
}

/** A share page (`/s/finished-<module>/`, `/s/read/`) answered by an older service worker with the app shell instead of the static page. */
function ShareLink() {
  const { slug = '' } = useParams();
  return <Navigate to={slug.startsWith('finished-') ? `/m/${slug.slice('finished-'.length)}` : '/'} replace />;
}

const Router = Capacitor.isNativePlatform() ? HashRouter : BrowserRouter;

export function App() {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    void SplashScreen.hide();
    const listener = CapApp.addListener('backButton', ({ canGoBack }) => {
      if (canGoBack || window.history.length > 1) {
        window.history.back();
      } else {
        void CapApp.exitApp();
      }
    });
    return () => {
      void listener.then((handle) => handle.remove());
    };
  }, []);

  return (
    <Router>
      <ErrorBoundary>
        <Routes>
          {Object.entries(REDIRECTS).map(([from, to]) => (
            <Route key={from} path={from} element={<Navigate to={to} replace />} />
          ))}
          <Route path="/pathway/:moduleId/:levelId?/:lessonId?" element={<LegacyLink />} />
          <Route path="/lab/:mode/:moduleId/:lessonId" element={<LegacyLink />} />
          <Route path="/preview/:moduleId/:lessonId" element={<LegacyLink />} />
          <Route path="/s/:slug/*" element={<ShareLink />} />

          <Route element={<Shell />}>
            <Route path="/" element={<Library />} />
            <Route path="/m/:moduleId" element={<Module />} />
            <Route path="/m/:moduleId/:lessonId" element={<Reader />} />
            <Route path="/you" element={<You />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<TermsOfService />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </ErrorBoundary>
    </Router>
  );
}
