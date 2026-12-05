import { Link } from 'react-router-dom';
import { STARTER, lessonPath, lessonSummary, moduleById } from '@/lib/catalog';
import { libraryCounts } from './model';

/**
 * The opening a new visitor sees above the shelves: what Polymind is, in one line, and one short lesson to start
 * with. Title and minutes come from the titles index, so a rename cannot make it say something untrue; if the
 * starter lesson is gone the block is not shown at all.
 */
export function FirstVisit() {
  const starter = lessonSummary(STARTER.moduleId, STARTER.lessonId);
  if (!starter) return null;
  const module = moduleById.get(starter.moduleId);
  return (
    <section aria-labelledby="first-visit-heading" data-testid="first-visit" className="mb-7 border-b border-rule pb-6 md:mb-10 md:pb-8">
      <h2 id="first-visit-heading" className="max-w-[22ch] text-balance text-[1.75rem] font-normal leading-[1.1] tracking-[-0.01em] text-head md:text-[2.75rem]">
        Big ideas, one short lesson at a time.
      </h2>
      <p className="mt-2 max-w-xl text-[16px] text-ink-2 md:text-[17px]">
        {libraryCounts.modules} modules and {libraryCounts.lessons.toLocaleString('en-US')} short lessons. Free to read, no sign-up.
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link to={lessonPath(starter.moduleId, starter.lessonId)} data-testid="first-visit-start" className="btn min-h-12">
          Start a {starter.minutes}-minute lesson
        </Link>
        <p className="m-0 text-[15px] italic text-ink-2">
          {starter.title}
          {module && <span className="not-italic">, from {module.title}</span>}
        </p>
      </div>
    </section>
  );
}
