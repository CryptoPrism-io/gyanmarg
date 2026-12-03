import { completedIn, isReadable, lessonIdsOf, shelves } from '@/lib/catalog';
import type { ModuleMeta } from '@/data/modules-meta';
import type { LibraryViewChoice } from '@/state/migrate';

export type LibraryView = Exclude<LibraryViewChoice, 'auto'>;

export const VIEW_LABELS: Record<LibraryView, string> = {
  list: 'List',
  grid: 'Grid',
  shelves: 'Shelves',
  stack: 'Stack',
  spines: 'Spines',
};
export const VIEW_ORDER = Object.keys(VIEW_LABELS) as LibraryView[];
export const tabId = (v: LibraryView): string => `library-view-${v}`;

/** One readable module with the reader's progress through it. */
export interface Book {
  module: ModuleMeta;
  total: number;
  done: number;
}

/** A category of the catalogue, with the cloth colour its books are bound in. */
export interface Collection {
  id: string;
  name: string;
  cloth: number;
  books: Book[];
}

export const headingId = (c: Collection): string => `collection-${c.id}`;

export type Filter = 'all' | 'progress' | 'finished';

export const FILTERS: Record<Filter, { label: string; keep: (b: Book) => boolean; empty: string }> = {
  all: { label: 'All', keep: () => true, empty: '' },
  progress: {
    label: 'In progress',
    keep: (b) => b.done > 0 && b.done < b.total,
    empty: 'Nothing in progress yet. Open any book and read a lesson, and it waits for you here.',
  },
  finished: {
    label: 'Finished',
    keep: (b) => b.done === b.total,
    empty: 'No finished books yet. Read every lesson in a book and it lands here.',
  },
};
export const FILTER_ORDER = Object.keys(FILTERS) as Filter[];

const readableCollections = shelves
  .map((shelf, i) => ({ id: shelf.category.id, name: shelf.category.name, cloth: (i % 5) + 1, modules: shelf.modules.filter((m) => isReadable(m.id)) }))
  .filter((c) => c.modules.length > 0);

export const libraryCounts = {
  modules: readableCollections.reduce((n, c) => n + c.modules.length, 0),
  collections: readableCollections.length,
  lessons: readableCollections.reduce((n, c) => n + c.modules.reduce((k, m) => k + lessonIdsOf(m.id).length, 0), 0),
};

export function collectionsFor(completed: ReadonlySet<string>, filter: Filter): Collection[] {
  return readableCollections
    .map(({ modules, ...c }) => ({
      ...c,
      books: modules.map((module) => ({ module, total: lessonIdsOf(module.id).length, done: completedIn(module.id, completed) })).filter(FILTERS[filter].keep),
    }))
    .filter((c) => c.books.length > 0);
}

export const percentRead = (b: Pick<Book, 'done' | 'total'>): number => Math.round((b.done / b.total) * 100);

/** "80 lessons", "12 of 80 read", or "Finished". */
export const progressLabel = (b: Book): string =>
  b.done === 0 ? `${b.total} lessons` : b.done === b.total ? `Finished, ${b.total} lessons` : `${b.done} of ${b.total} read`;
