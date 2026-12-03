import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { usePrefs } from '@/state/prefs';
import { DEFAULT_READER } from '@/state/migrate';
import { PRESETS, matchPreset } from '@/state/presets';
import { FONT_INFO, PALETTE_INFO, changeReader } from './settings/looks';
import { GROUPS, visibleSettings, type GroupId } from './settings/registry';
import { Preview } from './settings/Preview';

function Presets() {
  const reader = usePrefs((s) => s.reader);
  const current = matchPreset(reader);
  return (
    <section aria-labelledby="presets-title">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="presets-title" className="text-[22px] font-normal text-ink">How do you like to read?</h2>
        <p className="font-sans text-sm text-ink-2" data-testid="preset-current">Now: <span className="text-ink">{current?.label ?? 'Custom'}</span></p>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {PRESETS.map((p) => {
          const look = { ...DEFAULT_READER, ...reader, ...p.fields(reader) };
          const sw = PALETTE_INFO[look.palette].swatch;
          const on = current?.id === p.id;
          return (
            <button key={p.id} type="button" aria-pressed={on} onClick={() => changeReader(p.fields(usePrefs.getState().reader))}
              data-preset={p.id} style={{ background: sw.bg, color: sw.body, borderColor: sw.rule }}
              className={`min-h-24 rounded-lg border p-3 text-left ${on ? 'outline outline-2 outline-offset-2 outline-[var(--pm-accent)]' : ''}`}>
              <span className="block text-[17px] font-medium leading-tight" style={{ color: sw.head, fontFamily: FONT_INFO[look.font].stack }}>{p.label}</span>
              <span className="mt-1 block font-sans text-[12.5px] leading-snug">{p.description}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function Settings() {
  const reader = usePrefs((s) => s.reader);
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const group: GroupId = GROUPS.find((g) => g.id === params.get('g'))?.id ?? 'look';
  const searching = query.trim() !== '';
  const rows = visibleSettings(reader, query, group);
  const shown = GROUPS.find((g) => g.id === group)!;

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-24 pt-8 md:px-8 md:pt-12">
      <h1 className="mb-6 text-[2rem] font-normal leading-tight tracking-[-0.01em] text-ink md:text-[2.75rem]">Settings</h1>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0">
          <Presets />
          <div className="relative mt-8">
            <Search size={16} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-2" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search settings" placeholder="Search settings, like “night”, “dyslexia” or “speed”"
              className="min-h-11 w-full rounded-md border border-rule bg-surface py-2 pl-9 pr-3 font-sans text-[15px] text-ink placeholder:text-ink-2" data-testid="settings-search" />
          </div>
          <div className="mt-6 grid gap-6 md:grid-cols-[190px_minmax(0,1fr)]">
            <nav aria-label="Setting groups" className="-mx-4 flex gap-1 overflow-x-auto px-4 md:mx-0 md:flex-col md:px-0">
              {GROUPS.map((g) => {
                const on = !searching && g.id === group;
                return (
                  <button key={g.id} type="button" aria-current={on ? 'true' : undefined}
                    onClick={() => { setQuery(''); setParams({ g: g.id }, { replace: true }); }}
                    className={`min-h-11 shrink-0 border-b-2 px-3 py-1.5 text-left font-sans md:border-b-0 md:border-l-2 ${on ? 'border-accent text-ink' : 'border-transparent text-ink-2 hover:text-ink'}`}>
                    <span className="block text-[15px]">{g.name}</span>
                    <span className="hidden text-[12px] text-ink-2 md:block">{g.summary(reader)}</span>
                  </button>
                );
              })}
            </nav>
            <section aria-labelledby="group-title" className="min-w-0">
              <h2 id="group-title" className="text-[24px] font-normal text-ink">{searching ? `Settings matching “${query.trim()}”` : shown.name}</h2>
              {!searching && <p className="italic text-ink-2">{shown.sub}</p>}
              <div className="mt-3" data-testid="settings-rows">
                {rows.length ? rows.map((s) => (
                  <div key={s.id} data-setting={s.id}>
                    {searching && <p className="pt-3 font-sans text-[12px] text-ink-2">{GROUPS.find((g) => g.id === s.group)!.name}</p>}
                    {s.render(reader)}
                  </div>
                )) : <p className="py-6 text-ink-2" role="status">No setting matches that. Try “size”, “colour” or “mode”.</p>}
              </div>
            </section>
          </div>
        </div>
        <div className="order-first lg:order-none">
          <Preview />
        </div>
      </div>
      <footer className="mt-12 flex flex-wrap gap-x-6 gap-y-2 border-t border-rule pt-6 font-sans text-sm text-ink-2">
        <Link to="/privacy" className="inline-flex min-h-11 items-center underline-offset-4 hover:text-ink hover:underline">Privacy</Link>
        <Link to="/terms" className="inline-flex min-h-11 items-center underline-offset-4 hover:text-ink hover:underline">Terms</Link>
      </footer>
    </div>
  );
}
