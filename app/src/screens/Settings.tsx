import { useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Download, LogOut, RefreshCw, Upload } from 'lucide-react';
import { Toggle } from '@/components/atoms/Toggle';
import { READER_MODE_INFO } from '@/reader/layouts';
import { KEYS } from '@/state/keys';
import { THEME_LABEL } from '@/app/theme';
import { READER_LIMITS, READER_MODES, THEME_CHOICES, toPrefsData, toProgressData, type ReaderPrefs } from '@/state/migrate';
import { usePrefs } from '@/state/prefs';
import { useProgress } from '@/state/progress';
import { isSyncConfigured, loadSync, useSession } from '@/sync/session';

/** The backup format the old Profile screen wrote, kept so files from either version import into the other. */
interface Backup {
  version: string;
  exportDate: string;
  stores: { user: unknown; progress: unknown; habits: unknown; spacedRepetition: unknown };
}

const readKey = (key: string): unknown => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  } catch {
    return null;
  }
};

/** Persisted values are `{ state, version }`; a bare state object is accepted too. */
const stateOf = (v: unknown): unknown => (v && typeof v === 'object' && 'state' in v ? (v as { state: unknown }).state : v);

function Section({ title, children, description }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="border-t border-rule py-8">
      <h2 className="text-[24px] font-normal text-ink">{title}</h2>
      {description && <p className="mt-1 italic text-ink-2">{description}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

const button = 'btn btn-ghost';
const primary = 'btn';

function Appearance() {
  const theme = usePrefs((s) => s.reader.theme);
  const setReader = usePrefs((s) => s.setReader);
  return (
    <Section title="Theme" description="Auto follows your device.">
      <div role="radiogroup" aria-label="Theme" className="inline-flex rounded-full border border-rule p-1">
        {THEME_CHOICES.map((choice) => (
          <button
            key={choice}
            type="button"
            role="radio"
            aria-checked={theme === choice}
            onClick={() => setReader({ theme: choice })}
            className={`min-h-11 min-w-[5.5rem] rounded-full px-4 font-sans text-[14px] transition-colors ${theme === choice ? 'bg-accent font-semibold text-accent-ink' : 'text-ink-2 hover:bg-surface-2 hover:text-ink'}`}
          >
            {THEME_LABEL[choice]}
          </button>
        ))}
      </div>
    </Section>
  );
}

function Reading() {
  const reader = usePrefs((s) => s.reader);
  const setReader = usePrefs((s) => s.setReader);
  const set = <K extends keyof ReaderPrefs>(key: K) => (value: ReaderPrefs[K]) => setReader({ [key]: value });

  return (
    <Section title="Reading">
      <fieldset>
        <legend className="mb-2 italic text-ink-2">Reading mode</legend>
        {READER_MODES.map((mode) => (
          <label key={mode} className="flex min-h-[56px] cursor-pointer items-center gap-3 py-2">
            <input type="radio" name="mode" value={mode} checked={reader.mode === mode} onChange={() => setReader({ mode })} className="h-5 w-5 shrink-0 accent-[var(--pm-accent)]" />
            <span>
              <span className="block text-[16px] text-ink">{READER_MODE_INFO[mode].name}</span>
              <span className="block text-[14px] italic leading-snug text-ink-2">{READER_MODE_INFO[mode].hint}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <div className="mt-4 divide-y divide-rule">
        <Toggle label="Open the next lesson by itself" hint="A few seconds after the last card, unless you stay." checked={reader.autoNext} onChange={set('autoNext')} />
        <Toggle label="Keep going after a module" hint="When a module ends, continue into a related one." checked={reader.endless} onChange={set('endless')} />
        <Toggle label="Show XP" checked={reader.showXp} onChange={set('showXp')} />
        <Toggle label="Show streak" checked={reader.showStreak} onChange={set('showStreak')} />
        <Toggle label="Celebrations" hint="A small animation when a lesson ends." checked={reader.celebrations} onChange={set('celebrations')} />
        <Toggle label="Quiz checks" hint="One quick question before a lesson ends. Never blocks Next." checked={reader.quizzes} onChange={set('quizzes')} />
      </div>

      <div className="mt-6">
        <label htmlFor="font-scale" className="flex items-baseline justify-between text-[16px] text-ink">
          Text size <span className="font-sans tabular-nums text-sm text-ink-2">{Math.round(reader.fontScale * 100)}%</span>
        </label>
        <input
          id="font-scale"
          type="range"
          min={READER_LIMITS.fontScale.min}
          max={READER_LIMITS.fontScale.max}
          step={READER_LIMITS.fontScale.step}
          value={reader.fontScale}
          onChange={(e) => setReader({ fontScale: Number(e.target.value) })}
          className="mt-3 h-11 w-full accent-[var(--pm-accent)]"
        />
        <p className="mt-2 leading-[1.62] text-ink" style={{ fontSize: `calc(1.0625rem * ${reader.fontScale})` }}>
          The quick reader keeps going, one card at a time.
        </p>
      </div>

      <div className="mt-6">
        <label htmlFor="wpm" className="flex items-baseline justify-between text-[16px] text-ink">
          Speed for Speed read and Read twice <span className="font-sans tabular-nums text-sm text-ink-2">{reader.wpm} words a minute</span>
        </label>
        <input
          id="wpm"
          type="range"
          min={READER_LIMITS.wpm.min}
          max={READER_LIMITS.wpm.max}
          step={READER_LIMITS.wpm.step}
          value={reader.wpm}
          onChange={(e) => setReader({ wpm: Number(e.target.value) })}
          className="mt-3 h-11 w-full accent-[var(--pm-accent)]"
        />
      </div>

      <div className="mt-6">
        <label htmlFor="review-seconds" className="flex items-baseline justify-between text-[16px] text-ink">
          Review time in Read twice
          <span className="font-sans tabular-nums text-sm text-ink-2">{reader.reviewSeconds === 'auto' ? 'By card length' : `${reader.reviewSeconds} seconds`}</span>
        </label>
        <p className="text-sm text-ink-2">How long a card stays up after its fast pass. The far left scales with the card: 3 to 10 seconds.</p>
        <input
          id="review-seconds"
          type="range"
          min={READER_LIMITS.reviewSeconds.min - 1}
          max={READER_LIMITS.reviewSeconds.max}
          step={1}
          value={reader.reviewSeconds === 'auto' ? READER_LIMITS.reviewSeconds.min - 1 : reader.reviewSeconds}
          aria-valuetext={reader.reviewSeconds === 'auto' ? 'By card length' : `${reader.reviewSeconds} seconds`}
          onChange={(e) => {
            const value = Number(e.target.value);
            setReader({ reviewSeconds: value < READER_LIMITS.reviewSeconds.min ? 'auto' : value });
          }}
          className="mt-3 h-11 w-full accent-[var(--pm-accent)]"
        />
      </div>
    </Section>
  );
}

function Account() {
  const session = useSession();
  const [busy, setBusy] = useState(false);

  if (!isSyncConfigured) {
    return (
      <Section title="Sync" description="Your progress lives on this device. Use a backup file to move it.">
        <p className="text-sm text-ink-2">Sign-in is not set up on this build.</p>
      </Section>
    );
  }

  const run = (action: (m: Awaited<ReturnType<typeof loadSync>>) => Promise<void>) => async () => {
    setBusy(true);
    try {
      await action(await loadSync());
    } catch {
      // The session reports sync errors; a failed engine download leaves the button to try again.
    } finally {
      setBusy(false);
    }
  };

  const status =
    session.status === 'syncing' ? 'Syncing…'
    : session.status === 'error' ? `Not synced: ${session.error ?? 'unknown error'}`
    : session.lastSyncAt ? `Synced at ${new Date(session.lastSyncAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
    : 'Waiting to sync';

  return (
    <Section title="Sync" description="Optional. Sign in to keep progress the same on every device. Reading never waits for it.">
      {session.user ? (
        <div className="space-y-4">
          <p className="text-[16px] text-ink">
            Signed in as {session.user.displayName ?? session.user.email}
            <span className="block text-sm text-ink-2" role="status" data-testid="sync-status">{status}</span>
          </p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className={button} disabled={busy || session.status === 'syncing'} onClick={run((m) => m.syncNow())}>
              <RefreshCw size={16} aria-hidden /> Sync now
            </button>
            <button type="button" className={button} disabled={busy} onClick={run((m) => m.signOut())}>
              <LogOut size={16} aria-hidden /> Sign out
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <button type="button" className={primary} disabled={busy} onClick={run((m) => m.signIn())} data-testid="sign-in">
            Sign in with Google
          </button>
          {session.status === 'error' && <p className="text-sm text-danger" role="status">{session.error}</p>}
        </div>
      )}
    </Section>
  );
}

function Backups() {
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const completed = useProgress((s) => s.completed.length);

  const exportBackup = () => {
    const backup: Backup = {
      version: '2',
      exportDate: new Date().toISOString(),
      stores: { user: readKey(KEYS.prefs), progress: readKey(KEYS.progress), habits: readKey(KEYS.habits), spacedRepetition: readKey(KEYS.spacedRepetition) },
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `polymind-backup-${backup.exportDate.slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setMessage(`Saved a backup of ${completed} read lessons.`);
  };

  // Importing merges: a backup adds lessons and keeps the higher XP, and never removes what this device has.
  const importBackup = async (picked: File) => {
    try {
      const backup = JSON.parse(await picked.text()) as Partial<Backup>;
      if (!backup.stores) throw new Error('not a Polymind backup');
      const before = useProgress.getState().completed.length;
      useProgress.getState().mergeIn(toProgressData(stateOf(backup.stores.progress)));
      usePrefs.getState().mergeIn(toPrefsData(stateOf(backup.stores.user)));
      for (const [key, value] of [[KEYS.spacedRepetition, backup.stores.spacedRepetition], [KEYS.habits, backup.stores.habits]] as const) {
        if (value && localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify(value));
      }
      const added = useProgress.getState().completed.length - before;
      setMessage(added > 0 ? `Imported. ${added} more lessons are marked read.` : 'Imported. Nothing new was in the file.');
    } catch (error) {
      setMessage(`That file could not be read (${error instanceof Error ? error.message : 'unknown error'}).`);
    }
  };

  const reset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    useProgress.getState().reset();
    usePrefs.getState().reset();
    setConfirmReset(false);
    setMessage('Progress and reading choices are reset on this device.');
  };

  return (
    <Section title="Your progress" description={`${completed} lessons read on this device.`}>
      <div className="flex flex-wrap gap-3">
        <button type="button" className={button} onClick={exportBackup}>
          <Download size={16} aria-hidden /> Export backup
        </button>
        <button type="button" className={button} onClick={() => file.current?.click()}>
          <Upload size={16} aria-hidden /> Import backup
        </button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          className="hidden"
          aria-label="Backup file to import"
          onChange={(e) => {
            const picked = e.target.files?.[0];
            e.target.value = '';
            if (picked) void importBackup(picked);
          }}
        />
      </div>
      <p className="mt-3 min-h-5 text-sm text-ink-2" role="status" data-testid="backup-status">{message}</p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={reset}
          onBlur={() => setConfirmReset(false)}
          className={`${button} ${confirmReset ? 'border-danger text-danger' : ''}`}
        >
          {confirmReset ? `Tap again to erase ${completed} read lessons` : 'Reset progress'}
        </button>
        {confirmReset && <span className="text-sm text-ink-2">Export a backup first if you may want it back.</span>}
      </div>
    </Section>
  );
}

export function Settings() {
  return (
    <div className="mx-auto w-full max-w-2xl px-5 pb-24 pt-8 md:px-8 md:pt-12">
      <h1 className="mb-6 text-[2rem] font-normal leading-tight tracking-[-0.01em] text-ink md:text-[2.75rem]">Settings</h1>
      <Appearance />
      <Reading />
      <Account />
      <Backups />
      <footer className="flex flex-wrap gap-x-6 gap-y-2 border-t border-rule pt-6 font-sans text-sm text-ink-2">
        <Link to="/privacy" className="inline-flex min-h-11 items-center underline-offset-4 hover:text-ink hover:underline">Privacy</Link>
        <Link to="/terms" className="inline-flex min-h-11 items-center underline-offset-4 hover:text-ink hover:underline">Terms</Link>
      </footer>
    </div>
  );
}
