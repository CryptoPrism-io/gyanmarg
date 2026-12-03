import { Link } from 'react-router-dom';
import { useTheme } from '@/app/theme';
import { lessonPath, levelName, locate, moduleById } from '@/lib/catalog';
import { levelPlate } from '@/lib/levelPlates';
import type { PathwayLesson } from '@/types';

/** The left-hand page of the desktop spread: where this lesson sits, its level's plate, and the level's contents. */
export function Verso({ moduleId, lesson, folio }: { moduleId: string; lesson: PathwayLesson; folio: string }) {
  const theme = useTheme();
  const place = locate(moduleId, lesson.id);
  if (!place) return null;
  return (
    <aside aria-label="This level" className="flex min-h-0 flex-col overflow-hidden border border-rule bg-surface px-9 pb-5 pt-6">
      <p className="flex justify-between gap-4 pb-4 text-[13px] italic text-ink-2">
        <span>{moduleById.get(moduleId)?.title}</span>
        <span>Level {place.levelIndex + 1}</span>
      </p>
      <span className="plate plate-hero w-full shrink-0" style={{ aspectRatio: '3 / 2' }}>
        <img src={levelPlate(place.level.id, moduleId, theme)} alt="" width={480} height={320} decoding="async" />
      </span>
      <p className="mt-5 text-[20px] font-medium leading-tight text-head">{levelName(place.level)}</p>
      <ol className="mt-3 min-h-0 flex-1 overflow-y-auto text-[14.5px] leading-snug">
        {place.level.lessons.map((l, i) => (
          <li key={l.id}>
            <Link
              to={lessonPath(moduleId, l.id)}
              aria-current={l.id === lesson.id ? 'page' : undefined}
              className={`row-link grid min-h-11 grid-cols-[1.5rem_minmax(0,1fr)] items-baseline gap-1 border-b border-rule py-2 ${l.id === lesson.id ? 'text-ink' : 'text-ink-2'}`}
            >
              <span className={`italic tabular-nums ${l.id === lesson.id ? 'text-accent' : ''}`}>{i + 1}</span>
              <span className="row-title">{l.title}</span>
            </Link>
          </li>
        ))}
      </ol>
      <p className="pt-3 text-center text-[13px] italic tabular-nums text-ink-2">{folio}</p>
    </aside>
  );
}
