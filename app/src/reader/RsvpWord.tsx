import { pivotOf } from './rsvp';

/** One word in a fixed spot with its recognition point lit, or `idle` before reading starts. */
export function RsvpWord({ word, idle }: { word: string; idle?: string }) {
  const pivot = pivotOf(word);
  return (
    <div className="flex flex-col items-center justify-center">
      <div aria-hidden className="h-3 w-px bg-[var(--color-accent-dim)]" />
      <div
        className="grid w-full grid-cols-[1fr_auto_1fr] py-3 font-serif text-[calc(2.25rem*var(--reader-scale))] leading-none text-text-primary md:text-[calc(3rem*var(--reader-scale))]"
        aria-live="off"
        data-testid="rsvp-word"
      >
        {idle === undefined ? (
          <>
            <span className="whitespace-pre text-right">{word.slice(0, pivot)}</span>
            <span className="text-[var(--color-accent-bright)]">{word.charAt(pivot)}</span>
            <span className="whitespace-pre">{word.slice(pivot + 1)}</span>
          </>
        ) : (
          <span className="col-span-3 text-center text-[var(--color-text-muted)]">{idle}</span>
        )}
      </div>
      <div aria-hidden className="h-3 w-px bg-[var(--color-accent-dim)]" />
    </div>
  );
}
