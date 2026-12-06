import { lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { ErrorBoundary } from '@/components/atoms/ErrorBoundary';
import { NotFound } from '@/screens/NotFound';
import { Shell } from './Shell';

const Library = lazy(() => import('@/screens/Library').then((m) => ({ default: m.Library })));
const Module = lazy(() => import('@/screens/Module').then((m) => ({ default: m.Module })));
const Reader = lazy(() => import('@/screens/Reader').then((m) => ({ default: m.Reader })));
const You = lazy(() => import('@/screens/You').then((m) => ({ default: m.You })));
const Settings = lazy(() => import('@/screens/Settings').then((m) => ({ default: m.Settings })));
const PrivacyPolicy = lazy(() => import('@/screens/PrivacyPolicy').then((m) => ({ default: m.PrivacyPolicy })));
const Invite = lazy(() => import('@/screens/Invite').then((m) => ({ default: m.Invite })));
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

/**
 * A share page (`/s/finished-<module>/`, `/s/read/`) answered by the app shell instead of the static page (an older
 * service worker, or a host without the file). With a query it is an invite and goes on to `/invite`, as the static
 * page would send it; without one it opens the module or the Library.
 */
function ShareLink() {
  const { slug = '' } = useParams();
  const { search, hash } = useLocation();
  const moduleId = slug.startsWith('finished-') ? slug.slice('finished-'.length) : '';
  if (search.length > 1) {
    const q = new URLSearchParams(search);
    if (moduleId && !q.has('m')) q.set('m', moduleId);
    return <Navigate to={`/invite?${q.toString()}${hash}`} replace />;
  }
  return <Navigate to={moduleId ? `/m/${moduleId}` : '/'} replace />;
}

export function App() {
  return (
    <BrowserRouter>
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
            <Route path="/invite" element={<Invite />} />
            <Route path="/r/:name" element={<Invite />} />
            <Route path="/you" element={<You />} />
            <Route path="/settings/*" element={<Settings />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/terms" element={<TermsOfService />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </ErrorBoundary>
    </BrowserRouter>
  );
}
