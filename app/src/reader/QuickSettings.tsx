import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { Toggle } from '@/components/atoms/Toggle';
import { READER_LIMITS, READER_MODES, clamp, type ReaderPrefs } from '@/state/migrate';
import { usePrefs } from '@/state/prefs';
import { READER_MODE_INFO } from './layouts';

const NOTICE_MS = 1400;
const REVIEW_FROM_AUTO = 5;

/** The changes the sheet's buttons and the reader's shortcut keys make, so both always agree. */
function nudges(reader: ReaderPrefs) {
  const { fontScale, wpm } = READER_LIMITS;
  const review = reader.reviewSeconds === 'auto' ? null : reader.reviewSeconds;
  return {
    text: (dir: 1 | -1): Partial<ReaderPrefs> => ({ fontScale: Math.round(clamp(reader.fontScale + dir * fontScale.step, fontScale) * 100) / 100 }),
    wpm: (dir: 1 | -1): Partial<ReaderPrefs> => ({ wpm: clamp(reader.wpm + dir * wpm.step, wpm) }),
    review: (dir: 1 | -1): Partial<ReaderPrefs> => ({ reviewSeconds: review === null ? REVIEW_FROM_AUTO : clamp(review + dir, READER_LIMITS.reviewSeconds) }),
  };
}

const percent = (scale: number) => `${Math.round(scale * 100)}%`;

function Stepper({ label, value, onStep, atMin, atMax }: { label: string; value: string; onStep: (dir: 1 | -1) => void; atMin: boolean; atMax: boolean }) {
  const button = 'grid h-11 w-11 place-items-center rounded-full border border-white/12 text-text-primary transition-colors hover:border-[var(--color-border-accent)] disabled:opacity-30';
  return (
    <div className="flex items-center gap-1" role="group" aria-label={label}>
      <button type="button" aria-label={`Less ${label.toLowerCase()}`} disabled={atMin} onClick={() => onStep(-1)} className={button}>
        <Minus size={16} aria-hidden />
      </button>
      <span className="min-w-[4.5rem] text-center text-sm tabular-nums text-text-primary" aria-live="polite">{value}</span>
      <button type="button" aria-label={`More ${label.toLowerCase()}`} disabled={atMax} onClick={() => onStep(1)} className={button}>
        <Plus size={16} aria-hidden />
      </button>
    </div>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-[56px] items-center justify-between gap-4 py-1.5">
      <span>
        <span className="block text-[15px] text-text-primary">{label}</span>
        {hint && <span className="block text-xs text-[var(--color-text-muted)]">{hint}</span>}
      </span>
      {children}
    </div>
  );
}

const typing = (target: EventTarget | null) =>
  target instanceof HTMLElement && Boolean(target.closest('textarea, select, [contenteditable], input:not([type="radio"]):not([type="range"])'));

/**
 * The reader's "Aa" button and the sheet it opens: mode, text size, pace, auto-next and quiz checks, changed in place.
 * Keys: s opens and closes it, Esc closes, [ and ] change text size, - and = change the speed.
 */
export function QuickSettings({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const reader = usePrefs((s) => s.reader);
  const setReader = usePrefs((s) => s.setReader);
  const trigger = useRef<HTMLButtonElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const uses = READER_MODE_INFO[reader.mode].uses;
  const nudge = nudges(reader);

  const latest = useRef({ open, reader, uses, onOpenChange, setReader });
  useEffect(() => {
    latest.current = { open, reader, uses, onOpenChange, setReader };
  });

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  // Capture phase, so while the sheet is open no layout sees a key: the reader underneath holds still.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const { open, reader, uses, onOpenChange, setReader } = latest.current;
      const n = nudges(reader);
      const change = (patch: Partial<ReaderPrefs>, say: (r: ReaderPrefs) => string) => () => {
        setReader(patch);
        if (!open) setNotice(say({ ...reader, ...patch }));
      };
      const actions: Record<string, (() => void) | undefined> = {
        s: () => onOpenChange(!open),
        Escape: open ? () => onOpenChange(false) : undefined,
        '[': change(n.text(-1), (r) => `Text ${percent(r.fontScale)}`),
        ']': change(n.text(1), (r) => `Text ${percent(r.fontScale)}`),
        '-': uses.includes('wpm') ? change(n.wpm(-1), (r) => `${r.wpm} words a minute`) : undefined,
        '=': uses.includes('wpm') ? change(n.wpm(1), (r) => `${r.wpm} words a minute`) : undefined,
      };
      const action = actions[e.key];
      if (open && e.key === 'Tab') {
        trap(e);
        e.stopPropagation();
        return;
      }
      if (action && !typing(e.target)) {
        e.preventDefault();
        e.stopPropagation();
        action();
      } else if (open) e.stopPropagation();
    };
    const trap = (e: KeyboardEvent) => {
      const items = [...(sheet.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:checked') ?? [])];
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const inside = sheet.current?.contains(document.activeElement);
      if (!inside || (e.shiftKey && document.activeElement === first)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const wasOpen = useRef(false);
  useEffect(() => {
    if (open) sheet.current?.querySelector<HTMLElement>('input:checked')?.focus();
    else if (wasOpen.current) trigger.current?.focus();
    wasOpen.current = open;
  }, [open]);

  const set = (patch: Partial<ReaderPrefs>) => setReader(patch);
  const chip = 'flex min-h-11 items-center justify-center rounded-lg border px-2 py-1.5 text-center text-[13px] leading-tight transition-colors';

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-label="Reading settings"
        aria-haspopup="dialog"
        aria-expanded={open}
        title="Reading settings (s)"
        onClick={() => onOpenChange(!open)}
        className="absolute left-14 top-2 z-30 grid h-11 w-11 place-items-center rounded-full bg-base/70 font-serif text-[17px] text-[var(--color-text-secondary)] backdrop-blur-sm transition-colors hover:text-text-primary md:left-[4.25rem] md:top-5"
        data-testid="quick-settings"
      >
        Aa
      </button>
      <p aria-live="polite" className="pointer-events-none absolute left-[6.75rem] top-2 z-30 md:left-[7.5rem] md:top-5">
        {notice && !open && <span className="inline-flex h-11 items-center rounded-full bg-elevated/90 px-4 text-sm text-text-primary backdrop-blur-sm">{notice}</span>}
      </p>

      {open && (
        <div className="fixed inset-0 z-40">
          <button type="button" tabIndex={-1} aria-label="Close reading settings" onClick={() => onOpenChange(false)} className="absolute inset-0 cursor-default bg-black/45" />
          <div
            ref={sheet}
            role="dialog"
            aria-modal="true"
            aria-labelledby="quick-settings-title"
            className="absolute inset-x-0 bottom-0 mx-auto max-h-[85dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-b-0 border-white/10 bg-elevated px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 shadow-2xl"
            data-testid="quick-sheet"
          >
            <div className="flex items-center justify-between">
              <h2 id="quick-settings-title" className="font-serif text-xl text-text-primary">Reading</h2>
              <span className="ml-auto mr-2 hidden text-xs text-[var(--color-text-muted)] md:inline">s to close · [ ] text size{uses.includes('wpm') ? ' · - = speed' : ''}</span>
              <button type="button" aria-label="Close" onClick={() => onOpenChange(false)} className="-mr-2 grid h-11 w-11 place-items-center rounded-full text-[var(--color-text-muted)] hover:bg-white/[0.06] hover:text-text-primary">
                <X size={18} aria-hidden />
              </button>
            </div>

            <fieldset className="mt-1">
              <legend className="mb-2 text-sm text-[var(--color-text-muted)]">Mode</legend>
              <div className="grid grid-cols-3 gap-1.5">
                {READER_MODES.map((mode) => (
                  <label key={mode} className="cursor-pointer">
                    <input type="radio" name="quick-mode" value={mode} checked={reader.mode === mode} onChange={() => set({ mode })} className="peer sr-only" />
                    <span
                      className={`${chip} peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--color-accent)] ${
                        reader.mode === mode ? 'border-[var(--color-accent)] bg-[color-mix(in_srgb,var(--color-accent)_12%,transparent)] text-[var(--color-accent-bright)]' : 'border-white/[0.1] text-[var(--color-text-secondary)] hover:border-white/25'
                      }`}
                    >
                      {READER_MODE_INFO[mode].name}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="mt-3 divide-y divide-white/[0.06]">
              <Row label="Text size">
                <Stepper label="Text size" value={percent(reader.fontScale)} onStep={(d) => set(nudge.text(d))} atMin={reader.fontScale <= READER_LIMITS.fontScale.min} atMax={reader.fontScale >= READER_LIMITS.fontScale.max} />
              </Row>
              {uses.includes('wpm') && (
                <Row label="Speed" hint="Words a minute">
                  <Stepper label="Speed" value={`${reader.wpm} wpm`} onStep={(d) => set(nudge.wpm(d))} atMin={reader.wpm <= READER_LIMITS.wpm.min} atMax={reader.wpm >= READER_LIMITS.wpm.max} />
                </Row>
              )}
              {uses.includes('reviewSeconds') && (
                <Row label="Review time" hint="How long each card stays up">
                  <div className="flex items-center gap-1">
                    <button type="button" aria-pressed={reader.reviewSeconds === 'auto'} onClick={() => set({ reviewSeconds: 'auto' })} className={`min-h-11 rounded-full px-3 text-sm ${reader.reviewSeconds === 'auto' ? 'text-[var(--color-accent-bright)]' : 'text-[var(--color-text-muted)] hover:text-text-primary'}`}>
                      Auto
                    </button>
                    <Stepper
                      label="Review time"
                      value={reader.reviewSeconds === 'auto' ? 'By length' : `${reader.reviewSeconds} s`}
                      onStep={(d) => set(nudge.review(d))}
                      atMin={reader.reviewSeconds !== 'auto' && reader.reviewSeconds <= READER_LIMITS.reviewSeconds.min}
                      atMax={reader.reviewSeconds !== 'auto' && reader.reviewSeconds >= READER_LIMITS.reviewSeconds.max}
                    />
                  </div>
                </Row>
              )}
              <Toggle label="Next lesson by itself" checked={reader.autoNext} onChange={(autoNext) => set({ autoNext })} />
              <Toggle label="Quiz checks" checked={reader.quizzes} onChange={(quizzes) => set({ quizzes })} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
