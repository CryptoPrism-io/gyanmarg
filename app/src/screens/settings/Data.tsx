import { useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Download, LogOut, RefreshCw, Upload } from 'lucide-react';
import { KEYS } from '@/state/keys';
import { toPrefsData, toProgressData } from '@/state/migrate';
import { usePrefs } from '@/state/prefs';
import { useProgress } from '@/state/progress';
import { loadSync, useSession } from '@/sync/session';
import { Row } from './controls';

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

/** Only rendered when sign-in is set up on this build. */
export function SyncRow() {
  const session = useSession();
  const [busy, setBusy] = useState(false);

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

  if (session.user) {
    return (
      <Row label={`Signed in as ${session.user.displayName ?? session.user.email}`} hint={status} stack>
        <span className="sr-only" role="status" data-testid="sync-status">{status}</span>
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn btn-ghost" disabled={busy || session.status === 'syncing'} onClick={run((m) => m.syncNow())}>
            <RefreshCw size={16} aria-hidden /> Sync now
          </button>
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={run((m) => m.signOut())}>
            <LogOut size={16} aria-hidden /> Sign out
          </button>
        </div>
      </Row>
    );
  }
  const showApple = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';
  return (
    <Row label="Sync" hint="Optional. Sign in to keep progress the same on every device. Reading never waits for it." stack>
      <div>
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn" disabled={busy} onClick={run((m) => m.signIn())} data-testid="sign-in">Sign in with Google</button>
          {showApple && (
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={run((m) => m.signInApple())} data-testid="sign-in-apple">Sign in with Apple</button>
          )}
        </div>
        {session.status === 'error' && <p className="mt-2 text-sm text-danger" role="status">{session.error}</p>}
      </div>
    </Row>
  );
}

export function BackupRow() {
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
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

  return (
    <Row label="Backup" hint={`${completed} lessons read on this device. A backup file moves them to another one.`} stack>
      <div>
        <div className="flex flex-wrap gap-3">
          <button type="button" className="btn btn-ghost" onClick={exportBackup}><Download size={16} aria-hidden /> Export backup</button>
          <button type="button" className="btn btn-ghost" onClick={() => file.current?.click()}><Upload size={16} aria-hidden /> Import backup</button>
          <input ref={file} type="file" accept="application/json,.json" className="hidden" aria-label="Backup file to import"
            onChange={(e) => {
              const picked = e.target.files?.[0];
              e.target.value = '';
              if (picked) void importBackup(picked);
            }} />
        </div>
        <p className="mt-2 min-h-5 text-sm text-ink-2" role="status" data-testid="backup-status">{message}</p>
      </div>
    </Row>
  );
}

export function DangerZone() {
  const session = useSession();
  const [confirming, setConfirming] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const completed = useProgress((s) => s.completed.length);

  const erase = () => {
    useProgress.getState().reset();
    usePrefs.getState().reset();
    setConfirming(false);
    setDone(true);
  };

  const deleteAccount = async () => {
    setDeleting(true);
    setDeleteError(null);
    try {
      await (await loadSync()).deleteAccount();
      setConfirmDelete(false);
      setDone(true);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Could not delete account. Sign out and sign in again, then retry.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <section aria-labelledby="danger-title" className="mt-2 rounded-md border border-danger/50 p-4" data-testid="danger-zone">
      <h3 id="danger-title" className="text-[17px] font-medium text-ink">Danger zone</h3>
      <p className="mt-1 text-[14px] italic text-ink-2">Reset erases every lesson read, your XP, streak and reading choices on this device. Export a backup first if you may want them back.</p>
      {confirming ? (
        <div role="alertdialog" aria-labelledby="reset-ask" className="mt-3 flex flex-wrap items-center gap-3">
          <p id="reset-ask" className="w-full text-[15px] text-ink">Erase {completed} read lessons and your settings?</p>
          <button type="button" className="btn btn-ghost border-danger text-ink" onClick={erase} data-testid="reset-confirm">Erase everything</button>
          <button type="button" className="btn btn-ghost" onClick={() => setConfirming(false)} autoFocus>Cancel</button>
        </div>
      ) : (
        <button type="button" className="btn btn-ghost mt-3 border-danger text-ink" onClick={() => { setDone(false); setConfirming(true); }} data-testid="reset">
          Reset progress…
        </button>
      )}
      {session.user && (
        <div className="mt-4 border-t border-danger/30 pt-4">
          <p className="text-[14px] italic text-ink-2">Permanently delete your Polymind sign-in account and clear all local data on this device.</p>
          {confirmDelete ? (
            <div role="alertdialog" aria-labelledby="delete-account-ask" className="mt-3 flex flex-wrap items-center gap-3">
              <p id="delete-account-ask" className="w-full text-[15px] text-ink">Delete your account permanently? This cannot be undone.</p>
              <button type="button" className="btn btn-ghost border-danger text-ink" disabled={deleting} onClick={deleteAccount} data-testid="delete-account-confirm">
                {deleting ? 'Deleting…' : 'Delete account'}
              </button>
              <button type="button" className="btn btn-ghost" disabled={deleting} onClick={() => setConfirmDelete(false)} autoFocus>Cancel</button>
            </div>
          ) : (
            <button type="button" className="btn btn-ghost mt-3 border-danger text-ink" onClick={() => { setDeleteError(null); setConfirmDelete(true); }} data-testid="delete-account">
              Delete account…
            </button>
          )}
          {deleteError && <p className="mt-2 text-sm text-danger" role="status">{deleteError}</p>}
        </div>
      )}
      <p className="mt-2 min-h-5 text-sm text-ink-2" role="status">{done ? 'Progress and reading choices are reset on this device.' : ''}</p>
    </section>
  );
}
