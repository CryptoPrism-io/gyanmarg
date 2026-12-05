import { Fragment } from 'react';
import { bookCount, booksOfLesson, lessonsPerBook, moduleBooks } from '@/lib/lessonBooks';

/** Book titles in italics, as a sentence: "A", "A and B", "A, B and C". */
export function Titles({ books }: { books: string[] }) {
  return (
    <>
      {books.map((book, i) => (
        <Fragment key={book}>
          {i > 0 && (i === books.length - 1 ? ' and ' : ', ')}
          <cite className="italic">{book}</cite>
        </Fragment>
      ))}
    </>
  );
}

/** The line under a lesson's title: the books its text names, or else how many books the module draws on. */
export function DrawsOn({ moduleId, lessonId, className = '' }: { moduleId: string; lessonId: string; className?: string }) {
  const books = booksOfLesson(moduleId, lessonId);
  const all = moduleBooks(moduleId);
  if (all.length === 0) return null;
  return (
    <p data-testid="draws-on" className={`not-italic text-ink-2 ${className}`}>
      {books.length > 0 ? (
        <>
          Draws on <Titles books={books} />
        </>
      ) : (
        `This module draws on ${bookCount(all.length)}`
      )}
    </p>
  );
}

/** The module's books on its title page, each with how many lessons name it. */
export function DrawnFrom({ moduleId }: { moduleId: string }) {
  const books = moduleBooks(moduleId);
  if (books.length === 0) return null;
  const counts = lessonsPerBook(moduleId);
  return (
    <section aria-labelledby="drawn-from" data-testid="drawn-from" className="border-b border-rule py-7">
      <h2 id="drawn-from" className="text-[15px] font-medium italic text-ink-2">
        Inspired by {bookCount(books.length)}
      </h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {books.map((book, i) => (
          <li key={book} className="inline-flex min-h-9 items-baseline gap-2 rounded-full border border-rule px-3.5 py-1.5 text-[16px] leading-snug text-ink">
            <cite>{book}</cite>
            {counts[i] > 0 && <span className="text-[13px] tabular-nums text-ink-2">{counts[i] === 1 ? '1 lesson' : `${counts[i]} lessons`}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}
