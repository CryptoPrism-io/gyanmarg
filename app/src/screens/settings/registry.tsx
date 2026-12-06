/* eslint-disable react-refresh/only-export-components -- the settings registry: data whose rows render controls, not a component module. */
import type { ReactNode } from 'react';
import { BookOpen, Eye, Flame, HardDrive, Library, SlidersHorizontal, Type, type LucideIcon } from 'lucide-react';
import { LIBRARY_VIEWS, MEASURES, MOTION_CHOICES, READER_FONTS, READER_LIMITS, READER_MODES, RULERS, clamp, type LibraryViewChoice, type ReaderPrefs } from '@/state/migrate';
import { usePrefs } from '@/state/prefs';
import { READER_MODE_INFO } from '@/state/modes';
import { matchPreset, withPalette } from '@/state/presets';
import type { Account } from '@/sync/useAccount';
import { BackupRows, ResetRows, SyncRows } from './Data';
import { CheckList, PalettePicker, RangeRow, Row, Stepper, SwitchRow } from './controls';
import { BODY_PX, FONT_INFO, MEASURE_INFO, MODE_GLYPH, PALETTE_INFO, changeReader, percent, spacingLabel } from './looks';

/** What every value and control reads: the reader's settings plus the few things kept outside them. */
export interface SettingsState {
  reader: ReaderPrefs;
  libraryView: LibraryViewChoice;
  completed: number;
  account: Account;
}

export type PageId = 'setups' | 'appearance' | 'font' | 'spacing' | 'reading' | 'focus' | 'motivation' | 'library' | 'data';

export interface PageSection {
  id: string;
  title?: string;
  /** Rows that open a deeper page, after the section's settings. */
  links?: PageId[];
  /** The grey note under the section. A `note` setting in the section is shown here too. */
  footnote?: (s: SettingsState) => ReactNode;
}

export interface Page {
  id: PageId;
  title: string;
  /** Under `/settings/`. */
  path: string;
  /** The page Back returns to; null is the Settings list. */
  parent: PageId | null;
  icon?: LucideIcon;
  /** The value its row shows on the right. */
  value: (s: SettingsState) => string;
  /** A live lesson preview at the top. */
  preview?: boolean;
  sections: PageSection[];
}

const VIEW_LABEL: Record<LibraryViewChoice, string> = { auto: 'Auto', list: 'List', grid: 'Grid', shelves: 'Shelves', stack: 'Stack', spines: 'Spines' };
const RULER_INFO = { off: { name: 'Off', hint: 'No marker.' }, line: { name: 'Line', hint: 'A soft band marks the line you are on.' }, focus: { name: 'Focus', hint: 'Dims everything but the current passage.' } } as const;
const MOTION_INFO = { system: { name: 'Follow device', hint: 'Uses your system setting.' }, on: { name: 'On', hint: 'No sliding, pulsing or confetti.' }, off: { name: 'Off', hint: 'Full motion.' } } as const;

const uses = (r: ReaderPrefs, s: 'wpm' | 'reviewSeconds') => READER_MODE_INFO[r.mode].uses.includes(s);
const reviewText = (r: ReaderPrefs) => (r.reviewSeconds === 'auto' ? 'By card length' : `${r.reviewSeconds} seconds`);
const onOff = (b: boolean) => (b ? 'On' : 'Off');
const sizeText = (r: ReaderPrefs) => percent(r.fontScale);

/** The root list and the pages under it, in order. */
export const PAGES: readonly Page[] = [
  {
    id: 'setups', title: 'Setups', path: 'setups', parent: null, icon: SlidersHorizontal,
    value: (s) => matchPreset(s.reader)?.label ?? 'Custom',
    sections: [],
  },
  {
    id: 'appearance', title: 'Appearance', path: 'appearance', parent: null, icon: Type, preview: true,
    value: (s) => `${PALETTE_INFO[s.reader.palette].name} · ${sizeText(s.reader)}`,
    sections: [
      { id: 'palette', title: 'Palette' },
      { id: 'text', title: 'Text', links: ['font', 'spacing'], footnote: () => 'The preview above changes as you choose.' },
    ],
  },
  {
    id: 'font', title: 'Font', path: 'appearance/font', parent: 'appearance', preview: true,
    value: (s) => FONT_INFO[s.reader.font].name,
    sections: [{ id: 'font', footnote: () => 'Lexend and Atkinson Hyperlegible are built for easier reading.' }],
  },
  {
    id: 'spacing', title: 'Spacing and width', path: 'appearance/spacing', parent: 'appearance', preview: true,
    value: (s) => (s.reader.lineHeight === 1.75 && s.reader.letterSpacing <= 0.01 && s.reader.measure === 'medium' ? 'Standard' : `${s.reader.lineHeight.toFixed(2)} · ${MEASURE_INFO[s.reader.measure].name}`),
    sections: [
      { id: 'spacing', title: 'Spacing' },
      { id: 'width', title: 'Line width', footnote: () => 'Shorter lines are easier to track.' },
    ],
  },
  {
    id: 'reading', title: 'Reading', path: 'reading', parent: null, icon: BookOpen,
    value: (s) => `${READER_MODE_INFO[s.reader.mode].name}${uses(s.reader, 'wpm') ? ` · ${s.reader.wpm} wpm` : ''}`,
    sections: [
      { id: 'mode', title: 'Reading mode' },
      { id: 'timing', title: 'Timing', footnote: (s) => (uses(s.reader, 'reviewSeconds') ? 'Review time is how long a card stays up after its fast pass. At the far left it scales with the card, 3 to 10 seconds.' : null) },
      { id: 'end', title: 'When a lesson ends', footnote: () => 'The next lesson opens a few seconds after the last card, unless you stay. At the end of a module, Keep going moves on to a related one.' },
    ],
  },
  {
    id: 'focus', title: 'Focus and accessibility', path: 'focus', parent: null, icon: Eye,
    value: (s) => (s.reader.ruler === 'off' ? 'No ruler' : `${RULER_INFO[s.reader.ruler].name} ruler`),
    sections: [
      { id: 'ruler', title: 'Reading ruler', footnote: () => 'The ruler keeps your place line by line. It helps with dyslexia and ADHD.' },
      { id: 'motion', title: 'Reduce motion' },
      { id: 'terms', footnote: () => 'Key terms carry a line as well as colour.' },
    ],
  },
  {
    id: 'motivation', title: 'Motivation', path: 'motivation', parent: null, icon: Flame,
    value: (s) => {
      const on = [s.reader.showXp && 'XP', s.reader.showStreak && 'streak', s.reader.celebrations && 'celebrations', s.reader.quizzes && 'quiz checks'].filter(Boolean).join(', ');
      return on ? on[0].toUpperCase() + on.slice(1) : 'All off';
    },
    sections: [
      { id: 'numbers', footnote: () => 'XP shows as points in the top bar and the streak as days in a row. Celebrations play a small animation when a lesson ends.' },
      { id: 'learning', footnote: () => 'One quick question before a lesson ends. It never blocks Next.' },
    ],
  },
  {
    id: 'library', title: 'Library', path: 'library', parent: null, icon: Library,
    value: (s) => VIEW_LABEL[s.libraryView],
    sections: [{ id: 'view', title: 'Library view', footnote: () => 'Auto shows a list on phones and spines on wider screens.' }],
  },
  {
    id: 'data', title: 'Your data', path: 'data', parent: null, icon: HardDrive,
    value: (s) => (s.account.user && s.account.syncedAt ? `Synced ${s.account.syncedAt}` : `${s.completed} lessons read`),
    sections: [
      { id: 'sync', title: 'Sync', footnote: (s) => (s.account.available && !s.account.user ? 'Optional. Sign in to keep progress the same on every device. Reading never waits for it.' : null) },
      { id: 'backup', title: 'Backup', footnote: (s) => `${s.completed} lessons read on this device. A backup file moves them to another one.` },
      { id: 'reset', footnote: () => 'Reset erases every lesson read, your XP, streak and reading choices on this device.' },
    ],
  },
];

export const PAGE: Record<PageId, Page> = Object.fromEntries(PAGES.map((p) => [p.id, p])) as Record<PageId, Page>;
export const pageHref = (p: Page | null) => (p ? `/settings/${p.path}` : '/settings');
export const pageAt = (path: string): Page | undefined => PAGES.find((p) => p.path === path.replace(/\/+$/, ''));
/** The root row a page sits under. */
export const topOf = (p: Page): Page => (p.parent ? topOf(PAGE[p.parent]) : p);
/** "Appearance › Spacing and width". */
export const trail = (p: Page): string => (p.parent ? `${trail(PAGE[p.parent])} › ${p.title}` : p.title);

/** The groups Settings had before the list, so old `?g=` links land on the matching page. */
export const LEGACY_GROUP: Record<string, PageId> = { look: 'appearance', read: 'reading', focus: 'focus', learn: 'motivation', data: 'data' };

export interface Setting {
  id: string;
  page: PageId;
  section: string;
  label: string;
  /** Extra words search matches, beyond the label. */
  keywords: string;
  /** Left out when it does not apply: speed outside the paced modes, sync when sign-in is off. */
  when?: (s: SettingsState) => boolean;
  /** Shown as the section's footnote instead of a row. */
  note?: true;
  /** The current value, as its row and a search result show it. */
  value: (s: SettingsState) => string;
  render: (s: SettingsState) => ReactNode;
}

const set = <K extends keyof ReaderPrefs>(key: K) => (value: ReaderPrefs[K]) => changeReader({ [key]: value });
const nudgeSize = (r: ReaderPrefs, dir: 1 | -1) => ({ fontScale: Math.round(clamp(r.fontScale + dir * READER_LIMITS.fontScale.step, READER_LIMITS.fontScale) * 100) / 100 });

export const SETTINGS: readonly Setting[] = [
  {
    id: 'palette', page: 'appearance', section: 'palette', label: 'Palette', keywords: 'theme colour color dark light sepia night contrast cyanotype folio',
    value: (s) => PALETTE_INFO[s.reader.palette].name,
    render: (s) => (
      <div className="px-4 py-3">
        <PalettePicker value={s.reader.palette} onChange={(p) => changeReader(withPalette(p))} />
        <p className="mt-2 font-sans text-[13px] text-ink-2" data-testid="palette-name">{PALETTE_INFO[s.reader.palette].name}</p>
      </div>
    ),
  },
  {
    id: 'sunset', page: 'appearance', section: 'palette', label: 'Switch to Night after sunset', keywords: 'night dark evening auto time',
    value: (s) => onOff(s.reader.nightAfterSunset),
    render: (s) => <SwitchRow label="Switch to Night after sunset" checked={s.reader.nightAfterSunset} onChange={set('nightAfterSunset')} />,
  },
  {
    id: 'size', page: 'appearance', section: 'text', label: 'Text size', keywords: 'font size bigger smaller zoom',
    value: (s) => sizeText(s.reader),
    render: ({ reader: r }) => (
      <Row label="Text size">
        <Stepper label="Text size" value={`${percent(r.fontScale)} · ${Math.round(BODY_PX * r.fontScale)}px`} onStep={(d) => changeReader(nudgeSize(usePrefs.getState().reader, d))}
          atMin={r.fontScale <= READER_LIMITS.fontScale.min} atMax={r.fontScale >= READER_LIMITS.fontScale.max}
          glyphs={[<span key="-" aria-hidden className="text-[13px]">A−</span>, <span key="+" aria-hidden className="text-[17px]">A+</span>]} />
      </Row>
    ),
  },
  {
    id: 'font', page: 'font', section: 'font', label: 'Font', keywords: 'typeface dyslexia atkinson lexend newsreader serif',
    value: (s) => FONT_INFO[s.reader.font].name,
    render: (s) => (
      <CheckList label="Font" name="font" value={s.reader.font} onChange={set('font')}
        options={READER_FONTS.map((f) => ({ value: f, label: FONT_INFO[f].name, style: { fontFamily: FONT_INFO[f].stack }, hint: f === 'newsreader' ? 'A book serif.' : f === 'lexend' ? 'Wide letters, easy to track.' : 'Letters that are hard to confuse.' }))} />
    ),
  },
  {
    id: 'line-height', page: 'spacing', section: 'spacing', label: 'Line height', keywords: 'line spacing leading',
    value: (s) => s.reader.lineHeight.toFixed(2),
    render: (s) => <RangeRow id="s-lh" label="Line height" shown={s.reader.lineHeight.toFixed(2)} value={s.reader.lineHeight} {...READER_LIMITS.lineHeight} onChange={set('lineHeight')} />,
  },
  {
    id: 'letters', page: 'spacing', section: 'spacing', label: 'Letter spacing', keywords: 'tracking dyslexia letters',
    value: (s) => spacingLabel(s.reader.letterSpacing),
    render: (s) => <RangeRow id="s-ls" label="Letter spacing" shown={spacingLabel(s.reader.letterSpacing)} value={s.reader.letterSpacing} {...READER_LIMITS.letterSpacing} onChange={set('letterSpacing')} />,
  },
  {
    id: 'width', page: 'spacing', section: 'width', label: 'Line width', keywords: 'measure column length narrow wide',
    value: (s) => MEASURE_INFO[s.reader.measure].name,
    render: (s) => (
      <CheckList label="Line width" name="measure" value={s.reader.measure} onChange={set('measure')}
        options={MEASURES.map((m) => ({ value: m, label: MEASURE_INFO[m].name, hint: `About ${MEASURE_INFO[m].ch} characters a line.` }))} />
    ),
  },
  {
    id: 'library-view', page: 'library', section: 'view', label: 'Library view', keywords: 'library list grid shelves stack spines covers books layout',
    value: (s) => VIEW_LABEL[s.libraryView],
    render: (s) => (
      <CheckList label="Library view" name="library-view" value={s.libraryView} onChange={(v) => usePrefs.getState().setLibraryView(v)}
        options={LIBRARY_VIEWS.map((v) => ({ value: v, label: VIEW_LABEL[v] }))} />
    ),
  },
  {
    id: 'mode', page: 'reading', section: 'mode', label: 'Reading mode', keywords: 'mode reels pages article feed stories focus listen speed twice',
    value: (s) => READER_MODE_INFO[s.reader.mode].name,
    render: (s) => (
      <CheckList label="Reading mode" name="mode" value={s.reader.mode} onChange={set('mode')}
        options={READER_MODES.map((m) => ({
          value: m, label: READER_MODE_INFO[m].name, hint: READER_MODE_INFO[m].hint,
          lead: <span aria-hidden className="w-6 shrink-0 font-sans text-[13px] tracking-tighter text-accent">{MODE_GLYPH[m]}</span>,
        }))} />
    ),
  },
  {
    id: 'paced-note', page: 'reading', section: 'mode', label: 'Speed and review time', keywords: 'wpm words a minute review seconds fast', note: true,
    when: (s) => !uses(s.reader, 'wpm'),
    value: () => 'Speed read and Read twice',
    render: () => 'Speed and review time appear here when you pick Speed read or Read twice.',
  },
  {
    id: 'wpm', page: 'reading', section: 'timing', label: 'Speed', keywords: 'wpm words a minute fast', when: (s) => uses(s.reader, 'wpm'),
    value: (s) => `${s.reader.wpm} wpm`,
    render: (s) => <RangeRow id="s-wpm" label="Speed" shown={`${s.reader.wpm} words a minute`} value={s.reader.wpm} {...READER_LIMITS.wpm} onChange={set('wpm')} />,
  },
  {
    id: 'review', page: 'reading', section: 'timing', label: 'Review time', keywords: 'seconds read twice hold', when: (s) => uses(s.reader, 'reviewSeconds'),
    value: (s) => reviewText(s.reader),
    render: ({ reader: r }) => (
      <RangeRow id="s-review" label="Review time" shown={reviewText(r)} valueText={reviewText(r)} min={READER_LIMITS.reviewSeconds.min - 1} max={READER_LIMITS.reviewSeconds.max} step={1}
        value={r.reviewSeconds === 'auto' ? READER_LIMITS.reviewSeconds.min - 1 : r.reviewSeconds}
        onChange={(v) => changeReader({ reviewSeconds: v < READER_LIMITS.reviewSeconds.min ? 'auto' : v })} />
    ),
  },
  {
    id: 'auto-next', page: 'reading', section: 'end', label: 'Open the next lesson by itself', keywords: 'auto next continue countdown',
    value: (s) => onOff(s.reader.autoNext),
    render: (s) => <SwitchRow label="Open the next lesson by itself" checked={s.reader.autoNext} onChange={set('autoNext')} />,
  },
  {
    id: 'endless', page: 'reading', section: 'end', label: 'Keep going after a module', keywords: 'endless continue related module',
    value: (s) => onOff(s.reader.endless),
    render: (s) => <SwitchRow label="Keep going after a module" checked={s.reader.endless} onChange={set('endless')} />,
  },
  {
    id: 'ruler', page: 'focus', section: 'ruler', label: 'Reading ruler', keywords: 'ruler focus line guide dyslexia',
    value: (s) => RULER_INFO[s.reader.ruler].name,
    render: (s) => (
      <CheckList label="Reading ruler" name="ruler" value={s.reader.ruler} onChange={set('ruler')}
        options={RULERS.map((m) => ({ value: m, label: RULER_INFO[m].name, hint: RULER_INFO[m].hint }))} />
    ),
  },
  {
    id: 'motion', page: 'focus', section: 'motion', label: 'Reduce motion', keywords: 'animation calm still movement',
    value: (s) => MOTION_INFO[s.reader.reduceMotion].name,
    render: (s) => (
      <CheckList label="Reduce motion" name="motion" value={s.reader.reduceMotion} onChange={set('reduceMotion')}
        options={MOTION_CHOICES.map((m) => ({ value: m, label: MOTION_INFO[m].name, hint: MOTION_INFO[m].hint }))} />
    ),
  },
  {
    id: 'underline', page: 'focus', section: 'terms', label: 'Underline key terms', keywords: 'bold key terms underline highlight',
    value: (s) => onOff(s.reader.underlineKeyTerms),
    render: (s) => <SwitchRow label="Underline key terms" checked={s.reader.underlineKeyTerms} onChange={set('underlineKeyTerms')} />,
  },
  {
    id: 'xp', page: 'motivation', section: 'numbers', label: 'Show XP', keywords: 'points score gamification',
    value: (s) => onOff(s.reader.showXp),
    render: (s) => <SwitchRow label="Show XP" checked={s.reader.showXp} onChange={set('showXp')} />,
  },
  {
    id: 'streak', page: 'motivation', section: 'numbers', label: 'Show streak', keywords: 'days in a row',
    value: (s) => onOff(s.reader.showStreak),
    render: (s) => <SwitchRow label="Show streak" checked={s.reader.showStreak} onChange={set('showStreak')} />,
  },
  {
    id: 'celebrations', page: 'motivation', section: 'numbers', label: 'Celebrations', keywords: 'confetti animation celebrate',
    value: (s) => onOff(s.reader.celebrations),
    render: (s) => <SwitchRow label="Celebrations" checked={s.reader.celebrations} onChange={set('celebrations')} />,
  },
  {
    id: 'quizzes', page: 'motivation', section: 'learning', label: 'Quiz checks', keywords: 'quiz question test recall',
    value: (s) => onOff(s.reader.quizzes),
    render: (s) => <SwitchRow label="Quiz checks" checked={s.reader.quizzes} onChange={set('quizzes')} />,
  },
  {
    id: 'sync', page: 'data', section: 'sync', label: 'Sync', keywords: 'sign in account google devices cloud league', when: (s) => s.account.available,
    value: (s) => (s.account.user ? s.account.syncLine : 'Signed out'),
    render: (s) => <SyncRows account={s.account} />,
  },
  { id: 'backup', page: 'data', section: 'backup', label: 'Backup', keywords: 'export import file move device', value: (s) => `${s.completed} lessons`, render: () => <BackupRows /> },
  { id: 'reset', page: 'data', section: 'reset', label: 'Reset progress', keywords: 'danger erase delete reset clear', value: () => '', render: () => <ResetRows /> },
];

const applies = (setting: Setting, s: SettingsState) => !setting.when || setting.when(s);

/** The settings of one section of a page, in order, leaving out the ones that do not apply. */
export const settingsIn = (page: PageId, section: string, s: SettingsState) => SETTINGS.filter((x) => x.page === page && x.section === section && applies(x, s));

/** Every applicable setting whose label or keywords hold every word of `query`. */
export function searchSettings(s: SettingsState, query: string): Setting[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return SETTINGS.filter((x) => applies(x, s) && words.every((w) => `${x.label} ${x.keywords}`.toLowerCase().includes(w)));
}
