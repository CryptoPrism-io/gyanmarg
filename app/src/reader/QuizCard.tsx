import { useState } from 'react';
import { Check, X } from 'lucide-react';
import type { Quiz } from '@/lib/quizzes';
import { parseInline } from './Markdown';

/** A quick check. Answering shows the explanation in place; it never holds the reader back and costs no XP. */
export function QuizCard({ quiz, onAnswer }: { quiz: Quiz; onAnswer?: () => void }) {
  const [picked, setPicked] = useState<number | null>(null);
  const answered = picked !== null;

  return (
    <div className="py-2" data-testid="quiz">
      <p className="mb-2 text-sm text-[var(--color-accent)]">Quick check</p>
      <p className="font-serif text-[calc(1.375rem*var(--reader-scale))] leading-[1.3] text-text-primary">{parseInline(quiz.question)}</p>
      <div className="mt-5 flex flex-col gap-2">
        {quiz.options.map((option, i) => {
          const right = answered && i === quiz.correct;
          const wrong = answered && i === picked && i !== quiz.correct;
          return (
            <button
              key={i}
              type="button"
              disabled={answered}
              aria-pressed={i === picked}
              onClick={() => {
                setPicked(i);
                onAnswer?.();
              }}
              className={`flex min-h-12 items-center justify-between gap-3 rounded-lg border px-4 py-2.5 text-left text-[calc(0.9375rem*var(--reader-scale))] leading-snug transition-colors motion-reduce:transition-none ${
                right ? 'border-[var(--color-sage)] text-text-primary'
                : wrong ? 'border-[#FFB4AB] text-text-primary'
                : answered ? 'border-white/[0.07] text-[var(--color-text-muted)]'
                : 'border-white/[0.12] text-[var(--color-text-secondary)] hover:border-[var(--color-border-accent)] hover:text-text-primary'
              }`}
            >
              <span>{parseInline(option)}</span>
              {right && <Check size={18} className="shrink-0 text-[var(--color-sage)]" aria-label="Right answer" />}
              {wrong && <X size={18} className="shrink-0 text-[#FFB4AB]" aria-label="Your answer" />}
            </button>
          );
        })}
      </div>
      <div aria-live="polite" className="mt-4 min-h-6 text-[calc(0.9375rem*var(--reader-scale))] leading-relaxed text-[var(--color-text-secondary)]" data-testid="quiz-feedback">
        {answered && (
          <p>
            <span className="font-medium text-text-primary">{picked === quiz.correct ? 'Right.' : 'Not quite.'}</span> {quiz.explanation}
          </p>
        )}
      </div>
    </div>
  );
}
