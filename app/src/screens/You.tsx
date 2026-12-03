import { useState } from 'react';

const TABS = ['Reading', 'Things to remember', 'Your path'] as const;

/** The reader's ledger. Its three tabs are placeholders until their content lands. */
export function You() {
  const [tab, setTab] = useState(0);
  return (
    <div className="mx-auto w-full max-w-3xl px-5 pb-24 pt-8 md:px-8 md:pt-12">
      <h1 className="text-[2rem] font-normal leading-tight tracking-[-0.01em] text-ink md:text-[2.75rem]">You</h1>
      <div role="tablist" aria-label="You" className="mt-5 flex border-b border-rule">
        {TABS.map((name, i) => (
          <button
            key={name}
            type="button"
            role="tab"
            id={`you-tab-${i}`}
            aria-selected={tab === i}
            aria-controls="you-panel"
            onClick={() => setTab(i)}
            className={`-mb-px min-h-11 flex-1 border-b-2 px-1 font-sans text-[14px] font-medium transition-colors ${tab === i ? 'border-accent text-ink' : 'border-transparent text-ink-2 hover:text-ink'}`}
          >
            {name}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="you-panel" aria-labelledby={`you-tab-${tab}`} className="py-8">
        <h2 className="text-xl font-medium text-ink">{TABS[tab]}</h2>
        <p className="mt-2 italic text-ink-2">Coming in the next update.</p>
      </div>
    </div>
  );
}
