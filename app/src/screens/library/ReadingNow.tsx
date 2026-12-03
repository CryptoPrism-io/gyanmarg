import { Link } from 'react-router-dom';
import { completedIn, isReadable, lessonIdsOf, lessonPath, locate, moduleById } from '@/lib/catalog';
import { useProgress } from '@/state/progress';
import { percentRead } from './model';
import { Cover, ProgressBar } from './parts';

const MAX_RECENT = 3;

/** The book open now, large, with a Continue button, then the few books opened before it. */
export function ReadingNow({ completed }: { completed: ReadonlySet<string> }) {
  const lastRead = useProgress((s) => s.lastRead);
  const sessions = useProgress((s) => s.readingLog.sessions);
  const place = lastRead && isReadable(lastRead.moduleId) ? locate(lastRead.moduleId, lastRead.lessonId) : null;
  if (!lastRead || !place) return null;

  const module = moduleById.get(lastRead.moduleId)!;
  const ids = lessonIdsOf(module.id);
  const book = { done: completedIn(module.id, completed), total: ids.length };

  const recent: { moduleId: string; lessonId: string }[] = [];
  for (let i = sessions.length - 1; i >= 0 && recent.length < MAX_RECENT; i--) {
    const { moduleId, lessonId } = sessions[i];
    if (moduleId !== module.id && isReadable(moduleId) && !recent.some((r) => r.moduleId === moduleId)) recent.push({ moduleId, lessonId });
  }

  return (
    <section aria-labelledby="reading-now-heading" data-testid="reading-now">
      <h2 id="reading-now-heading" className="font-sans text-[12.5px] font-normal text-ink-2">
        Reading now
      </h2>
      <div className="mt-3 flex items-end gap-4 md:gap-6">
        <Link to={lessonPath(module.id, place.lesson.id)} tabIndex={-1} aria-hidden className="w-[120px] shrink-0 md:w-[150px]">
          <Cover moduleId={module.id} className="plate-hero" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-[21px] font-medium leading-tight text-ink md:text-[24px]">{module.title}</p>
          <p className="mt-1 text-[16px] italic leading-snug text-ink-2">{place.lesson.title}</p>
          <p className="mt-2 font-sans text-[13px] text-ink-2">
            Lesson {ids.indexOf(place.lesson.id) + 1} of {ids.length}, {percentRead(book)}% read
          </p>
          <ProgressBar book={book} className="mt-2 max-w-[16rem]" />
          <Link to={lessonPath(module.id, place.lesson.id)} data-testid="continue" className="btn mt-4">
            Continue<span className="sr-only"> {module.title}</span>
          </Link>
        </div>
      </div>

      {recent.length > 0 && (
        <>
          <h3 className="mt-6 font-sans text-[12.5px] font-normal text-ink-2">Recently opened</h3>
          <ul className="mt-2 flex gap-4">
            {recent.map((r) => {
              const m = moduleById.get(r.moduleId)!;
              const b = { done: completedIn(m.id, completed), total: lessonIdsOf(m.id).length };
              return (
                <li key={m.id} className="w-[92px]">
                  <Link to={lessonPath(m.id, locate(m.id, r.lessonId) ? r.lessonId : lessonIdsOf(m.id)[0])} data-testid="recent-book" className="group block">
                    <Cover moduleId={m.id} className="w-full" />
                    <span className="mt-2 block text-[14px] leading-snug text-ink group-hover:underline group-hover:decoration-accent group-hover:underline-offset-4">{m.title}</span>
                    <span className="block font-sans text-[12.5px] text-ink-2">{b.done ? `${percentRead(b)}% read` : 'Opened'}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
