/** A labelled on/off switch with a 44px hit area. */
export function Toggle({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className={`flex min-h-[56px] items-center justify-between gap-4 py-2 ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
      <span>
        <span className="block text-[16px] text-ink">{label}</span>
        {hint && <span className="block text-[14px] italic leading-snug text-ink-2">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="group grid h-11 w-14 shrink-0 place-items-center"
      >
        <span className={`relative h-6 w-11 rounded-full border transition-colors duration-150 motion-reduce:transition-none ${checked ? 'border-accent bg-accent' : 'border-ink-3 bg-surface-2 group-hover:border-accent'}`}>
          <span
            className={`absolute left-0.5 top-[1px] h-5 w-5 rounded-full transition-transform duration-200 ease-folio motion-reduce:transition-none ${checked ? 'translate-x-5 bg-accent-ink' : 'translate-x-0 bg-ink-2'}`}
          />
        </span>
      </button>
    </label>
  );
}
