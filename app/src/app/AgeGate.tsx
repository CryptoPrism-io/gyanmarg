import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { confirmAdult } from '@/lib/adult';

/** Shown in place of an adult module or one of its lessons until the reader confirms their age. */
export function AgeGate({ title }: { title: string }) {
  return (
    <div data-testid="age-gate" className="mx-auto w-full max-w-3xl px-5 pb-24 pt-[calc(1.5rem+env(safe-area-inset-top))] md:px-8">
      <Link to="/" className="group -ml-2 inline-flex min-h-11 items-center gap-1 px-2 font-sans text-[14px] text-ink-2 transition-colors hover:text-ink">
        <ChevronLeft size={17} aria-hidden className="transition-transform duration-150 group-hover:-translate-x-0.5" />
        Library
      </Link>
      <h1 className="mt-6 text-[2.5rem] font-normal leading-none tracking-[-0.02em] text-head">{title}</h1>
      <p className="mt-4 max-w-[52ch] text-ink">This module is written for adults. Please confirm your age to read it.</p>
      <p className="mt-2 max-w-[52ch] font-sans text-[14px] text-ink-2">Your answer stays on this device. We ask once.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" className="btn" onClick={confirmAdult} data-testid="age-gate-confirm">
          I am 18 or older
        </button>
        <Link to="/" className="btn-ghost" data-testid="age-gate-back">
          Back to the Library
        </Link>
      </div>
    </div>
  );
}
