import { useEffect, lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';

import { PolymindLogo } from '@/components/brand/PolymindLogo';
import { ErrorBoundary } from '@/components/atoms/ErrorBoundary';
import { PageLayout } from '@/components/templates';
import { AuthProvider } from '@/contexts/AuthContext';
import { NotFound } from '@/features/not-found/NotFound';
import { useUserStore } from '@/store/userStore';

const LearningPathway = lazy(() => import('@/features/learning-pathway/LearningPathway').then(m => ({ default: m.LearningPathway })));
const LegacyLessonRedirect = lazy(() => import('@/features/learning-pathway/LegacyLessonRedirect').then(m => ({ default: m.LegacyLessonRedirect })));
const Profile = lazy(() => import('@/features/profile/Profile').then(m => ({ default: m.Profile })));
const PrivacyPolicy = lazy(() => import('@/features/legal/PrivacyPolicy').then(m => ({ default: m.PrivacyPolicy })));
const TermsOfService = lazy(() => import('@/features/legal/TermsOfService').then(m => ({ default: m.TermsOfService })));

const REDIRECTS: Record<string, string> = {
  '/pathway': '/',
  '/dashboard': '/',
  '/explore': '/',
  '/lab': '/',
  '/onboarding': '/',
  '/challenges': '/',
  '/connections': '/',
  '/visualizations': '/',
  '/settings': '/profile',
  '/saved': '/profile',
  '/review': '/profile',
};

function PageLoader() {
  return (
    <div className="min-h-screen bg-base flex items-center justify-center">
      <PolymindLogo size="lg" variant="simple" animated />
    </div>
  );
}

function Shell({ nav }: { nav: boolean }) {
  const location = useLocation();

  const page = (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
      >
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </motion.div>
    </AnimatePresence>
  );
  return nav ? <PageLayout>{page}</PageLayout> : page;
}

function AppRoutes() {
  return (
    <Routes>
      {Object.entries(REDIRECTS).map(([from, to]) => (
        <Route key={from} path={from} element={<Navigate to={to} replace />} />
      ))}

      <Route element={<Shell nav />}>
        <Route path="/" element={<LearningPathway />} />
        <Route path="/pathway/:moduleId/:levelId?/:lessonId?" element={<LearningPathway />} />
        <Route path="/profile" element={<Profile />} />
      </Route>

      <Route element={<Shell nav={false} />}>
        <Route path="/lab/:mode/:moduleId/:lessonId" element={<LegacyLessonRedirect />} />
        <Route path="/preview/:moduleId/:lessonId" element={<LegacyLessonRedirect />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/terms" element={<TermsOfService />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

function useThemeSync() {
  const theme = useUserStore((s) => s.settings.theme);
  useEffect(() => {
    const resolved = theme === 'system'
      ? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
      : theme;
    document.documentElement.setAttribute('data-theme', resolved);

    if (resolved === 'light') {
      document.body.style.background = '#FAF9F6';
      document.body.style.color = '#1A1A1A';
    } else {
      document.body.style.background = '#141312';
      document.body.style.color = '#E6E1DF';
    }
  }, [theme]);
}

function App() {
  useThemeSync();

  return (
    <BrowserRouter>
      <ErrorBoundary>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ErrorBoundary>
    </BrowserRouter>
  );
}

export default App;
