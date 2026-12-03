import type { ReactNode } from 'react';
import { PALETTES, READER_MODES, type Palette, type ReaderMode } from '@/state/migrate';
import { READER_MODE_INFO } from '@/state/modes';
import { MODE_GLYPH, PALETTE_INFO } from './looks';

export function Row({ label, hint, children, stack }: { label: string; hint?: string; children: ReactNode; stack?: boolean }) {
  return (
    <div className={`flex min-h-[56px] gap-x-4 gap-y-3 border-t border-rule py-3 first:border-t-0 ${stack ? 'flex-col' : 'items-center justify-between'}`}>
      <span>
        <span className="block text-[16px] text-ink">{label}</span>
        {hint && <span className="block text-[14px] italic leading-snug text-ink-2">{hint}</span>}
      </span>
      {children}
    </div>
  );
}

/** A labelled set of radio buttons drawn as joined chips. */
export function Choice<T extends string>({ label, name, options, value, onChange }: {
  label: string; name: string; options: readonly { value: T; label: string }[]; value: T; onChange: (v: T) => void;
}) {
  return (
    <fieldset className="shrink-0">
      <legend className="sr-only">{label}</legend>
      <div className="inline-flex flex-wrap rounded-full border border-rule p-1">
        {options.map((o) => (
          <label key={o.value} className="cursor-pointer">
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="peer sr-only" />
            <span className={`flex min-h-11 min-w-[4.5rem] items-center justify-center rounded-full px-3 font-sans text-[14px] transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-accent ${value === o.value ? 'bg-accent font-semibold text-accent-ink' : 'text-ink-2 hover:bg-surface-2 hover:text-ink'}`}>
              {o.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Range({ id, label, hint, value, shown, min, max, step, onChange, valueText }: {
  id: string; label: string; hint?: string; value: number; shown: string; min: number; max: number; step: number; onChange: (v: number) => void; valueText?: string;
}) {
  return (
    <div className="border-t border-rule py-3 first:border-t-0">
      <label htmlFor={id} className="flex items-baseline justify-between gap-4 text-[16px] text-ink">
        {label}
        <span className="font-sans text-sm tabular-nums text-ink-2">{shown}</span>
      </label>
      {hint && <p className="text-[14px] italic leading-snug text-ink-2">{hint}</p>}
      <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={valueText ?? shown}
        onChange={(e) => onChange(Number(e.target.value))} className="mt-1 h-11 w-full accent-[var(--pm-accent)]" />
    </div>
  );
}

export function PalettePicker({ value, onChange, name = 'palette', compact }: { value: Palette; onChange: (p: Palette) => void; name?: string; compact?: boolean }) {
  return (
    <fieldset>
      <legend className="sr-only">Palette</legend>
      <div className={compact ? 'flex flex-wrap gap-2' : 'grid grid-cols-2 gap-2 sm:grid-cols-3'}>
        {PALETTES.map((p) => {
          const { name: label, swatch } = PALETTE_INFO[p];
          return (
            <label key={p} className="cursor-pointer" title={compact ? label : undefined}>
              <input type="radio" name={name} value={p} checked={value === p} onChange={() => onChange(p)} className="peer sr-only" aria-label={label} />
              <span
                style={{ background: swatch.bg, color: swatch.body, borderColor: swatch.rule }}
                className={`flex items-center gap-2 border font-sans text-[13px] leading-tight peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2 ${
                  compact ? 'h-11 w-11 justify-center rounded-full' : 'min-h-14 rounded-md px-3 py-2'
                } ${value === p ? 'outline outline-2 outline-offset-2 outline-[var(--pm-accent)]' : ''}`}
              >
                <span aria-hidden className="font-serif text-[17px] italic" style={{ color: swatch.head }}>Aa</span>
                {!compact && <span>{label}</span>}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function ModeCards({ value, onChange, name = 'mode' }: { value: ReaderMode; onChange: (m: ReaderMode) => void; name?: string }) {
  return (
    <fieldset>
      <legend className="sr-only">Reading mode</legend>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2">
        {READER_MODES.map((mode) => (
          <label key={mode} className="cursor-pointer">
            <input type="radio" name={name} value={mode} checked={value === mode} onChange={() => onChange(mode)} className="peer sr-only"
              aria-label={READER_MODE_INFO[mode].name} aria-describedby={`${name}-${mode}-hint`} />
            <span className={`block h-full min-h-16 rounded-md border px-3 py-2 peer-focus-visible:ring-2 peer-focus-visible:ring-accent ${value === mode ? 'border-accent shadow-[inset_0_0_0_1px_var(--pm-accent)]' : 'border-rule hover:border-accent'}`}>
              <span aria-hidden className="float-right font-sans text-[13px] tracking-tighter text-accent">{MODE_GLYPH[mode]}</span>
              <span className="block text-[15px] font-medium text-ink">{READER_MODE_INFO[mode].name}</span>
              <span id={`${name}-${mode}-hint`} className="block font-sans text-[12px] leading-snug text-ink-2">{READER_MODE_INFO[mode].hint}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
