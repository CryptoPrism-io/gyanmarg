import { useEffect, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { loadPathway } from '@/data/pathway-loader';
import { completedIn, isReadable, lessonIdsOf, lessonPath, levelName, levelsOf, moduleById, resumePlace } from '@/lib/catalog';
import { getModuleImage } from '@/lib/moduleImages';
import { useProgress } from '@/state/progress';
import { NotFound } from './NotFound';

export function Module() {
  const { moduleId = '' } = useParams();
  const module = moduleById.get(moduleId);
  const readable = isReadable(moduleId);
  const completedList = useProgress((s) => s.completed);
  const completed = useMemo(() => new Set(completedList), [completedList]);

  // Lesson text for the whole module downloads while the reader looks at the list, so the first tap opens at once.
  useEffect(() => {
    if (readable) loadPathway(moduleId).catch(() => {});
  }, [moduleId, readable]);

  if (!module) return <NotFound />;

  if (!readable) {
    return (
      <div className="mx-auto w-full max-w-3xl px-5 pb-24 pt-10 md:px-8">
        <BackToLibrary />
        <h1 className="mt-6 font-serif text-4xl font-medium tracking-tight text-text-primary">{module.title}</h1>
        <p className="mt-4 text-[15px] text-[var(--color-text-muted)]">This module is still being written. Its lessons will appear here when they are ready.</p>
      </div>
    );
  }

  const levels = levelsOf(moduleId);
  const total = lessonIdsOf(moduleId).length;
  const done = completedIn(moduleId, completed);
  const resume = resumePlace(moduleId, completed);

  return (
    <div className="mx-auto w-full max-w-3xl px-5 pb-24 pt-6 md:px-8 md:pt-10">
      <BackToLibrary />

      <header className="mt-5 grid gap-6 sm:grid-cols-[minmax(0,1fr)_200px] sm:items-end">
        <div>
          <p className="text-sm text-[var(--color-accent)]">{module.subtitle}</p>
          <h1 className="mt-1 font-serif text-[2.25rem] font-medium leading-[1.1] tracking-tight text-text-primary md:text-5xl">{module.title}</h1>
          <p className="mt-3 text-sm tabular-nums text-[var(--color-text-muted)]">
            {levels.length} levels, {total} lessons{done > 0 && `, ${done} read`}
          </p>
          {resume && (
            <Link
              to={lessonPath(moduleId, resume.lesson.id)}
              data-testid="module-start"
              className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-lg bg-[var(--color-accent)] px-5 text-[15px] font-medium text-[#1a1612] transition-colors hover:bg-[var(--color-accent-bright)]"
            >
              {done === 0 ? 'Start reading' : done === total ? 'Read again' : 'Continue'}
              <ArrowRight size={18} aria-hidden />
            </Link>
          )}
        </div>
        <img src={getModuleImage(moduleId)} alt="" width={200} height={200} decoding="async" className="hidden aspect-square w-full rounded-lg object-cover sm:block" />
      </header>

      <ol className="mt-12 space-y-10">
        {levels.map((level, n) => {
          const levelDone = level.lessons.filter((l) => completed.has(l.id)).length;
          return (
            <li key={level.id} aria-labelledby={`level-${level.id}`}>
              <div className="mb-1 flex items-baseline justify-between gap-4 border-b border-white/[0.07] pb-2">
                <h2 id={`level-${level.id}`} className="font-serif text-xl text-text-primary">
                  <span className="mr-2 font-sans text-sm tabular-nums text-[var(--color-text-muted)]">{n + 1}</span>
                  {levelName(level)}
                </h2>
                <span className="shrink-0 text-xs tabular-nums text-[var(--color-text-muted)]">
                  {levelDone}/{level.lessons.length}
                </span>
              </div>
              {level.description && <p className="mb-2 mt-2 text-sm text-[var(--color-text-muted)]">{level.description}</p>}
              <ol>
                {level.lessons.map((lesson) => {
                  const read = completed.has(lesson.id);
                  return (
                    <li key={lesson.id}>
                      <Link
                        to={lessonPath(moduleId, lesson.id)}
                        className="group -mx-3 flex min-h-[52px] items-center gap-3 rounded-md px-3 py-2 transition-colors hover:bg-white/[0.04]"
                      >
                        <span
                          className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border ${read ? 'border-[var(--color-sage)] text-[var(--color-sage)]' : 'border-white/15'}`}
                        >
                          {read && <Check size={12} strokeWidth={3} aria-hidden />}
                        </span>
                        <span className={`min-w-0 flex-1 text-[15px] leading-snug ${read ? 'text-[var(--color-text-muted)]' : 'text-text-primary'}`}>
                          {lesson.title}
                          {read && <span className="sr-only"> (read)</span>}
                        </span>
                        <span className="shrink-0 text-xs tabular-nums text-[var(--color-text-muted)]">{lesson.duration} min</span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function BackToLibrary() {
  return (
    <Link to="/" className="-ml-2 inline-flex min-h-11 items-center gap-1.5 px-2 text-sm text-[var(--color-text-muted)] hover:text-text-primary">
      <ArrowLeft size={16} aria-hidden />
      Library
    </Link>
  );
}
