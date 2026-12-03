import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { useShell } from '@/app/Shell';
import { completedIn, isReadable, lessonIdsOf, lessonPath, locate, modulePath, moduleById, shelves } from '@/lib/catalog';
import { getModuleImage } from '@/lib/moduleImages';
import { useProgress } from '@/state/progress';
import type { ModuleMeta } from '@/data/modules-meta';

function ContinueRow({ completed }: { completed: ReadonlySet<string> }) {
  const lastRead = useProgress((s) => s.lastRead);
  const place = lastRead && isReadable(lastRead.moduleId) ? locate(lastRead.moduleId, lastRead.lessonId) : null;
  if (!lastRead || !place) return null;
  const module = moduleById.get(lastRead.moduleId)!;
  const done = completedIn(module.id, completed);
  const total = lessonIdsOf(module.id).length;

  return (
    <section aria-labelledby="continue-heading" className="mb-12">
      <h2 id="continue-heading" className="mb-3 text-sm text-[var(--color-text-muted)]">Continue reading</h2>
      <Link
        to={lessonPath(module.id, place.lesson.id)}
        data-testid="continue"
        className="group flex items-stretch overflow-hidden rounded-lg border border-white/[0.08] bg-elevated transition-colors hover:border-[var(--color-border-accent)]"
      >
        <img src={getModuleImage(module.id)} alt="" width={160} height={160} decoding="async" className="w-24 shrink-0 object-cover sm:w-40" />
        <span className="flex min-w-0 flex-1 flex-col justify-center gap-1 px-4 py-4 sm:px-6">
          <span className="truncate text-sm text-[var(--color-accent)]">{module.title}</span>
          <span className="line-clamp-2 font-serif text-xl leading-snug text-text-primary sm:text-2xl">{place.lesson.title}</span>
          <span className="text-xs tabular-nums text-[var(--color-text-muted)]">
            {done} of {total} lessons read
          </span>
        </span>
        <span className="hidden items-center pr-6 text-[var(--color-accent)] sm:flex">
          <ArrowRight size={22} aria-hidden className="transition-transform group-hover:translate-x-1 motion-reduce:transition-none" />
        </span>
      </Link>
    </section>
  );
}

function ModuleTile({ module, completed }: { module: ModuleMeta; completed: ReadonlySet<string> }) {
  const total = lessonIdsOf(module.id).length;
  const done = completedIn(module.id, completed);
  return (
    <li>
      <Link to={modulePath(module.id)} className="group block rounded-lg focus-visible:outline-offset-4">
        <span className="relative block aspect-[4/3] overflow-hidden rounded-lg bg-elevated">
          <img
            src={getModuleImage(module.id)}
            alt=""
            loading="lazy"
            decoding="async"
            width={400}
            height={300}
            className="h-full w-full object-cover opacity-90 transition-[opacity,transform] duration-300 group-hover:scale-[1.03] group-hover:opacity-100 motion-reduce:transition-none"
          />
          {done > 0 && (
            <span className="absolute inset-x-0 bottom-0 h-[3px] bg-black/40">
              <span className="block h-full bg-[var(--color-accent)]" style={{ width: `${(done / total) * 100}%` }} />
            </span>
          )}
        </span>
        <span className="mt-2.5 block font-serif text-[17px] leading-snug text-text-primary group-hover:text-[var(--color-accent-bright)]">{module.title}</span>
        <span className="mt-0.5 block text-xs tabular-nums text-[var(--color-text-muted)]">
          {done > 0 ? `${done} of ${total} read` : `${total} lessons`}
        </span>
      </Link>
    </li>
  );
}

export function Library() {
  const { openSearch } = useShell();
  const completedList = useProgress((s) => s.completed);
  const completed = useMemo(() => new Set(completedList), [completedList]);
  const readableShelves = useMemo(
    () => shelves.map((s) => ({ ...s, modules: s.modules.filter((m) => isReadable(m.id)) })).filter((s) => s.modules.length > 0),
    [],
  );
  const moduleCount = new Set(readableShelves.flatMap((s) => s.modules.map((m) => m.id))).size;

  return (
    <div className="mx-auto w-full max-w-6xl px-5 pb-24 pt-8 md:px-8 md:pt-12">
      <header className="mb-8 md:mb-10">
        <h1 className="font-serif text-[2.25rem] font-medium leading-tight tracking-tight text-text-primary md:text-5xl">Library</h1>
        <p className="mt-2 text-[15px] text-[var(--color-text-muted)]">{moduleCount} modules. Every lesson is open.</p>
        <button
          type="button"
          onClick={openSearch}
          className="mt-6 flex h-12 w-full max-w-xl items-center gap-3 rounded-lg border border-white/[0.09] bg-elevated px-4 text-left text-[15px] text-[var(--color-text-muted)] transition-colors hover:border-white/20"
        >
          <Search size={18} aria-hidden />
          <span className="flex-1">Search lessons and modules</span>
          <kbd className="hidden rounded border border-white/10 px-1.5 py-0.5 font-mono text-[11px] md:inline">Ctrl K</kbd>
        </button>
      </header>

      <ContinueRow completed={completed} />

      {readableShelves.map((shelf) => (
        <section key={shelf.category.id} aria-labelledby={`shelf-${shelf.category.id}`} className="mb-12">
          <div className="mb-4 flex items-baseline justify-between gap-4 border-b border-white/[0.07] pb-2">
            <h2 id={`shelf-${shelf.category.id}`} className="font-display text-sm font-semibold uppercase tracking-[0.12em] text-[var(--color-text-secondary)]">
              {shelf.category.name}
            </h2>
            <span className="text-xs tabular-nums text-[var(--color-text-muted)]">{shelf.modules.length}</span>
          </div>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-6">
            {shelf.modules.map((m) => (
              <ModuleTile key={m.id} module={m} completed={completed} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
