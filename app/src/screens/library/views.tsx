import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '@/app/theme';
import { levelsOf, modulePath } from '@/lib/catalog';
import { coverPlate } from '@/lib/plates';
import { headingId, progressLabel, type Book, type Collection } from './model';
import { BookMeta, CollectionHeading, Cover } from './parts';

export type ViewProps = { collections: Collection[] };

const titleClass = 'row-title block font-medium leading-snug text-ink';

/** Contents list: one row per book with a small cover, title and progress. */
export function ListView({ collections }: ViewProps) {
  return (
    <div className="md:grid md:grid-cols-2 md:gap-x-12">
      {collections.map((c) => (
        <section key={c.id} aria-labelledby={headingId(c)} className="pt-7">
          <CollectionHeading collection={c} className="mb-0 border-b border-ink/60 pb-2" />
          <ol>
            {c.books.map((b, i) => (
              <li key={b.module.id}>
                <Link to={modulePath(b.module.id)} data-book className="row-link flex min-h-[64px] items-center gap-3 border-b border-rule py-2.5">
                  <span aria-hidden className="w-6 shrink-0 text-[13px] italic tabular-nums text-ink-2">
                    {i + 1}
                  </span>
                  <Cover moduleId={b.module.id} className="w-10 shrink-0" />
                  <span className="min-w-0 flex-1 pl-1">
                    <span data-book-title className={`${titleClass} text-[17px]`}>
                      {b.module.title}
                    </span>
                    <BookMeta book={b} />
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

function CoverCard({ book }: { book: Book }) {
  return (
    <Link to={modulePath(book.module.id)} data-book className="group block">
      <Cover moduleId={book.module.id} className="w-full transition-transform duration-150 ease-folio motion-safe:group-hover:-translate-y-1" />
      <span data-book-title className={`${titleClass} mt-2.5 text-[15px] group-hover:underline group-hover:decoration-accent group-hover:underline-offset-4`}>
        {book.module.title}
      </span>
      <BookMeta book={book} />
    </Link>
  );
}

/** Covers with titles, a full grid per collection. */
export function GridView({ collections }: ViewProps) {
  return (
    <>
      {collections.map((c) => (
        <section key={c.id} aria-labelledby={headingId(c)} className="pt-8">
          <CollectionHeading collection={c} />
          <ul className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
            {c.books.map((b) => (
              <li key={b.module.id}>
                <CoverCard book={b} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

/** One carousel per collection; "See all" lays the collection out as a grid instead. */
function Carousel({ collection }: { collection: Collection }) {
  const [open, setOpen] = useState(false);
  const n = collection.books.length;
  return (
    <section aria-labelledby={headingId(collection)} className="pt-8">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 id={headingId(collection)} className="text-[19px] font-medium text-head">
          {collection.name}
        </h2>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="-mr-2 inline-flex min-h-11 items-center whitespace-nowrap px-2 text-[15px] italic text-accent hover:underline hover:underline-offset-4"
        >
          {open ? 'Show as a shelf' : `See all ${n}`}
          <span className="sr-only"> in {collection.name}</span>
        </button>
      </div>
      <ul
        className={
          open
            ? 'grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6'
            : '-mx-5 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-2 pt-1 md:mx-0 md:scroll-px-0 md:px-0'
        }
      >
        {collection.books.map((b) => (
          <li key={b.module.id} className={open ? '' : 'w-[148px] shrink-0 snap-start md:w-[168px]'}>
            <CoverCard book={b} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ShelvesView({ collections }: ViewProps) {
  return (
    <>
      {collections.map((c) => (
        <Carousel key={c.id} collection={c} />
      ))}
    </>
  );
}

const cloth = (n: number) => ({ '--cloth': `var(--pm-cloth-${n})` }) as CSSProperties;

/** Books lying flat in their cloth, longest at full width, with horizontal titles. */
export function StackView({ collections }: ViewProps) {
  return (
    <div className="md:grid md:grid-cols-2 md:gap-x-12">
      {collections.map((c) => (
        <section key={c.id} aria-labelledby={headingId(c)} className="pt-8">
          <CollectionHeading collection={c} />
          <ul className="flex flex-col items-start gap-[3px] border-b-[3px] border-rule pb-1.5" style={cloth(c.cloth)}>
            {c.books.map((b, i) => (
              <li key={b.module.id} className="w-full" style={{ paddingLeft: ((i * 7) % 4) * 4 }}>
                <Link
                  to={modulePath(b.module.id)}
                  data-book
                  className="relative flex min-h-11 items-center gap-3 rounded-[2px] bg-[var(--cloth)] px-4 py-2 text-cloth-text shadow-[inset_0_-2px_0_rgba(0,0,0,0.18)] transition-transform duration-150 ease-folio motion-safe:hover:translate-x-1"
                  style={{ width: `${Math.min(100, Math.round(72 + (28 * b.total) / 146))}%` }}
                >
                  <span aria-hidden className="absolute inset-y-[7px] left-1.5 w-px bg-cloth-text/50" />
                  <span aria-hidden className="absolute inset-y-[7px] right-1.5 w-px bg-cloth-text/50" />
                  <span data-book-title className="min-w-0 flex-1 text-[15px] font-medium leading-snug">
                    {b.module.title}
                  </span>
                  <span className="whitespace-nowrap text-[13px] italic tabular-nums">
                    <span aria-hidden>{b.done ? `${b.done}/${b.total}` : b.total}</span>
                    <span className="sr-only">, {progressLabel(b)}</span>
                  </span>
                  {b.done > 0 && (
                    <span aria-hidden className="absolute inset-x-4 bottom-1 h-[2px] bg-cloth-text/20">
                      <span className="block h-full origin-left bg-cloth-text" style={{ transform: `scaleX(${b.done / b.total})` }} />
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** A cloth spine, at least 44px wide: width follows the module's lesson count, height its number of levels; long titles make it taller. */
function Spine({ book, onShow }: { book: Book; onShow: () => void }) {
  const { module, total, done } = book;
  return (
    <li className="shrink-0 snap-start">
      <Link
        to={modulePath(module.id)}
        data-book
        className="spine"
        style={{ width: Math.round(44 + Math.max(0, total - 15) * 0.12), minHeight: Math.round(196 + levelsOf(module.id).length * 5) }}
        onMouseEnter={onShow}
        onFocus={onShow}
      >
        <span data-book-title className="spine-title [max-height:none]">
          {module.title}
        </span>
        <span className="mt-3 text-[12px] italic tabular-nums">
          <span className="sr-only">, </span>
          {total}
          <span className="sr-only"> lessons{done ? `, ${done} read` : ''}</span>
        </span>
        {done > 0 && <span aria-hidden className="absolute inset-x-0 bottom-0 h-[3px] origin-left bg-accent" style={{ transform: `scaleX(${done / total})` }} />}
      </Link>
    </li>
  );
}

/** One shelf of spines, with the hovered or focused book shown face-out beside it. */
function SpineShelf({ collection }: { collection: Collection }) {
  const theme = useTheme();
  const [shown, setShown] = useState(collection.books[0].module);
  return (
    <section aria-labelledby={headingId(collection)} className="pt-7">
      <CollectionHeading collection={collection} />
      <div className="flex items-end gap-4 border-b-[3px] border-rule md:gap-5" style={cloth(collection.cloth)}>
        <ul className="-mx-5 flex min-w-0 flex-1 snap-x snap-proximity items-end gap-[3px] overflow-x-auto px-5 pt-3 md:mx-0 md:px-0">
          {collection.books.map((b) => (
            <Spine key={b.module.id} book={b} onShow={() => setShown(b.module)} />
          ))}
        </ul>
        <Link to={modulePath(shown.id)} tabIndex={-1} aria-hidden data-testid="face-out" className="face-out hidden w-[150px] shrink-0 pb-1 md:block">
          <span className="plate plate-hero block">
            <img key={shown.id} src={coverPlate(shown.id, theme)} alt="" width={150} height={188} decoding="async" className="face-out-img block h-auto w-full" />
          </span>
          <span className="mt-1.5 block text-[13px] italic leading-snug text-ink-2">{shown.title}</span>
        </Link>
      </div>
    </section>
  );
}

export function SpinesView({ collections }: ViewProps) {
  return (
    <div className="md:grid md:grid-cols-2 md:gap-x-12">
      {collections.map((c) => (
        <SpineShelf key={c.id} collection={c} />
      ))}
    </div>
  );
}
