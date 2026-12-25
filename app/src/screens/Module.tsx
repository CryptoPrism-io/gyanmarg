import { useEffect, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { AgeGate } from '@/app/AgeGate';
import { useTheme } from '@/app/theme';
import { DrawnFrom } from '@/components/BookTitles';
import { loadPathway } from '@/data/pathway-loader';
import { modulesMeta } from '@/data/modules-meta';
import { useNeedsAdultConfirmation } from '@/lib/adult';
import { completedIn, isReadable, lessonIdsOf, lessonPath, levelName, levelsOf, moduleById, resumePlace } from '@/lib/catalog';
import { levelPlate } from '@/lib/levelPlates';
import { coverPlate } from '@/lib/plates';
import { useProgress } from '@/state/progress';
import { NotFound } from './NotFound';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'];

export function Module() {
  const { moduleId = '' } = useParams();
  const theme = useTheme();
  const module = moduleById.get(moduleId);
  const readable = isReadable(moduleId);
  const gated = useNeedsAdultConfirmation(moduleId);
  const completedList = useProgress((s) => s.completed);
  const completed = useMemo(() => new Set(completedList), [completedList]);

  // Lesson text for the whole module downloads while the reader looks at the list, so the first tap opens at once.
  useEffect(() => {
    if (readable && !gated) loadPathway(moduleId).catch(() => {});
  }, [moduleId, readable, gated]);

  if (!module) return <NotFound />;
  if (readable && gated) return <AgeGate title={module.title} />;

  if (!readable) {
    return (
      <div className="mx-auto w-full max-w-3xl px-5 pb-24 pt-6 md:px-8">
        <BackToLibrary />
        <h1 className="mt-6 text-[2.5rem] font-normal leading-none tracking-[-0.02em] text-head">{module.title}</h1>
        <p className="mt-4 text-ink-2">This module is still being written. Its lessons will appear here when they are ready.</p>
      </div>
    );
  }

  const levels = levelsOf(moduleId);
  const total = lessonIdsOf(moduleId).length;
  const done = completedIn(moduleId, completed);
  const resume = resumePlace(moduleId, completed);
  const plateNumber = modulesMeta.findIndex((m) => m.id === moduleId) + 1;

  return (
    <div className="mx-auto w-full max-w-4xl px-5 pb-24 pt-3 md:px-8 md:pt-6">
      <BackToLibrary />

      <header className="border-b border-rule pb-8 pt-2 text-center">
        <figure className="mx-auto w-[150px] md:w-[190px]">
          <span className="plate plate-hero">
            <img src={coverPlate(moduleId, theme)} alt="" width={190} height={238} decoding="async" />
          </span>
          <figcaption className="mt-3 text-[13px] italic text-ink-2">Plate {plateNumber}</figcaption>
        </figure>
        <h1 className="mt-6 text-[2.75rem] font-normal leading-none tracking-[-0.02em] text-head md:text-[3.5rem]">{module.title}</h1>
        <p className="mt-2 text-[19px] italic text-ink-2">{module.subtitle}</p>
        <p className="mt-4 text-[15px] tabular-nums text-ink">
          {total} lessons in {levels.length} levels{done > 0 && `, ${done} read`}
        </p>
        {resume && (
          <Link to={lessonPath(moduleId, resume.lesson.id)} data-testid="module-start" className="btn mt-5">
            {done === 0 ? 'Start with lesson 1' : done === total ? 'Read it again' : 'Continue reading'}
          </Link>
        )}
      </header>

      <DrawnFrom moduleId={moduleId} />

      <section aria-labelledby="contents" className="pt-7">
        <h2 id="contents" className="text-[15px] font-medium italic text-ink-2">Contents</h2>
        <ol>
          {levels.map((level, n) => {
            const levelDone = level.lessons.filter((l) => completed.has(l.id)).length;
            return (
              <li key={level.id} aria-labelledby={`level-${level.id}`} className="grid gap-x-10 gap-y-4 border-b border-rule py-8 md:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)] md:items-start">
                <figure className={`plate plate-hero w-full md:mt-1 ${n % 2 === 0 ? 'md:order-2' : 'md:order-1'}`} style={{ aspectRatio: '3 / 2' }}>
                  <img src={levelPlate(level.id, moduleId, theme)} alt="" width={480} height={320} loading={n === 0 ? 'eager' : 'lazy'} decoding="async" />
                </figure>
                <div className={n % 2 === 0 ? 'md:order-1' : 'md:order-2'}>
                  <div className="grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-baseline gap-1.5">
                    <span aria-hidden className="text-[16px] italic text-accent">{ROMAN[n] ?? n + 1}</span>
                    <h3 id={`level-${level.id}`} className="text-[20px] font-medium leading-snug text-head">
                      <span className="sr-only">Level {n + 1}: </span>
                      {levelName(level)}
                    </h3>
                    <span className="text-[14px] italic tabular-nums text-ink-2">
                      {levelDone}/{level.lessons.length}
                    </span>
                  </div>
                  {level.description && <p className="mb-2 mt-1 pl-[2.625rem] text-[15px] italic leading-snug text-ink-2">{level.description}</p>}
                  <ol className="mt-2 pl-[2.625rem]">
                    {level.lessons.map((lesson) => {
                      const read = completed.has(lesson.id);
                      return (
                        <li key={lesson.id}>
                          <Link to={lessonPath(moduleId, lesson.id)} className="row-link grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 py-2">
                            <span className={`row-title text-[16px] leading-snug ${read ? 'text-ink-2' : 'text-ink'}`}>
                              {lesson.title}
                              {read && <span className="sr-only"> (read)</span>}
                            </span>
                            <span className="whitespace-nowrap text-[14px] italic tabular-nums text-ink-2">{read ? 'read' : `${lesson.duration} min`}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

function BackToLibrary() {
  return (
    <Link to="/" className="group -ml-2 inline-flex min-h-11 items-center gap-1 px-2 font-sans text-[14px] text-ink-2 transition-colors hover:text-ink">
      <ChevronLeft size={17} aria-hidden className="transition-transform duration-150 group-hover:-translate-x-0.5" />
      Library
    </Link>
  );
}
