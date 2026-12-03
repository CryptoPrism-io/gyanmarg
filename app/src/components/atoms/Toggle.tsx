/** A labelled on/off switch with a 44px hit area. */
export function Toggle({ label, hint, checked, onChange, disabled }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className={`flex min-h-[56px] items-center justify-between gap-4 py-2 ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
      <span>
        <span className="block text-[15px] text-text-primary">{label}</span>
        {hint && <span className="block text-sm text-[var(--color-text-muted)]">{hint}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="grid h-11 w-14 shrink-0 place-items-center"
      >
        <span className={`relative h-6 w-11 rounded-full transition-colors motion-reduce:transition-none ${checked ? 'bg-[var(--color-accent)]' : 'bg-white/[0.15]'}`}>
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-[#1a1612] transition-[left] motion-reduce:transition-none ${checked ? 'left-[22px]' : 'left-0.5'}`} />
        </span>
      </button>
    </label>
  );
}
