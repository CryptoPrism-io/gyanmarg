import { saveFile } from '@/lib/saveFile';
import { appleSignIn } from '@/native/platform';
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Download, LogIn, LogOut, RefreshCw, Trophy, Upload } from 'lucide-react';
import { KEYS } from '@/state/keys';
import { toPrefsData, toProgressData } from '@/state/migrate';
import { usePrefs } from '@/state/prefs';
import { useProgress } from '@/state/progress';
import type { SessionUser } from '@/sync/session';
import { initialOf, nameOf, type Account } from '@/sync/useAccount';
import { ActionRow, LinkRow } from './controls';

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

function Avatar({ user, size }: { user: SessionUser; size: 'sm' | 'lg' }) {
  const box = size === 'lg' ? 'h-14 w-14 text-[22px]' : 'h-10 w-10 text-[16px]';
  return user.photoURL
    ? <img src={user.photoURL} alt="" referrerPolicy="no-referrer" className={`${box} shrink-0 border border-rule object-cover`} />
    : <span aria-hidden className={`${box} grid shrink-0 place-items-center border border-rule bg-surface-2 font-sans text-ink`}>{initialOf(user)}</span>;
}

/**
 * The card at the top of Settings. Signed in: picture, name and sync time, opening Your data. Signed out: what
 * signing in gives, and the sign-in button itself. The caller leaves it out when sign-in is not set up.
 */
export function AccountCard({ account }: { account: Account }) {
  const { user } = account;
  if (user) {
    return (
      <Link to="/settings/data" state={{ from: '/settings' }} data-testid="account-card"
        className="flex min-h-[76px] items-center gap-4 border border-rule bg-surface px-4 py-3 transition-colors hover:bg-surface-2">
        <Avatar user={user} size="lg" />
        <span className="min-w-0">
          <span className="block truncate text-[19px] text-head">{nameOf(user)}</span>
          <span className="block truncate font-sans text-[13px] text-ink-2">{account.syncedAt ? `Synced ${account.syncedAt}` : account.syncLine} · Sync, league, backup</span>
        </span>
        <ChevronRight size={17} strokeWidth={1.6} aria-hidden className="ml-auto shrink-0 text-ink-3" />
      </Link>
    );
  }
  return (
    <div data-testid="account-card" className="border border-rule bg-surface px-4 py-3">
      {account.signedOut ? (
        <>
          <p className="text-[19px] text-head">Sign in to keep your place</p>
          <p className="mt-0.5 font-sans text-[13px] leading-snug text-ink-2">Your progress stays the same on every device, and you can join a weekly league. Reading never waits for it.</p>
          <button type="button" className="btn mt-3" disabled={account.busy} onPointerEnter={account.warm} onFocus={account.warm}
            onClick={() => void account.signIn()} data-testid="account-card-sign-in">
            <LogIn size={16} aria-hidden /> Sign in with Google
          </button>
          {appleSignIn && (
            <button type="button" className="btn ml-2 mt-3" disabled={account.busy} onClick={() => void account.signIn('apple')} data-testid="account-card-sign-in-apple">
              <LogIn size={16} aria-hidden /> Sign in with Apple
            </button>
          )}
          {account.error && <p className="mt-2 font-sans text-[13px] text-danger" role="status">{account.error}</p>}
        </>
      ) : (
        <p className="py-3 font-sans text-[14px] text-ink-2">Checking your account…</p>
      )}
    </div>
  );
}

/** Your data's account rows. Only rendered when sign-in is set up on this build. */
export function SyncRows({ account }: { account: Account }) {
  const { user } = account;
  if (user) {
    return (
      <>
        <div className="flex min-h-[64px] items-center gap-3 px-4 py-2">
          <Avatar user={user} size="sm" />
          <span className="min-w-0">
            <span className="block truncate text-[17px] text-head">{nameOf(user)}</span>
            {user.email && user.displayName && <span className="block truncate font-sans text-[13px] text-ink-2">{user.email}</span>}
          </span>
        </div>
        <ActionRow onClick={() => void account.syncNow()} disabled={account.busy || account.syncing} value={<span role="status" data-testid="sync-status">{account.syncLine}</span>}>
          <RefreshCw size={17} strokeWidth={1.6} aria-hidden /> Sync now
        </ActionRow>
        <LinkRow to="/you?tab=league" label="Your league" icon={Trophy} />
        <ActionRow onClick={() => void account.signOut()} disabled={account.busy} testId="sign-out">
          <LogOut size={17} strokeWidth={1.6} aria-hidden /> Sign out
        </ActionRow>
      </>
    );
  }
  return (
    <>
      <ActionRow onClick={() => void account.signIn()} disabled={account.busy || !account.signedOut} testId="sign-in">
        <LogIn size={17} strokeWidth={1.6} aria-hidden /> {account.signedOut ? 'Sign in with Google' : 'Checking your account…'}
      </ActionRow>
      {appleSignIn && account.signedOut && (
        <ActionRow onClick={() => void account.signIn('apple')} disabled={account.busy} testId="sign-in-apple">
          <LogIn size={17} strokeWidth={1.6} aria-hidden /> Sign in with Apple
        </ActionRow>
      )}
    </>
  );
}

export function BackupRows() {
  const file = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const completed = useProgress((s) => s.completed.length);

  const exportBackup = () => {
    const backup: Backup = {
      version: '2',
      exportDate: new Date().toISOString(),
      stores: { user: readKey(KEYS.prefs), progress: readKey(KEYS.progress), habits: readKey(KEYS.habits), spacedRepetition: readKey(KEYS.spacedRepetition) },
    };
    const file = new File([JSON.stringify(backup, null, 2)], `polymind-backup-${backup.exportDate.slice(0, 10)}.json`, { type: 'application/json' });
    void saveFile(file).then(
      (saved) => saved && setMessage(`Saved a backup of ${completed} read lessons.`),
      () => setMessage('The backup could not be saved.'),
    );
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
    <>
      <ActionRow onClick={exportBackup}><Download size={17} strokeWidth={1.6} aria-hidden /> Export backup</ActionRow>
      <ActionRow onClick={() => file.current?.click()}><Upload size={17} strokeWidth={1.6} aria-hidden /> Import backup</ActionRow>
      <input ref={file} type="file" accept="application/json,.json" className="hidden" aria-label="Backup file to import"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = '';
          if (picked) void importBackup(picked);
        }} />
      <p role="status" data-testid="backup-status" className={message ? 'px-4 py-2.5 font-sans text-[14px] text-ink' : 'sr-only'}>{message}</p>
    </>
  );
}

/** Reset sits alone at the bottom of Your data, in red, and asks before it erases. */
export function ResetRows() {
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState(false);
  const completed = useProgress((s) => s.completed.length);

  const erase = () => {
    useProgress.getState().reset();
    usePrefs.getState().reset();
    setConfirming(false);
    setDone(true);
  };

  return (
    <div data-testid="danger-zone">
      {confirming ? (
        <div role="alertdialog" aria-labelledby="reset-ask" className="px-4 py-3">
          <p id="reset-ask" className="text-[17px] text-ink">Erase {completed} read lessons and your settings?</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" className="btn btn-ghost border-danger text-danger" onClick={erase} data-testid="reset-confirm">Erase everything</button>
            <button type="button" className="btn btn-ghost" onClick={() => setConfirming(false)} autoFocus>Cancel</button>
          </div>
        </div>
      ) : (
        <ActionRow danger onClick={() => { setDone(false); setConfirming(true); }} testId="reset">Reset progress</ActionRow>
      )}
      <p role="status" className={done ? 'border-t border-rule px-4 py-2.5 font-sans text-[14px] text-ink' : 'sr-only'}>{done ? 'Progress and reading choices are reset on this device.' : ''}</p>
    </div>
  );
}
