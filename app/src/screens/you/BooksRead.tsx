import { useMemo } from 'react';
import { lessonFacts } from '@/lib/insights/lessons';
import { booksAt } from '@/lib/lessonBooks';
import { useProgress } from '@/state/progress';
import { Heading } from './parts';

/** Same book under two spellings ("Intelligent Investor", "The Intelligent Investor") counts once. */
const bookKey = (title: string) => title.toLowerCase().replace(/^the /, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** Every book a finished lesson names, with how many finished lessons name it, most first. */
function booksReadFrom(completed: readonly string[]): { title: string; lessons: number }[] {
  const tally = new Map<string, { title: string; lessons: number }>();
  for (const id of completed) {
    const facts = lessonFacts(id);
    if (!facts) continue;
    for (const title of booksAt(facts.moduleId, facts.position)) {
      const entry = tally.get(bookKey(title)) ?? { title, lessons: 0 };
      entry.lessons++;
      tally.set(bookKey(title), entry);
    }
  }
  return [...tally.values()].sort((a, b) => b.lessons - a.lessons || a.title.localeCompare(b.title));
}

export function BooksRead() {
  const completed = useProgress((s) => s.completed);
  const books = useMemo(() => booksReadFrom(completed), [completed]);
  if (books.length === 0) return null;
  return (
    <>
      <Heading note={books.length === 1 ? 'one book' : `${books.length} books`}>Books you have read from</Heading>
      <ul className="m-0 list-none p-0" data-testid="you-books">
        {books.map((b) => (
          <li key={b.title} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 border-b border-rule py-2 text-[16px]">
            <cite className="truncate text-ink">{b.title}</cite>
            <span className="italic tabular-nums text-ink-2">{b.lessons === 1 ? '1 lesson' : `${b.lessons} lessons`}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
