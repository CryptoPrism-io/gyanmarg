import { useEffect, useState, type MouseEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Search, X } from 'lucide-react';
import { usePrefs } from '@/state/prefs';
import { useProgress } from '@/state/progress';
import { DEFAULT_READER } from '@/state/migrate';
import { PRESETS, matchPreset } from '@/state/presets';
import { useAccount } from '@/sync/useAccount';
import { AccountCard } from './settings/Data';
import { CheckList, LinkRow, Section } from './settings/controls';
import { PALETTE_INFO, changeReader } from './settings/looks';
import { LEGACY_GROUP, PAGE, pageAt, pageHref, searchSettings, settingsIn, topOf, trail, type Page, type SettingsState } from './settings/registry';
import { Preview } from './settings/Preview';

/** Where a link inside Settings came from, so Back can pop the history instead of pushing a duplicate. */
interface FromState { from?: string }
const depth = (p: Page | undefined) => (!p ? 0 : p.parent ? 2 : 1);

function useSettingsState(): SettingsState {
  const reader = usePrefs((s) => s.reader);
  const libraryView = usePrefs((s) => s.libraryView);
  const completed = useProgress((s) => s.completed.length);
  const account = useAccount({ seam: true });
  return { reader, libraryView, completed, account };
}

/** The six presets as a checkmark list; the reader's settings match one, or the row reads "Custom". */
function Setups({ s }: { s: SettingsState }) {
  const current = matchPreset(s.reader);
  return (
    <Section title="Start from a setup" footnote={current ? 'A setup changes only the settings it lists. Change any of them and this reads Custom.' : 'Your settings match no setup, so they read as Custom. Pick one to start again from it.'}>
      <CheckList label="Setups" name="preset" value={current?.id ?? null} onChange={(id) => changeReader(PRESETS.find((p) => p.id === id)!.fields(usePrefs.getState().reader))}
        options={PRESETS.map((p) => {
          const sw = PALETTE_INFO[{ ...DEFAULT_READER, ...s.reader, ...p.fields(s.reader) }.palette].swatch;
          return {
            value: p.id, label: p.label, hint: p.description, attrs: { 'data-preset': p.id },
            lead: <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center border font-serif text-[15px] italic" style={{ background: sw.bg, color: sw.head, borderColor: sw.rule }}>Aa</span>,
          };
        })} />
    </Section>
  );
}

/** One page: its settings by section, each section's links to deeper pages, and the footnotes. */
function PageBody({ page, s }: { page: Page; s: SettingsState }) {
  if (page.id === 'setups') return <Setups s={s} />;
  return (
    <>
      {page.preview && <Preview />}
      {page.sections.map((section) => {
        const all = settingsIn(page.id, section.id, s);
        const rows = all.filter((x) => !x.note);
        const notes = all.filter((x) => x.note);
        const links = section.links?.map((id) => PAGE[id]) ?? [];
        if (!rows.length && !links.length) return null;
        const footnote = [section.footnote?.(s), ...notes.map((n) => <span key={n.id} data-setting={n.id} className="block">{n.render(s)}</span>)].filter(Boolean);
        return (
          <Section key={section.id} id={`${page.id}-${section.id}`} title={section.title} footnote={footnote.length ? <>{footnote.map((f, i) => (typeof f === 'string' ? <span key={i} className="block">{f}</span> : f))}</> : undefined}>
            {rows.map((x) => <div key={x.id} data-setting={x.id} id={`set-${x.id}`} className="divide-y divide-rule">{x.render(s)}</div>)}
            {links.map((p) => <LinkRow key={p.id} to={pageHref(p)} state={{ from: pageHref(page) }} label={p.title} value={p.value(s)} testId={`row-${p.id}`} valueTestId={`value-${p.id}`} />)}
          </Section>
        );
      })}
    </>
  );
}

function PageView({ page, s, back }: { page: Page; s: SettingsState; back: (e: MouseEvent<HTMLAnchorElement>) => void }) {
  const parent = page.parent ? PAGE[page.parent] : null;
  return (
    <div data-page={page.id}>
      <a href={pageHref(parent)} onClick={back} data-testid="settings-back"
        className={`-ml-2 mb-1 inline-flex min-h-11 items-center gap-0.5 pr-3 font-sans text-[16px] text-accent hover:underline ${parent ? '' : 'md:hidden'}`}>
        <ChevronLeft size={20} strokeWidth={1.8} aria-hidden /> {parent?.title ?? 'Settings'}
      </a>
      <h2 className="mb-5 text-[1.75rem] font-normal leading-tight text-ink md:text-[2rem]" data-testid="page-title">{page.title}</h2>
      <PageBody page={page} s={s} />
    </div>
  );
}

/** The Settings list: account card, Setups, the topics, Library and Your data. Search replaces the rows while it holds text. */
function RootList({ s, current, query, setQuery }: { s: SettingsState; current: Page | null; query: string; setQuery: (q: string) => void }) {
  const hits = searchSettings(s, query);
  const searching = query.trim() !== '';
  const row = (p: Page) => (
    <LinkRow key={p.id} to={pageHref(p)} state={{ from: '/settings' }} label={p.title} value={p.value(s)} icon={p.icon} current={current?.id === p.id}
      testId={`row-${p.id}`} valueTestId={p.id === 'setups' ? 'preset-current' : `value-${p.id}`} />
  );
  return (
    <div>
      <h1 className="mb-4 text-[2.25rem] font-normal leading-tight tracking-[-0.01em] text-ink md:text-[2.5rem]">Settings</h1>
      <div className="relative mb-6">
        <Search size={16} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-2" />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search settings" placeholder="Search, like “night” or “dyslexia”"
          className="min-h-11 w-full border border-rule bg-surface py-2 pl-9 pr-10 font-sans text-[15px] text-ink placeholder:text-ink-2 [&::-webkit-search-cancel-button]:hidden" data-testid="settings-search" />
        {searching && (
          <button type="button" aria-label="Clear search" onClick={() => setQuery('')} className="absolute right-0 top-0 grid h-11 w-11 place-items-center text-ink-2 hover:text-ink">
            <X size={16} aria-hidden />
          </button>
        )}
      </div>
      {searching ? (
        <div data-testid="settings-rows">
          {hits.length ? (
            <Section title={`${hits.length} ${hits.length === 1 ? 'setting' : 'settings'}`}>
              {hits.map((x) => (
                <div key={x.id} data-setting={x.id}>
                  <LinkRow to={`${pageHref(PAGE[x.page])}#set-${x.id}`} state={{ from: '/settings' }} label={x.label} sub={trail(PAGE[x.page])} value={x.value(s)} />
                </div>
              ))}
            </Section>
          ) : <p className="px-4 py-6 text-ink-2" role="status">No setting matches that. Try “size”, “colour” or “mode”.</p>}
        </div>
      ) : (
        <div data-testid="settings-list">
          {s.account.available && <div className="mb-7"><AccountCard account={s.account} /></div>}
          <Section>{row(PAGE.setups)}</Section>
          <Section>{['appearance', 'reading', 'focus', 'motivation'].map((id) => row(PAGE[id as keyof typeof PAGE]))}</Section>
          <Section>{row(PAGE.library)}</Section>
          <Section footnote="Changes save as you make them.">{row(PAGE.data)}</Section>
          <p className="mt-6 flex gap-6 px-4 font-sans text-[13px] text-ink-2">
            <Link to="/privacy" className="inline-flex min-h-11 items-center underline-offset-4 hover:text-ink hover:underline">Privacy</Link>
            <Link to="/terms" className="inline-flex min-h-11 items-center underline-offset-4 hover:text-ink hover:underline">Terms</Link>
          </p>
        </div>
      )}
    </div>
  );
}

/**
 * Settings as a list of pages, like iPhone Settings. Each page has its own URL (`/settings/appearance/spacing`),
 * so browser Back works and links can open any page. Below md the list and a page take turns, pushed and popped;
 * from md up the list stays on the left and the page opens on the right (Appearance when none is chosen).
 */
export function Settings() {
  const s = useSettingsState();
  const splat = useParams()['*'] ?? '';
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const page = splat ? pageAt(splat) : undefined;
  const shown = page ?? PAGE.appearance;

  // Push forward, pop back: the direction of the phone's slide, from how deep the last page was.
  const [slide, setSlide] = useState({ depth: depth(page), dir: '' });
  if (slide.depth !== depth(page)) setSlide({ depth: depth(page), dir: depth(page) > slide.depth ? 'settings-push-fwd' : 'settings-push-back' });
  const dir = slide.dir;

  // A new page starts at its top, or at the setting a search result pointed to.
  useEffect(() => {
    const target = location.hash.startsWith('#set-') ? document.getElementById(location.hash.slice(1)) : null;
    if (!target) {
      window.scrollTo(0, 0);
      return;
    }
    target.scrollIntoView({ block: 'center' });
    target.dataset.flash = '';
    const timer = setTimeout(() => delete target.dataset.flash, 1600);
    return () => clearTimeout(timer);
  }, [page?.id, location.hash]);

  const legacy = params.get('g');
  if (!splat && legacy) return <Navigate to={LEGACY_GROUP[legacy] ? pageHref(PAGE[LEGACY_GROUP[legacy]]) : '/settings'} replace />;
  if (splat && !page) return <Navigate to="/settings" replace />;

  const back = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const to = pageHref(page?.parent ? PAGE[page.parent] : null);
    if ((location.state as FromState | null)?.from === to) navigate(-1);
    else navigate(to, { replace: true });
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-24 pt-6 md:grid md:grid-cols-[minmax(0,300px)_minmax(0,1fr)] md:gap-10 md:px-8 md:pt-12 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-14">
      <div className={`md:sticky md:top-6 md:self-start ${page ? 'hidden md:block' : dir}`}>
        <RootList s={s} current={topOf(shown)} query={query} setQuery={setQuery} />
      </div>
      <div key={shown.id} className={`min-w-0 md:max-w-2xl ${page ? dir : 'hidden md:block'}`}>
        <PageView page={shown} s={s} back={back} />
      </div>
    </div>
  );
}
