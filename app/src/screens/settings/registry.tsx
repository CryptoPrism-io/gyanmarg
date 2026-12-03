import type { ReactNode } from 'react';
import { Toggle } from '@/components/atoms/Toggle';
import { LIBRARY_VIEWS, MEASURES, MOTION_CHOICES, READER_FONTS, READER_LIMITS, RULERS, type LibraryViewChoice, type ReaderPrefs } from '@/state/migrate';
import { usePrefs } from '@/state/prefs';
import { READER_MODE_INFO } from '@/state/modes';
import { withPalette } from '@/state/presets';
import { isSyncConfigured } from '@/sync/session';
import { BackupRow, DangerZone, SyncRow } from './Data';
import { Choice, ModeCards, PalettePicker, Range, Row } from './controls';
import { BODY_PX, FONT_INFO, MEASURE_INFO, PALETTE_INFO, changeReader, percent, spacingLabel } from './looks';

export type GroupId = 'look' | 'read' | 'focus' | 'learn' | 'data';

export interface Group {
  id: GroupId;
  name: string;
  sub: string;
  /** One line saying what is set now, shown in the index. */
  summary: (r: ReaderPrefs) => string;
}

export const GROUPS: readonly Group[] = [
  { id: 'look', name: 'How it looks', sub: 'Colours and type, for your eyes and your room.', summary: (r) => `${PALETTE_INFO[r.palette].name} · ${percent(r.fontScale)} · ${FONT_INFO[r.font].name}` },
  { id: 'read', name: 'How you read', sub: 'The shape of a lesson and what happens when it ends.', summary: (r) => `${READER_MODE_INFO[r.mode].name}${READER_MODE_INFO[r.mode].uses.includes('wpm') ? ` · ${r.wpm} wpm` : ''}` },
  { id: 'focus', name: 'Help me focus', sub: 'Fewer distractions, steadier eyes.', summary: (r) => (r.ruler === 'off' ? 'No ruler' : r.ruler === 'line' ? 'Line ruler' : 'Focus ruler') },
  { id: 'learn', name: 'Learning extras', sub: 'Help it stick, without slowing you down.', summary: (r) => `Quiz checks ${r.quizzes ? 'on' : 'off'}` },
  { id: 'data', name: 'Your data', sub: 'Progress lives on this device.', summary: () => (isSyncConfigured ? 'Sync, backup, reset' : 'Backup, reset') },
];

export interface Setting {
  id: string;
  group: GroupId;
  label: string;
  /** Extra words search matches, beyond the label. */
  keywords: string;
  /** Left out when it does not apply: speed outside the paced modes, sync when sign-in is off. */
  when?: (r: ReaderPrefs) => boolean;
  render: (r: ReaderPrefs) => ReactNode;
}

const VIEW_LABEL: Record<LibraryViewChoice, string> = { auto: 'Auto', list: 'List', grid: 'Grid', shelves: 'Shelves', stack: 'Stack', spines: 'Spines' };

/** How the Library lays out its books. Kept outside `reader`, so it reads the store itself. */
function LibraryViewRow() {
  const view = usePrefs((s) => s.libraryView);
  const setView = usePrefs((s) => s.setLibraryView);
  return (
    <Row label="Library view" hint="Auto shows a list on phones and spines on wider screens." stack>
      <Choice label="Library view" name="library-view" value={view} onChange={setView} options={LIBRARY_VIEWS.map((v) => ({ value: v, label: VIEW_LABEL[v] }))} />
    </Row>
  );
}

const set = <K extends keyof ReaderPrefs>(key: K) => (value: ReaderPrefs[K]) => changeReader({ [key]: value });
const uses = (r: ReaderPrefs, s: 'wpm' | 'reviewSeconds') => READER_MODE_INFO[r.mode].uses.includes(s);
const reviewText = (r: ReaderPrefs) => (r.reviewSeconds === 'auto' ? 'By card length' : `${r.reviewSeconds} seconds`);

export const SETTINGS: readonly Setting[] = [
  {
    id: 'palette', group: 'look', label: 'Palette', keywords: 'theme colour color dark light sepia night contrast cyanotype folio',
    render: (r) => <Row label="Palette" hint="Sets the colours of the whole app." stack><PalettePicker value={r.palette} onChange={(p) => changeReader(withPalette(p))} /></Row>,
  },
  {
    id: 'sunset', group: 'look', label: 'Switch to Night after sunset', keywords: 'night dark evening auto time',
    render: (r) => <Toggle label="Switch to Night after sunset" hint="From 7 in the evening to 6 in the morning." checked={r.nightAfterSunset} onChange={set('nightAfterSunset')} />,
  },
  {
    id: 'font', group: 'look', label: 'Font', keywords: 'typeface dyslexia atkinson lexend newsreader serif',
    render: (r) => (
      <Row label="Font" hint="Lexend and Atkinson are built for easier reading." stack>
        <Choice label="Font" name="font" value={r.font} onChange={set('font')} options={READER_FONTS.map((f) => ({ value: f, label: FONT_INFO[f].name }))} />
      </Row>
    ),
  },
  {
    id: 'size', group: 'look', label: 'Text size', keywords: 'font size bigger smaller zoom',
    render: (r) => <Range id="s-size" label="Text size" shown={`${percent(r.fontScale)} · ${Math.round(BODY_PX * r.fontScale)}px`} value={r.fontScale} {...READER_LIMITS.fontScale} onChange={set('fontScale')} />,
  },
  {
    id: 'line-height', group: 'look', label: 'Line height', keywords: 'line spacing leading',
    render: (r) => <Range id="s-lh" label="Line height" shown={r.lineHeight.toFixed(2)} value={r.lineHeight} {...READER_LIMITS.lineHeight} onChange={set('lineHeight')} />,
  },
  {
    id: 'letters', group: 'look', label: 'Letter spacing', keywords: 'tracking dyslexia letters',
    render: (r) => <Range id="s-ls" label="Letter spacing" shown={spacingLabel(r.letterSpacing)} value={r.letterSpacing} {...READER_LIMITS.letterSpacing} onChange={set('letterSpacing')} />,
  },
  {
    id: 'width', group: 'look', label: 'Line width', keywords: 'measure column length narrow wide',
    render: (r) => (
      <Row label="Line width" hint="Shorter lines are easier to track.">
        <Choice label="Line width" name="measure" value={r.measure} onChange={set('measure')} options={MEASURES.map((m) => ({ value: m, label: MEASURE_INFO[m].name }))} />
      </Row>
    ),
  },
  { id: 'library-view', group: 'look', label: 'Library view', keywords: 'library list grid shelves stack spines covers books layout', render: () => <LibraryViewRow /> },
  {
    id: 'mode', group: 'read', label: 'Reading mode', keywords: 'mode reels pages article feed stories focus listen speed twice',
    render: (r) => <Row label="Reading mode" hint="The preview shows it." stack><ModeCards value={r.mode} onChange={set('mode')} /></Row>,
  },
  {
    id: 'wpm', group: 'read', label: 'Speed', keywords: 'wpm words a minute fast', when: (r) => uses(r, 'wpm'),
    render: (r) => <Range id="s-wpm" label="Speed" hint={`For ${READER_MODE_INFO[r.mode].name}.`} shown={`${r.wpm} words a minute`} value={r.wpm} {...READER_LIMITS.wpm} onChange={set('wpm')} />,
  },
  {
    id: 'review', group: 'read', label: 'Review time', keywords: 'seconds read twice hold', when: (r) => uses(r, 'reviewSeconds'),
    render: (r) => (
      <Range id="s-review" label="Review time" hint="How long a card stays up after its fast pass. Far left scales with the card: 3 to 10 seconds."
        shown={reviewText(r)} valueText={reviewText(r)} min={READER_LIMITS.reviewSeconds.min - 1} max={READER_LIMITS.reviewSeconds.max} step={1}
        value={r.reviewSeconds === 'auto' ? READER_LIMITS.reviewSeconds.min - 1 : r.reviewSeconds}
        onChange={(v) => changeReader({ reviewSeconds: v < READER_LIMITS.reviewSeconds.min ? 'auto' : v })} />
    ),
  },
  {
    id: 'paced-note', group: 'read', label: 'Speed and review time', keywords: 'wpm words a minute review seconds', when: (r) => !uses(r, 'wpm'),
    render: () => <p className="border-t border-rule py-3 text-[14px] italic text-ink-2">Speed and review time appear when you pick Speed read or Read twice.</p>,
  },
  {
    id: 'auto-next', group: 'read', label: 'Open the next lesson by itself', keywords: 'auto next continue countdown',
    render: (r) => <Toggle label="Open the next lesson by itself" hint="A few seconds after the last card, unless you stay." checked={r.autoNext} onChange={set('autoNext')} />,
  },
  {
    id: 'endless', group: 'read', label: 'Keep going after a module', keywords: 'endless continue related module',
    render: (r) => <Toggle label="Keep going after a module" hint="When a module ends, continue into a related one." checked={r.endless} onChange={set('endless')} />,
  },
  {
    id: 'motion', group: 'focus', label: 'Reduce motion', keywords: 'animation calm still movement',
    render: (r) => (
      <Row label="Reduce motion" hint="No sliding, pulsing or confetti. Device follows your system setting.">
        <Choice label="Reduce motion" name="motion" value={r.reduceMotion} onChange={set('reduceMotion')}
          options={MOTION_CHOICES.map((m) => ({ value: m, label: m === 'system' ? 'Device' : m === 'on' ? 'On' : 'Off' }))} />
      </Row>
    ),
  },
  {
    id: 'ruler', group: 'focus', label: 'Reading ruler', keywords: 'ruler focus line guide dyslexia',
    render: (r) => (
      <Row label="Reading ruler" hint="Line: a soft band marks your line. Focus: dims all but the current passage.">
        <Choice label="Reading ruler" name="ruler" value={r.ruler} onChange={set('ruler')}
          options={RULERS.map((m) => ({ value: m, label: m === 'off' ? 'Off' : m === 'line' ? 'Line' : 'Focus' }))} />
      </Row>
    ),
  },
  {
    id: 'underline', group: 'focus', label: 'Underline key terms', keywords: 'bold key terms underline highlight',
    render: (r) => <Toggle label="Underline key terms" hint="Key terms carry a line as well as colour." checked={r.underlineKeyTerms} onChange={set('underlineKeyTerms')} />,
  },
  { id: 'xp', group: 'focus', label: 'Show XP', keywords: 'points score gamification', render: (r) => <Toggle label="Show XP" hint="Points in the top bar." checked={r.showXp} onChange={set('showXp')} /> },
  { id: 'streak', group: 'focus', label: 'Show streak', keywords: 'days in a row', render: (r) => <Toggle label="Show streak" hint="Days in a row." checked={r.showStreak} onChange={set('showStreak')} /> },
  {
    id: 'celebrations', group: 'focus', label: 'Celebrations', keywords: 'confetti animation celebrate',
    render: (r) => <Toggle label="Celebrations" hint="A small animation when a lesson ends." checked={r.celebrations} onChange={set('celebrations')} />,
  },
  {
    id: 'quizzes', group: 'learn', label: 'Quiz checks', keywords: 'quiz question test recall',
    render: (r) => <Toggle label="Quiz checks" hint="One quick question before a lesson ends. Never blocks Next." checked={r.quizzes} onChange={set('quizzes')} />,
  },
  { id: 'sync', group: 'data', label: 'Sync', keywords: 'sign in account google devices cloud', when: () => isSyncConfigured, render: () => <SyncRow /> },
  { id: 'backup', group: 'data', label: 'Backup', keywords: 'export import file move device', render: () => <BackupRow /> },
  { id: 'reset', group: 'data', label: 'Reset progress', keywords: 'danger erase delete reset clear', render: () => <DangerZone /> },
];

/** Settings in `group`, or across every group whose label or keywords hold every word of `query`. */
export function visibleSettings(r: ReaderPrefs, query: string, group: GroupId): Setting[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return SETTINGS.filter((s) => {
    if (s.when && !s.when(r)) return false;
    if (!words.length) return s.group === group;
    const text = `${s.label} ${s.keywords}`.toLowerCase();
    return words.every((w) => text.includes(w));
  });
}
