import { useTheme } from '@/app/theme';
import { coverPlate } from '@/lib/plates';
import { headingId, percentRead, progressLabel, type Book, type Collection } from './model';

/** A cover plate at a fixed 4:5, fetched only when it nears the screen. */
export function Cover({ moduleId, className = '' }: { moduleId: string; className?: string }) {
  const theme = useTheme();
  return (
    <span className={`plate ${className}`}>
      <img src={coverPlate(moduleId, theme)} alt="" width={400} height={500} loading="lazy" decoding="async" />
    </span>
  );
}

export function ProgressBar({ book, className = '' }: { book: Pick<Book, 'done' | 'total'>; className?: string }) {
  if (book.done === 0) return null;
  return (
    <span aria-hidden className={`block h-[3px] overflow-hidden rounded-full bg-rule ${className}`}>
      <span className="block h-full origin-left bg-accent" style={{ transform: `scaleX(${percentRead(book) / 100})` }} />
    </span>
  );
}

export function BookMeta({ book }: { book: Book }) {
  return (
    <>
      <span className="mt-0.5 block font-sans text-[13px] text-ink-2">{progressLabel(book)}</span>
      <ProgressBar book={book} className="mt-1.5" />
    </>
  );
}

export function CollectionHeading({ collection, className = '' }: { collection: Collection; className?: string }) {
  const n = collection.books.length;
  return (
    <div className={`mb-3 flex items-baseline justify-between gap-3 ${className}`}>
      <h2 id={headingId(collection)} className="text-[19px] font-medium text-head">
        {collection.name}
      </h2>
      <span className="whitespace-nowrap text-[15px] italic text-accent">
        {n} {n === 1 ? 'book' : 'books'}
      </span>
    </div>
  );
}
