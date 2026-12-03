import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '@/app/theme';
import { completedIn, isReadable, lessonIdsOf, lessonPath, levelsOf, locate, modulePath, moduleById, shelves } from '@/lib/catalog';
import { coverPlate } from '@/lib/plates';
import { useProgress } from '@/state/progress';
import type { ModuleMeta } from '@/data/modules-meta';
import loaderFacts from '@/data/loader-facts.generated.json';

function ContinueRow({ completed }: { completed: ReadonlySet<string> }) {
  const theme = useTheme();
  const lastRead = useProgress((s) => s.lastRead);
  const place = lastRead && isReadable(lastRead.moduleId) ? locate(lastRead.moduleId, lastRead.lessonId) : null;
  if (!lastRead || !place) return null;
  const module = moduleById.get(lastRead.moduleId)!;
  const ids = lessonIdsOf(module.id);
  const done = completedIn(module.id, completed);

  return (
    <section aria-labelledby="continue-heading" className="border-b border-rule">
      <Link to={lessonPath(module.id, place.lesson.id)} data-testid="continue" className="row-link flex items-center gap-4 py-4">
        <span className="plate w-[52px] shrink-0" style={{ outlineOffset: 2 }}>
          <img src={coverPlate(module.id, theme)} alt="" width={52} height={65} decoding="async" />
        </span>
        <span className="min-w-0">
          <span id="continue-heading" className="block font-sans text-[12.5px] text-ink-2">Continue reading</span>
          <span className="row-title block text-[18px] font-medium leading-snug text-ink">{place.lesson.title}</span>
          <span className="block text-[15px] italic text-ink-2">
            {module.title}, lesson {ids.indexOf(place.lesson.id) + 1} of {ids.length}
            {done > 0 && `, ${done} read`}
          </span>
        </span>
      </Link>
    </section>
  );
}

/** A cloth spine: width follows the module's lesson count, height its number of levels. */
function Spine({ module, cloth, completed, onShow }: { module: ModuleMeta; cloth: number; completed: ReadonlySet<string>; onShow: () => void }) {
  const total = lessonIdsOf(module.id).length;
  const done = completedIn(module.id, completed);
  const width = Math.round(28 + total * 0.2);
  const height = Math.round(196 + levelsOf(module.id).length * 5);
  return (
    <li className="shrink-0 snap-start">
      <Link
        to={modulePath(module.id)}
        className="spine"
        style={{ width, height, '--cloth': `var(--pm-cloth-${cloth})` } as React.CSSProperties}
        onMouseEnter={onShow}
        onFocus={onShow}
      >
        <span className="spine-title">{module.title}</span>
        <span className="text-[12px] italic tabular-nums">
          <span className="sr-only">, </span>
          {total}
          <span className="sr-only"> lessons{done ? `, ${done} read` : ''}</span>
        </span>
        {done > 0 && <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] origin-left bg-accent" style={{ transform: `scaleX(${done / total})` }} />}
      </Link>
    </li>
  );
}

type Quote = { text: string; by: string; moduleId: string };
const quotes = (loaderFacts as { kind: string; text: string; by?: string; moduleId: string }[]).filter(
  (f): f is Quote & { kind: string } => f.kind === 'quote' && !!f.by,
);

/** One quote per calendar day, the same for every reader, from the lessons' own quotes. */
function QuoteOfTheDay() {
  // Local calendar day number, read once when the Library opens.
  const [day] = useState(() => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60_000) / 86_400_000));
  const quote = quotes[day % quotes.length];
  if (!quote) return null;
  const from = moduleById.get(quote.moduleId);
  return (
    <figure data-testid="quote-of-the-day" className="mt-6 max-w-md md:mt-1 md:text-right">
      <figcaption className="font-sans text-[12.5px] text-ink-2">Quote of the day</figcaption>
      <blockquote className="mt-1.5 text-[19px] italic leading-snug text-ink md:text-[21px]">“{quote.text}”</blockquote>
      <p className="mt-2 text-[15px] text-ink-2">
        {quote.by}
        {from && isReadable(from.id) && (
          <>
            {', from '}
            <Link to={modulePath(from.id)} className="text-accent underline-offset-4 hover:underline">
              {from.title}
            </Link>
          </>
        )}
      </p>
    </figure>
  );
}

type ShelfData = (typeof shelves)[number];

/** One shelf of spines, with the hovered or focused book shown face-out beside it. */
function Shelf({ shelf, cloth, completed }: { shelf: ShelfData; cloth: number; completed: ReadonlySet<string> }) {
  const theme = useTheme();
  const [shown, setShown] = useState(shelf.modules[0]);
  return (
    <section aria-labelledby={`shelf-${shelf.category.id}`} className="pt-7">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id={`shelf-${shelf.category.id}`} className="text-[19px] font-medium text-ink">
          {shelf.category.name}
        </h2>
        <span className="whitespace-nowrap text-[15px] italic text-accent">
          {shelf.modules.length} {shelf.modules.length === 1 ? 'book' : 'books'}
        </span>
      </div>
      <div className="flex items-end gap-4 border-b-[3px] border-rule md:gap-5">
        <ul className="-mx-5 flex min-w-0 flex-1 snap-x snap-proximity items-end gap-[3px] overflow-x-auto px-5 pt-3 md:mx-0 md:px-0">
          {shelf.modules.map((m) => (
            <Spine key={m.id} module={m} cloth={cloth} completed={completed} onShow={() => setShown(m)} />
          ))}
        </ul>
        <Link
          to={modulePath(shown.id)}
          tabIndex={-1}
          aria-hidden
          data-testid="face-out"
          className="face-out hidden w-[150px] shrink-0 pb-1 md:block"
        >
          <span className="plate plate-hero block">
            <img key={shown.id} src={coverPlate(shown.id, theme)} alt="" width={150} height={188} decoding="async" className="face-out-img block h-auto w-full" />
          </span>
          <span className="mt-1.5 block truncate text-[13px] italic text-ink-2">{shown.title}</span>
        </Link>
      </div>
    </section>
  );
}

export function Library() {
  const completedList = useProgress((s) => s.completed);
  const completed = useMemo(() => new Set(completedList), [completedList]);
  const readableShelves = useMemo(
    () => shelves.map((s) => ({ ...s, modules: s.modules.filter((m) => isReadable(m.id)) })).filter((s) => s.modules.length > 0),
    [],
  );
  const moduleIds = [...new Set(readableShelves.flatMap((s) => s.modules.map((m) => m.id)))];
  const lessonCount = moduleIds.reduce((n, id) => n + lessonIdsOf(id).length, 0);

  return (
    <div className="mx-auto w-full max-w-6xl px-5 pb-24 pt-7 md:px-8 md:pt-12">
      <header className="border-b border-rule pb-5 md:flex md:items-start md:justify-between md:gap-12">
        <div>
          <h1 className="text-[2rem] font-normal leading-[1.08] tracking-[-0.01em] text-ink md:text-[2.75rem]">The library</h1>
          <p className="mt-2 text-[16px] text-ink-2">
            {moduleIds.length} modules on {readableShelves.length} shelves. {lessonCount.toLocaleString()} lessons, read your way.
          </p>
        </div>
        <QuoteOfTheDay />
      </header>

      <ContinueRow completed={completed} />

      <div className="md:grid md:grid-cols-2 md:gap-x-12">
        {readableShelves.map((shelf, i) => (
          <Shelf key={shelf.category.id} shelf={shelf} cloth={(i % 5) + 1} completed={completed} />
        ))}
      </div>
    </div>
  );
}
