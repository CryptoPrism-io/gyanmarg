import type { CSSProperties, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronRight, Minus, Plus, type LucideIcon } from 'lucide-react';
import { PALETTES, type Palette } from '@/state/migrate';
import { PALETTE_INFO } from './looks';

/**
 * The grouped list Settings is built from: a section is an optional small heading, a surface of rows split by
 * hairlines, and an optional grey footnote that explains the group once.
 */
export function Section({ title, footnote, children, id }: { title?: string; footnote?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section className="mt-7 first:mt-0" aria-labelledby={title && id ? `${id}-title` : undefined}>
      {title && <h3 id={id ? `${id}-title` : undefined} className="px-4 pb-1.5 font-sans text-[13px] font-normal text-ink-2">{title}</h3>}
      <div className="divide-y divide-rule border border-rule bg-surface">{children}</div>
      {footnote && <div className="px-4 pt-2 font-sans text-[13px] leading-snug text-ink-2">{footnote}</div>}
    </section>
  );
}

const cell = 'flex min-h-[50px] w-full items-center gap-3 px-4 py-2 text-left';

/** A row's value in the soft colour, cut short with an ellipsis rather than wrapping. */
export const Value = ({ children, testId }: { children: ReactNode; testId?: string }) => (
  <span data-testid={testId} className="ml-auto min-w-0 shrink truncate pl-2 font-sans text-[14px] text-ink-2">{children}</span>
);

const Chevron = () => <ChevronRight size={17} strokeWidth={1.6} aria-hidden className="shrink-0 text-ink-3" />;

/** A row that opens a page: label, current value, chevron. */
export function LinkRow({ to, label, value, sub, icon: Icon, current, state, testId, valueTestId }: {
  to: string; label: string; value?: ReactNode; sub?: string; icon?: LucideIcon; current?: boolean; state?: unknown; testId?: string; valueTestId?: string;
}) {
  return (
    <Link to={to} state={state} aria-current={current ? 'page' : undefined} data-testid={testId}
      className={`${cell} transition-colors hover:bg-surface-2 ${current ? 'md:bg-surface-2' : ''}`}>
      {Icon && <Icon size={19} strokeWidth={1.6} aria-hidden className="shrink-0 text-accent" />}
      <span className="min-w-0 shrink-0">
        <span className="block text-[17px] leading-snug text-ink">{label}</span>
        {sub && <span className="block font-sans text-[12.5px] text-ink-2">{sub}</span>}
      </span>
      {value !== undefined ? <Value testId={valueTestId}>{value}</Value> : <span className="ml-auto" />}
      <Chevron />
    </Link>
  );
}

/** A plain row holding a label and a control on the right. */
export function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className={cell}>
      <span className="min-w-0 text-[17px] leading-snug text-ink">{label}</span>
      <span className="ml-auto flex shrink-0 items-center">{children}</span>
    </div>
  );
}

/** A row that is itself an action, in the accent (or the danger colour). */
export function ActionRow({ children, onClick, disabled, danger, value, testId }: {
  children: ReactNode; onClick: () => void; disabled?: boolean; danger?: boolean; value?: ReactNode; testId?: string;
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} data-testid={testId}
      className={`${cell} text-[17px] transition-colors hover:bg-surface-2 disabled:opacity-50 ${danger ? 'text-danger' : 'text-accent'}`}>
      <span className="flex items-center gap-3">{children}</span>
      {value !== undefined && <Value>{value}</Value>}
    </button>
  );
}

/** An on/off switch row. The whole row is the label, so a tap anywhere on it flips the switch at once. */
export function SwitchRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className={`${cell} cursor-pointer py-0.5`}>
      <span className="min-w-0 text-[17px] leading-snug text-ink">{label}</span>
      <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
        className="group ml-auto grid h-11 w-14 shrink-0 place-items-center">
        <span className={`relative h-6 w-11 border transition-colors duration-150 ${checked ? 'border-accent bg-accent' : 'border-ink-3 bg-surface-2 group-hover:border-accent'}`}>
          <span className={`absolute left-0.5 top-[1px] h-5 w-5 transition-transform duration-200 ease-folio ${checked ? 'translate-x-5 bg-accent-ink' : 'translate-x-0 bg-ink-2'}`} />
        </span>
      </button>
    </label>
  );
}

export interface CheckOption<T extends string> { value: T; label: string; hint?: string; lead?: ReactNode; style?: CSSProperties; attrs?: Record<string, string> }

/** One choice among several: a list of rows with a checkmark on the chosen one (radio buttons underneath). */
export function CheckList<T extends string>({ label, name, options, value, onChange }: {
  label: string; name: string; options: readonly CheckOption<T>[]; value: T | null; onChange: (v: T) => void;
}) {
  return (
    <fieldset>
      <legend className="sr-only">{label}</legend>
      <div className="divide-y divide-rule">
        {options.map((o) => {
          const on = value === o.value;
          return (
            <label key={o.value} className={`${cell} cursor-pointer transition-colors hover:bg-surface-2 has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-[var(--pm-accent)]`} {...o.attrs}>
              <input type="radio" name={name} value={o.value} checked={on} onChange={() => onChange(o.value)} className="sr-only" aria-label={o.label}
                aria-describedby={o.hint ? `${name}-${o.value}-hint` : undefined} />
              {o.lead}
              <span className="min-w-0">
                <span className="block text-[17px] leading-snug text-ink" style={o.style}>{o.label}</span>
                {o.hint && <span id={`${name}-${o.value}-hint`} className="block font-sans text-[13px] leading-snug text-ink-2">{o.hint}</span>}
              </span>
              <Check size={19} strokeWidth={2} aria-hidden className={`ml-auto shrink-0 text-accent ${on ? '' : 'invisible'}`} />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** A slider row: label and value on one line, the slider under it. */
export function RangeRow({ id, label, value, shown, min, max, step, onChange, valueText }: {
  id: string; label: string; value: number; shown: string; min: number; max: number; step: number; onChange: (v: number) => void; valueText?: string;
}) {
  return (
    <div className="px-4 pb-1 pt-2.5">
      <label htmlFor={id} className="flex items-baseline justify-between gap-4 text-[17px] text-ink">
        {label}
        <span className="font-sans text-[14px] tabular-nums text-ink-2">{shown}</span>
      </label>
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={valueText ?? shown}
        onChange={(e) => onChange(Number(e.target.value))} className="h-11 w-full accent-[var(--pm-accent)]" />
    </div>
  );
}

/** Minus, the value, plus. Shared with the reader's Aa sheet. */
export function Stepper({ label, value, onStep, atMin, atMax, glyphs = [<Minus key="-" size={16} aria-hidden />, <Plus key="+" size={16} aria-hidden />] }: {
  label: string; value: string; onStep: (dir: 1 | -1) => void; atMin: boolean; atMax: boolean; glyphs?: [ReactNode, ReactNode];
}) {
  const button = 'grid h-11 min-w-11 place-items-center border border-rule px-2 font-sans text-[14px] text-ink transition-colors hover:border-accent disabled:opacity-30';
  return (
    <div className="flex items-center gap-1" role="group" aria-label={label}>
      <button type="button" aria-label={`Less ${label.toLowerCase()}`} disabled={atMin} onClick={() => onStep(-1)} className={button}>
        {glyphs[0]}
      </button>
      <span className="min-w-[4.5rem] text-center font-sans text-sm tabular-nums text-ink" aria-live="polite">{value}</span>
      <button type="button" aria-label={`More ${label.toLowerCase()}`} disabled={atMax} onClick={() => onStep(1)} className={button}>
        {glyphs[1]}
      </button>
    </div>
  );
}

/** The five palettes as swatches painted in their own colours. */
export function PalettePicker({ value, onChange, name = 'palette', compact }: { value: Palette; onChange: (p: Palette) => void; name?: string; compact?: boolean }) {
  return (
    <fieldset>
      <legend className="sr-only">Palette</legend>
      <div className={compact ? 'flex flex-wrap gap-2' : 'grid grid-cols-5 gap-2'}>
        {PALETTES.map((p) => {
          const { name: label, swatch } = PALETTE_INFO[p];
          return (
            <label key={p} className="cursor-pointer" title={label}>
              <input type="radio" name={name} value={p} checked={value === p} onChange={() => onChange(p)} className="peer sr-only" aria-label={label} />
              <span style={{ background: swatch.bg, color: swatch.body, borderColor: swatch.rule }}
                className={`flex items-center justify-center border peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2 ${
                  compact ? 'h-11 w-11' : 'h-12 w-full'
                } ${value === p ? 'outline outline-2 outline-offset-2 outline-[var(--pm-accent)]' : ''}`}>
                <span aria-hidden className="font-serif text-[17px] italic" style={{ color: swatch.head }}>Aa</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
