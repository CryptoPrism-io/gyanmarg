import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { LogIn, LogOut, RefreshCw, Trophy, UserRound } from 'lucide-react';
import { KEYS } from '@/state/keys';
import { isSyncConfigured, loadSync, useSession } from '@/sync/session';

type Engine = Awaited<ReturnType<typeof loadSync>>;

/** A device that signed in before shows the account icon while Firebase reports back, not a "Sign in" that flips. */
const signedInBefore = (): boolean => {
  try {
    return localStorage.getItem(KEYS.sync) === 'on';
  } catch {
    return false;
  }
};

const syncLine = (status: string, error: string | null, at: string | null): string =>
  status === 'syncing' ? 'Syncing…'
  : status === 'error' ? `Not synced: ${error ?? 'unknown error'}`
  : at ? `Synced at ${new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
  : 'Waiting to sync';

/**
 * Sign-in from the top bar on every screen. Signed out it is one "Sign in" button; signed in it is the reader's
 * picture (or initial) opening a small menu: who, sync state, Sync now, League, Settings, Sign out.
 * Firebase starts downloading when the pointer or focus reaches the button, so the Google popup opens inside the
 * click itself, where browsers allow it.
 */
export function AccountButton() {
  const session = useSession();
  const engine = useRef<Engine | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  const warm = () => {
    if (engine.current) return;
    void loadSync().then((m) => (engine.current = m), () => {});
  };

  const run = async (action: (m: Engine) => Promise<void>) => {
    setBusy(true);
    try {
      await action(engine.current ?? (engine.current = await loadSync()));
    } catch {
      /* the session shows sync errors; a failed download leaves the button to try again */
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    wrap.current?.querySelector<HTMLElement>('[data-testid=account-menu] :is(button:not(:disabled), a)')?.focus();
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!isSyncConfigured) return null;

  const user = session.user;
  if (!user && (session.ready || !signedInBefore())) {
    return (
      <button
        type="button"
        data-testid="nav-sign-in"
        onPointerEnter={warm}
        onFocus={warm}
        onPointerDown={warm}
        onClick={() => void run((m) => m.signIn())}
        disabled={busy}
        aria-label="Sign in with Google to sync your progress and join a league"
        className="icon-btn shrink-0 md:inline-flex md:w-auto md:items-center md:gap-2 md:border md:border-rule md:px-3 md:text-ink"
      >
        <LogIn size={19} strokeWidth={1.6} aria-hidden />
        <span className="hidden font-sans text-[14px] md:inline">Sign in</span>
      </button>
    );
  }

  const name = user?.displayName || user?.email || 'Your account';
  return (
    <div ref={wrap} className="relative shrink-0">
      <button
        ref={trigger}
        type="button"
        data-testid="nav-account"
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={user ? `Account: ${name}` : 'Account'}
        onClick={() => setOpen((o) => !o)}
        className="icon-btn"
      >
        {user?.photoURL ? (
          <img src={user.photoURL} alt="" referrerPolicy="no-referrer" className="h-7 w-7 border border-rule object-cover" />
        ) : user ? (
          <span aria-hidden className="grid h-7 w-7 place-items-center border border-rule font-sans text-[13px] text-ink">{name.trim()[0]?.toUpperCase()}</span>
        ) : (
          <UserRound size={19} strokeWidth={1.6} aria-hidden />
        )}
      </button>
      {open && (
        <div data-testid="account-menu" className="fixed inset-x-4 top-[calc(3.5rem+env(safe-area-inset-top))] z-40 border md:absolute md:inset-x-auto md:right-0 md:top-full md:mt-2 md:w-72 border-rule bg-surface p-4 font-sans text-[14px] text-ink shadow-lg">
          <p className="truncate text-[15px] text-head">{user ? name : 'Checking your account…'}</p>
          {user?.email && user.displayName && <p className="truncate text-[13px] text-ink-2">{user.email}</p>}
          {user && (
            <p className="mt-1 text-[13px] text-ink-2" role="status" data-testid="account-sync">
              {syncLine(session.status, session.error, session.lastSyncAt)}
            </p>
          )}
          <div className="mt-3 grid gap-1 border-t border-rule pt-3">
            <button type="button" disabled={!user || busy || session.status === 'syncing'} onClick={() => void run((m) => m.syncNow())}
              className="flex min-h-11 items-center gap-3 px-1 text-left hover:text-head disabled:opacity-50">
              <RefreshCw size={17} strokeWidth={1.6} aria-hidden /> Sync now
            </button>
            <Link to="/you?tab=league" onClick={() => setOpen(false)} className="flex min-h-11 items-center gap-3 px-1 hover:text-head">
              <Trophy size={17} strokeWidth={1.6} aria-hidden /> Your league
            </Link>
            <Link to="/settings?g=data" onClick={() => setOpen(false)} className="flex min-h-11 items-center gap-3 px-1 hover:text-head">
              <UserRound size={17} strokeWidth={1.6} aria-hidden /> Sync and backup settings
            </Link>
            <button type="button" data-testid="account-sign-out" disabled={!user || busy}
              onClick={() => void run((m) => m.signOut()).then(() => setOpen(false))}
              className="flex min-h-11 items-center gap-3 px-1 text-left hover:text-head disabled:opacity-50">
              <LogOut size={17} strokeWidth={1.6} aria-hidden /> Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
