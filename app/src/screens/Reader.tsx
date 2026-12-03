import { useCallback, useEffect, useMemo } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { X } from 'lucide-react';
import { loadPathway } from '@/data/pathway-loader';
import { usePathway } from '@/hooks/usePathway';
import { isReadable, locate, modulePath, moduleById, nextModuleOf, nextStop } from '@/lib/catalog';
import { getLevelImage } from '@/lib/moduleImages';
import { READER_LAYOUTS } from '@/reader/layouts';
import { useCardStack } from '@/reader/useCardStack';
import type { NextStop } from '@/reader/types';
import { usePrefs } from '@/state/prefs';
import { useProgress } from '@/state/progress';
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

/** Warms what the end card links to: the next module's lesson chunk and the next level's cover. */
function usePrefetchNext(next: NextStop): void {
  useEffect(() => {
    if (next.kind === 'lesson' || next.kind === 'library') return;
    return whenIdle(() => {
      const [, , moduleId, lessonId] = next.to.split('/');
      const nextModule = nextModuleOf(next);
      if (nextModule) loadPathway(nextModule).catch(() => {});
      const place = locate(moduleId, lessonId);
      if (place) preloadImage(getLevelImage(place.level.id, moduleId));
    });
  }, [next]);
}

function ReaderStatus({ moduleId, retry }: { moduleId: string; retry?: () => void }) {
  return (
    <div className="flex h-full items-center justify-center px-6">
      {retry ? (
        <div role="alert" className="text-center">
          <p className="text-[15px] text-text-primary">This lesson did not download.</p>
          <p className="mt-1 text-sm text-[var(--color-text-muted)]">Check the connection and try again.</p>
          <div className="mt-5 flex justify-center gap-3">
            <button type="button" onClick={retry} className="min-h-11 rounded-lg bg-[var(--color-accent)] px-5 text-sm font-medium text-[#1a1612]">
              Try again
            </button>
            <Link to={modulePath(moduleId)} className="inline-flex min-h-11 items-center rounded-lg border border-white/15 px-5 text-sm text-text-primary">
              Back to module
            </Link>
          </div>
        </div>
      ) : (
        <div className="w-full max-w-xl animate-pulse motion-reduce:animate-none" aria-busy="true" aria-label="Loading lesson">
          <div className="mb-6 h-[30vh] rounded-lg bg-white/[0.05]" />
          <div className="mb-4 h-3 w-24 rounded bg-white/[0.06]" />
          <div className="mb-6 h-8 w-3/4 rounded bg-white/[0.06]" />
          <div className="mb-3 h-3 rounded bg-white/[0.06]" />
          <div className="h-3 w-2/3 rounded bg-white/[0.06]" />
        </div>
      )}
    </div>
  );
}

function Lesson({ moduleId, level, lesson, isLastInLevel }: { moduleId: string; level: PathwayLevel; lesson: PathwayLesson; isLastInLevel: boolean }) {
  const reader = usePrefs((s) => s.reader);
  const completeLesson = useProgress((s) => s.completeLesson);
  const setLastRead = useProgress((s) => s.setLastRead);
  const Layout = READER_LAYOUTS[reader.mode];

  const cards = useCardStack(lesson, { moduleId, image: getLevelImage(level.id, moduleId), isLastLessonInLevel: isLastInLevel });

  // Read once per lesson: finishing this lesson must not move the target the end card already shows.
  const next = useMemo(() => {
    const place = locate(moduleId, lesson.id);
    if (!place) return { kind: 'library', to: modulePath(moduleId), label: 'Lesson finished', title: 'Back to the module' } satisfies NextStop;
    return nextStop(moduleId, place, { endless: reader.endless, completed: new Set(useProgress.getState().completed) });
  }, [moduleId, lesson.id, reader.endless]);
  usePrefetchNext(next);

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

  const onComplete = useCallback(() => completeLesson(lesson.id, lesson.xpReward), [completeLesson, lesson.id, lesson.xpReward]);

  return <Layout key={lesson.id} lesson={lesson} cards={cards} onComplete={onComplete} next={next} />;
}

export function Reader() {
  const { moduleId = '', lessonId = '' } = useParams();
  const module = moduleById.get(moduleId);
  const pathway = usePathway(isReadable(moduleId) ? moduleId : undefined);

  if (!module || !isReadable(moduleId)) return <NotFound />;

  let body: React.ReactNode;
  if (pathway.status === 'loading') body = <ReaderStatus moduleId={moduleId} />;
  else if (pathway.status === 'error') body = <ReaderStatus moduleId={moduleId} retry={pathway.retry} />;
  else {
    const level = pathway.levels.find((l) => l.lessons.some((x) => x.id === lessonId));
    const index = level?.lessons.findIndex((x) => x.id === lessonId) ?? -1;
    if (!level || index === -1) return <Navigate to={modulePath(moduleId)} replace />;
    body = <Lesson moduleId={moduleId} level={level} lesson={level.lessons[index]} isLastInLevel={index === level.lessons.length - 1} />;
  }

  return (
    <div className="relative h-full">
      <Link
        to={modulePath(moduleId)}
        aria-label={`Close lesson, back to ${module.title}`}
        className="absolute left-2 top-2 z-30 grid h-11 w-11 place-items-center rounded-full bg-base/70 text-[var(--color-text-secondary)] backdrop-blur-sm transition-colors hover:text-text-primary md:left-5 md:top-5"
      >
        <X size={20} aria-hidden />
      </Link>
      {body}
    </div>
  );
}
