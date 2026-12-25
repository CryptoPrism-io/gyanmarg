import { memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { ChevronLeft, X } from 'lucide-react';
import { loadPathway } from '@/data/pathway-loader';
import { AgeGate } from '@/app/AgeGate';
import { usePathway } from '@/hooks/usePathway';
import { useNeedsAdultConfirmation } from '@/lib/adult';
import { isReadable, locate, modulePath, moduleById, nextModuleOf, nextStop } from '@/lib/catalog';
import { levelPlate } from '@/lib/levelPlates';
import { loadQuizzes, quizIfLoaded, withQuiz, type Quiz } from '@/lib/quizzes';
import { READER_LAYOUTS } from '@/reader/layouts';
import { cardContext } from '@/reader/lessonSource';
import { InviteBanner } from '@/reader/InviteBanner';
import { QuickSettings } from '@/reader/QuickSettings';
import { ReadingRuler } from '@/reader/ReadingRuler';
import { ReelStack } from '@/reader/ReelStack';
import { ReaderSessionContext } from '@/reader/session';
import { useCardStack } from '@/reader/useCardStack';
import { useReadingLog } from '@/reader/useReadingLog';
import type { NextStop } from '@/reader/types';
import { usePrefs } from '@/state/prefs';
import { useProgress } from '@/state/progress';
import { analytics } from '@/lib/analytics';
import { clearLanding, landingFor } from '@/share/invite';
import type { PathwayLesson, PathwayLevel } from '@/types';
import { NotFound } from './NotFound';

const whenIdle = (fn: () => void): (() => void) => {
  if ('requestIdleCallback' in window) {
    const id = window.requestIdleCallback(fn, { timeout: 2000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = setTimeout(fn, 300);
  return () => clearTimeout(id);
};

function preloadImage(src: string): void {
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
}

/** Warms what the end card links to: the next module's lesson chunk and quizzes, and the next level's cover. */
function usePrefetchNext(next: NextStop, quizzes: boolean): void {
  useEffect(() => {
    if (next.kind === 'lesson' || next.kind === 'library') return;
    return whenIdle(() => {
      const [, , moduleId, lessonId] = next.to.split('/');
      const nextModule = nextModuleOf(next);
      if (nextModule) loadPathway(nextModule).catch(() => {});
      if (nextModule && quizzes) loadQuizzes(nextModule).catch(() => {});
      const place = locate(moduleId, lessonId);
      if (place) preloadImage(levelPlate(place.level.id, moduleId, document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'));
    });
  }, [next, quizzes]);
}

/** The lesson's quiz when quiz checks are on and the lesson has one. */
function useQuiz(moduleId: string, lessonId: string, on: boolean): Quiz | null {
  const [, setLoads] = useState(0);
  const quiz = on ? quizIfLoaded(moduleId, lessonId) : null;
  useEffect(() => {
    if (quiz !== undefined) return;
    let live = true;
    loadQuizzes(moduleId).then(() => live && setLoads((n) => n + 1), () => {});
    return () => {
      live = false;
    };
  }, [moduleId, quiz]);
  return quiz ?? null;
}

function ReaderStatus({ moduleId, retry }: { moduleId: string; retry?: () => void }) {
  return (
    <div className="flex h-full items-center justify-center px-6">
      {retry ? (
        <div role="alert" className="text-center">
          <p className="text-[15px] text-ink">This lesson did not download.</p>
          <p className="mt-1 text-sm text-ink-2">Check the connection and try again.</p>
          <div className="mt-5 flex justify-center gap-3">
            <button type="button" onClick={retry} className="btn">
              Try again
            </button>
            <Link to={modulePath(moduleId)} className="btn btn-ghost">
              Back to module
            </Link>
          </div>
        </div>
      ) : (
        <div className="w-full max-w-xl animate-pulse motion-reduce:animate-none" aria-busy="true" aria-label="Loading lesson">
          <div className="mb-6 h-8 w-3/4 bg-surface-2" />
          <div className="mb-3 h-3 bg-surface-2" />
          <div className="mb-3 h-3 bg-surface-2" />
          <div className="h-3 w-2/3 bg-surface-2" />
        </div>
      )}
    </div>
  );
}

interface LessonProps {
  moduleId: string;
  level: PathwayLevel;
  lesson: PathwayLesson;
  index: number;
  held: boolean;
  /** The card the open layout is on, out of the lesson's cards, for the top bar's progress line. */
  onProgress: (card: number, total: number) => void;
}

// Memoised so the top bar's progress line, which the reader updates on every card, does not re-render the layout.
const Lesson = memo(function Lesson({ moduleId, level, lesson, index, held, onProgress }: LessonProps) {
  const reader = usePrefs((s) => s.reader);
  const completeLesson = useProgress((s) => s.completeLesson);
  const setLastRead = useProgress((s) => s.setLastRead);
  const [params] = useSearchParams();
  const start = Math.max(0, Number(params.get('card')) || 0);
  // A feed post opens its lesson at that card, read as reels; the feed itself starts from a plain lesson link.
  const feedPost = reader.mode === 'feed' && params.has('card');
  const Layout = feedPost ? ReelStack : READER_LAYOUTS[reader.mode];

  const quiz = useQuiz(moduleId, lesson.id, reader.quizzes);
  const plain = useCardStack(lesson, cardContext(moduleId, level, index));
  const cards = useMemo(() => withQuiz(plain, quiz), [plain, quiz]);
  const log = useReadingLog(moduleId, lesson.id, cards, feedPost ? 'reels' : reader.mode, start);
  useEffect(() => analytics.track('lesson_started', { lesson_id: lesson.id, module_id: moduleId, mode: usePrefs.getState().reader.mode }), [lesson.id, moduleId]);

  // Read once per lesson: finishing this lesson must not move the target the end card already shows.
  const next = useMemo(() => {
    const place = locate(moduleId, lesson.id);
    if (!place) return { kind: 'library', to: modulePath(moduleId), label: 'Lesson finished', title: 'Back to the module' } satisfies NextStop;
    return nextStop(moduleId, place, { endless: reader.endless, completed: new Set(useProgress.getState().completed) });
  }, [moduleId, lesson.id, reader.endless]);
  usePrefetchNext(next, reader.quizzes);

  useEffect(() => {
    setLastRead(moduleId, lesson.id);
  }, [moduleId, lesson.id, setLastRead]);

  useEffect(() => {
    const before = document.title;
    document.title = `${lesson.title} · Polymind`;
    return () => {
      document.title = before;
    };
  }, [lesson.title]);

  const onComplete = useCallback(() => {
    completeLesson(lesson.id, lesson.xpReward);
    log.finished();
    const landing = landingFor(lesson.id);
    if (landing) {
      analytics.track('invite_lesson_finished', { kind: landing.invite.kind });
      clearLanding();
    }
  }, [completeLesson, lesson.id, lesson.xpReward, log]);

  // The card the open layout is on, so switching modes mid-lesson opens the new one at the same card.
  const position = useRef({ lessonId: lesson.id, card: start });
  const report = useCallback((card: number) => {
    position.current = { lessonId: lesson.id, card };
    log.seen(card);
    onProgress(card, cards.length);
  }, [lesson.id, log, onProgress, cards.length]);
  const session = useMemo(() => ({ held, report }), [held, report]);
  const at = position.current.lessonId === lesson.id ? position.current.card : start;

  return (
    <div className="h-full">
      <ReaderSessionContext.Provider value={session}>
        <Suspense fallback={null}>
          <Layout key={lesson.id} moduleId={moduleId} lesson={lesson} cards={cards} onComplete={onComplete} next={next} start={Math.min(at, cards.length)} />
        </Suspense>
      </ReaderSessionContext.Provider>
      {reader.mode !== 'speed' && <ReadingRuler />}
    </div>
  );
});

export function Reader() {
  const { moduleId = '', lessonId = '' } = useParams();
  const module = moduleById.get(moduleId);
  const gated = useNeedsAdultConfirmation(moduleId);
  // An adult module's lessons are not even downloaded until the reader has confirmed their age.
  const pathway = usePathway(isReadable(moduleId) && !gated ? moduleId : undefined);
  const quizzes = usePrefs((s) => s.reader.quizzes);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [progress, setProgress] = useState({ lessonId, card: 0, total: 0 });
  const onProgress = useCallback((card: number, total: number) => setProgress({ lessonId, card, total }), [lessonId]);
  useEffect(() => {
    if (quizzes && isReadable(moduleId) && !gated) loadQuizzes(moduleId).catch(() => {});
  }, [moduleId, quizzes, gated]);

  if (!module || !isReadable(moduleId)) return <NotFound />;
  if (gated) return <AgeGate title={module.title} />;

  let body: React.ReactNode;
  if (pathway.status === 'loading') body = <ReaderStatus moduleId={moduleId} />;
  else if (pathway.status === 'error') body = <ReaderStatus moduleId={moduleId} retry={pathway.retry} />;
  else {
    const level = pathway.levels.find((l) => l.lessons.some((x) => x.id === lessonId));
    const index = level?.lessons.findIndex((x) => x.id === lessonId) ?? -1;
    if (!level || index === -1) return <Navigate to={modulePath(moduleId)} replace />;
    body = <Lesson moduleId={moduleId} level={level} lesson={level.lessons[index]} index={index} held={sheetOpen} onProgress={onProgress} />;
  }

  const place = locate(moduleId, lessonId);
  // The end card counts as the last step, so the line fills only when the lesson is finished.
  const read = progress.lessonId === lessonId && progress.total > 0 ? Math.min(1, (progress.card + 1) / (progress.total + 1)) : 0;

  return (
    <div className="flex h-full flex-col">
      <div className="relative z-30 box-content flex h-14 shrink-0 items-center gap-1 border-b border-rule bg-bg px-1 pt-[env(safe-area-inset-top)] md:px-3">
        <Link to={modulePath(moduleId)} aria-label={`Back to ${module.title}`} data-testid="reader-back" className="nav-link max-w-[30%] shrink-0 gap-0.5 pl-1 pr-2 text-[14px] md:max-w-[240px]">
          <ChevronLeft size={20} strokeWidth={1.8} aria-hidden className="shrink-0" />
          <span className="truncate">{module.title}</span>
        </Link>
        <div className="min-w-0 flex-1 text-center leading-tight">
          <p className="truncate text-[16px] italic text-ink">{place?.lesson.title ?? module.title}</p>
          {place && (
            <p className="truncate font-sans text-[12px] text-ink-2" data-testid="reader-place">
              Lesson {place.lessonIndex + 1} of {place.level.lessons.length}
              <span className="hidden sm:inline">, Level {place.levelIndex + 1}</span>
            </p>
          )}
        </div>
        <QuickSettings open={sheetOpen} onOpenChange={setSheetOpen} />
        <Link to="/" aria-label="Close lesson, back to the Library" className="icon-btn shrink-0">
          <X size={20} strokeWidth={1.6} aria-hidden />
        </Link>
        <span aria-hidden data-testid="reader-progress" className="reader-progress" style={{ transform: `scaleX(${read})` }} />
      </div>
      <InviteBanner key={lessonId} lessonId={lessonId} />
      <div className="relative min-h-0 flex-1">{body}</div>
    </div>
  );
}
