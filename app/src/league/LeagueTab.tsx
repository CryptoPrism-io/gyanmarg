import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { openShare } from '@/share/open';
import type { SessionUser } from '@/sync/session';
import { getLeague, joinLeague, leaveLeague, LeagueError } from './api';
import { syncReadingLog, useLeagueSession } from './session';
import { TIERS, TIER_NAMES, type LeagueMember, type LeagueView, type TierId } from './types';

const NAME_MIN = 2;
const NAME_MAX = 24;

/** First name and surname initial from the Google profile ("Asha Rao" → "Asha R."), else the email's name. */
function defaultName(user: SessionUser): string {
  const parts = (user.displayName ?? '').trim().split(/\s+/).filter(Boolean);
  const name = parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.` : parts[0] ?? (user.email ?? '').split('@')[0];
  return name.slice(0, NAME_MAX);
}

function nameProblem(raw: string): string | null {
  const name = raw.trim();
  if (name.length < NAME_MIN) return `Use at least ${NAME_MIN} characters.`;
  if (name.length > NAME_MAX) return `Use at most ${NAME_MAX} characters.`;
  if (/(https?:\/\/|www\.|\.(com|net|org|io|in|co)\b)/i.test(name)) return 'Links cannot be names.';
  return null;
}

const tierAt = (tier: TierId, step: 1 | -1): TierId | null => TIERS[TIERS.indexOf(tier) + step] ?? null;

const ordinal = (n: number): string => {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
  return `${n}${s}`;
};

function timeLeft(endsAt: string, now: number): string {
  const minutes = Math.max(0, Math.round((Date.parse(endsAt) - now) / 60_000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  if (days > 0) return `${plural(days, 'day')} ${plural(hours, 'hour')} left`;
  if (hours > 0) return `${plural(hours, 'hour')} left`;
  return `${plural(minutes, 'minute')} left`;
}

const endsLocal = (endsAt: string): string =>
  new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(endsAt));

const weekNumber = (week: string): string => week.split('-W')[1]?.replace(/^0/, '') ?? week;

const describe = (error: unknown): { line: string; kind: string } => {
  if (error instanceof LeagueError) {
    if (error.kind === 'offline') return { line: 'You are offline. The league needs a connection.', kind: 'offline' };
    if (error.kind === 'signed-out') return { line: 'Your sign-in has run out. Sign in again from Settings.', kind: 'signed-out' };
    if (error.kind === 'invalid') return { line: error.message, kind: 'invalid' };
    return { line: `The league server is not answering (${error.status ?? 'error'}).`, kind: 'server' };
  }
  return { line: 'The league could not load.', kind: 'server' };
};

function Line({ testId, children, onRetry }: { testId: string; children: string; onRetry?: () => void }) {
  return (
    <div data-testid={testId} className="border-y border-rule py-8">
      <p className="text-[17px] leading-relaxed text-ink" role="status">{children}</p>
      {onRetry && (
        <button type="button" className="btn btn-ghost mt-4" onClick={onRetry} data-testid="league-retry">Retry</button>
      )}
    </div>
  );
}

function NameForm({ initial, submit, label, busy, error, onCancel }: {
  initial: string; submit: (name: string) => void; label: string; busy: boolean; error: string | null; onCancel?: () => void;
}) {
  const [name, setName] = useState(initial);
  const [touched, setTouched] = useState(false);
  const id = useId();
  const problem = nameProblem(name);
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!problem) submit(name.trim());
  };
  const message = (touched && problem) || error;
  return (
    <form onSubmit={onSubmit} noValidate data-testid="league-name-form">
      <label htmlFor={id} className="block font-sans text-[14px] font-medium text-ink">Name shown to your league</label>
      <div className="mt-2 flex flex-wrap gap-3">
        <input
          id={id}
          data-testid="league-name"
          value={name}
          maxLength={40}
          autoComplete="nickname"
          aria-invalid={Boolean(touched && problem)}
          aria-describedby={`${id}-hint`}
          onChange={(e) => setName(e.target.value)}
          className="min-h-11 w-full max-w-xs flex-auto border border-rule bg-surface px-3 font-sans text-[16px] text-ink focus:border-accent focus:outline-none"
        />
        <button type="submit" className="btn" disabled={busy} data-testid="league-name-submit">{busy ? 'Saving…' : label}</button>
        {onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>Cancel</button>}
      </div>
      <p id={`${id}-hint`} className={`mt-2 min-h-5 text-[14px] ${message ? 'text-danger' : 'text-ink-2'}`} role="status">
        {message || `${NAME_MIN} to ${NAME_MAX} characters. Only this name is shown.`}
      </p>
    </form>
  );
}

function Podium({ members }: { members: LeagueMember[] }) {
  const top = members.slice(0, 3);
  // Second, first, third, the way a podium stands; the list order stays rank order for screen readers.
  const order = [1, 0, 2];
  return (
    <ol data-testid="league-podium" aria-label="Top three" className="m-0 grid list-none grid-cols-3 items-end gap-2 p-0">
      {top.map((m, i) => (
        <li
          key={m.rank}
          style={{ order: order.indexOf(i) }}
          className={`flex min-w-0 flex-col items-center border px-2 text-center ${i === 0 ? 'border-accent pb-6 pt-5' : 'border-rule pb-4 pt-3'} ${m.you ? 'bg-accent/[0.08]' : 'bg-surface'}`}
        >
          <span className={`tabular-nums text-accent ${i === 0 ? 'text-[32px]' : 'text-[24px]'} leading-none`}>{m.rank}</span>
          <span className="mt-2 w-full truncate text-[16px] font-medium text-head">{m.displayName}</span>
          <span className="font-sans text-[13px] tabular-nums text-ink-2">{m.xp.toLocaleString()} XP{m.you ? ' · you' : ''}</span>
        </li>
      ))}
    </ol>
  );
}

function Board({ view }: { view: LeagueView }) {
  const up = tierAt(view.tier, 1);
  const down = tierAt(view.tier, -1);
  const n = view.members.length;
  const promote = up ? Math.min(view.promote, n) : 0;
  const demoteFrom = down && view.demote > 0 ? Math.max(promote, n - view.demote) + 1 : Infinity;
  return (
    <ol data-testid="league-board" aria-label="This week's ranking" className="m-0 list-none border-t border-rule p-0">
      {view.members.map((m) => {
        const zone = m.rank <= promote ? 'up' : m.rank >= demoteFrom ? 'down' : null;
        return (
          <li key={`${m.rank}-${m.displayName}`} className="contents">
            {m.rank === 1 && promote > 0 && <ZoneLabel>Top {promote} move up to {TIER_NAMES[up!]}</ZoneLabel>}
            {m.rank === demoteFrom && <ZoneLabel>Bottom {n - demoteFrom + 1} move down to {TIER_NAMES[down!]}</ZoneLabel>}
            <div
              data-testid="league-member"
              data-you={m.you || undefined}
              data-zone={zone ?? undefined}
              aria-current={m.you ? 'true' : undefined}
              className={`grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-baseline gap-3 border-b border-l-2 border-b-rule py-2.5 pl-3 pr-2 text-[16px] ${zone === 'up' ? 'border-l-accent' : zone === 'down' ? 'border-l-ink-3' : 'border-l-transparent'} ${m.you ? 'bg-accent/[0.08] font-medium' : ''}`}
            >
              <span className="tabular-nums text-ink-2">{m.rank}</span>
              <span className="truncate text-ink">
                {m.displayName}
                {m.you && <em className="ml-2 font-normal italic text-accent">you</em>}
                {zone && <span className="sr-only">{zone === 'up' ? ', moves up' : ', moves down'}</span>}
              </span>
              <span className="tabular-nums text-accent">{m.xp.toLocaleString()} XP</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function ZoneLabel({ children }: { children: ReactNode }) {
  return <p aria-hidden className="border-b border-dashed border-ink-3 pb-1 pt-4 text-[14px] italic text-ink-2">{children}</p>;
}

function LeaveZone({ onLeave, busy }: { onLeave: () => void; busy: boolean }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <section aria-labelledby="league-leave-title" className="mt-12 border border-danger/50 p-4" data-testid="league-danger">
      <h3 id="league-leave-title" className="text-[17px] font-medium text-ink">Leave the league</h3>
      <p className="mt-1 text-[14px] italic text-ink-2">Your name leaves every board. Your reading on this device stays as it is.</p>
      {confirming ? (
        <div role="alertdialog" aria-labelledby="league-leave-ask" className="mt-3 flex flex-wrap items-center gap-3">
          <p id="league-leave-ask" className="w-full text-[15px] text-ink">Leave and take your name off this week's board?</p>
          <button type="button" className="btn btn-ghost border-danger text-ink" disabled={busy} onClick={onLeave} data-testid="league-leave-confirm">
            {busy ? 'Leaving…' : 'Leave league'}
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => setConfirming(false)} autoFocus>Cancel</button>
        </div>
      ) : (
        <button type="button" className="btn btn-ghost mt-3 border-danger text-ink" onClick={() => setConfirming(true)} data-testid="league-leave">
          Leave league…
        </button>
      )}
    </section>
  );
}

function Joined({ view, rename, leave, busy, error }: {
  view: LeagueView; rename: (name: string) => Promise<boolean>; leave: () => void; busy: boolean; error: string | null;
}) {
  const [renaming, setRenaming] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  const tier = TIER_NAMES[view.tier];
  const last = view.lastWeek;
  const lastLine = last
    && (last.outcome === 'up' ? `You moved up to ${tier}.`
      : last.outcome === 'down' ? `You moved down to ${tier}.`
      : `You stayed in ${tier}.`);
  const share = () =>
    openShare({
      kind: 'league',
      tierName: tier,
      rank: view.rank,
      podium: view.members.slice(0, 3).map((m) => ({ name: m.displayName, xp: m.xp, you: m.you })),
    });

  return (
    <div data-testid="league-joined">
      <p className="text-[15px] italic text-accent">Week {weekNumber(view.week)}</p>
      <h2 data-testid="league-tier" className="mt-1 text-[28px] font-normal leading-tight text-head">{tier} league</h2>
      <p data-testid="league-week" className="mt-1 text-[16px] text-ink-2">
        You are {ordinal(view.rank)} of {view.members.length}. Ends {endsLocal(view.endsAt)}, {timeLeft(view.endsAt, now)}.
      </p>
      {last && (
        <p data-testid="league-last-week" className="mt-1 text-[15px] italic text-ink-2">
          {lastLine} Last week you finished {ordinal(last.rank)} in {TIER_NAMES[last.tier]}.
        </p>
      )}

      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" className="btn" onClick={share} data-testid="league-share">Share</button>
        {!renaming && (
          <button type="button" className="btn btn-ghost" onClick={() => setRenaming(true)} data-testid="league-change-name">Change name</button>
        )}
      </div>
      {renaming && (
        <div className="mt-5">
          <NameForm
            initial={view.displayName}
            label="Save name"
            busy={busy}
            error={error}
            onCancel={() => setRenaming(false)}
            submit={async (name) => {
              if (await rename(name)) setRenaming(false);
            }}
          />
        </div>
      )}
      {!renaming && error && <p className="mt-2 text-[14px] text-danger" role="status">{error}</p>}

      {view.members.length <= 1 ? (
        <p data-testid="league-empty" className="mt-8 border-y border-rule py-6 text-[17px] text-ink">You are the first here this week.</p>
      ) : (
        <div className="mt-8">
          <Podium members={view.members} />
        </div>
      )}
      <div className="mt-8">
        <Board view={view} />
      </div>
      <LeaveZone onLeave={leave} busy={busy} />
    </div>
  );
}

type Load =
  | { status: 'loading' }
  | { status: 'error'; line: string; kind: string }
  | { status: 'none' }
  | { status: 'joined'; view: LeagueView };

function SignedIn({ user }: { user: SessionUser }) {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const current = useRef(load);
  current.current = load;

  const fetchLeague = useCallback(async () => {
    setLoad({ status: 'loading' });
    try {
      const view = await getLeague();
      setLoad(view ? { status: 'joined', view } : { status: 'none' });
    } catch (error) {
      setLoad({ status: 'error', ...describe(error) });
    }
  }, []);

  useEffect(() => {
    void fetchLeague();
  }, [fetchLeague]);

  const put = async (name: string): Promise<boolean> => {
    setBusy(true);
    setActionError(null);
    try {
      const view = await joinLeague({ displayName: name });
      const joining = current.current.status !== 'joined';
      setLoad({ status: 'joined', view });
      if (joining) {
        // The server counts lessons from the synced reading log, so send it, then read the board again.
        void syncReadingLog()
          .then(() => (current.current.status === 'joined' ? getLeague() : null))
          .then((fresh) => {
            if (fresh && current.current.status === 'joined') setLoad({ status: 'joined', view: fresh });
          })
          .catch(() => {});
      }
      return true;
    } catch (error) {
      setActionError(describe(error).line);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const leave = async () => {
    setBusy(true);
    setActionError(null);
    try {
      await leaveLeague();
      setLoad({ status: 'none' });
    } catch (error) {
      setActionError(describe(error).line);
    } finally {
      setBusy(false);
    }
  };

  if (load.status === 'loading') return <Line testId="league-loading">Loading your league…</Line>;
  if (load.status === 'error') return <Line testId={`league-error-${load.kind}`} onRetry={() => void fetchLeague()}>{load.line}</Line>;
  if (load.status === 'joined') return <Joined view={load.view} rename={put} leave={() => void leave()} busy={busy} error={actionError} />;
  return (
    <div data-testid="league-join">
      <h2 className="text-[22px] font-normal leading-snug text-head">Join this week's league</h2>
      <p className="mb-6 mt-2 max-w-prose text-[16px] italic leading-relaxed text-ink-2">
        XP counts from lessons you finish this week, and syncs from this device.
      </p>
      <NameForm initial={defaultName(user)} label="Join" busy={busy} error={actionError} submit={(name) => void put(name)} />
    </div>
  );
}

function SignedOut({ signIn, error }: { signIn: () => Promise<void>; error: string | null }) {
  const [busy, setBusy] = useState(false);
  return (
    <div data-testid="league-signed-out" className="border-y border-rule py-8">
      <p className="max-w-prose text-[17px] leading-relaxed text-ink">
        Each week you read alongside about 30 readers at your level: the top 5 move up a tier, the bottom 5 move down. Joining is your choice, and only the name you pick is shown.
      </p>
      <button
        type="button"
        className="btn mt-5"
        disabled={busy}
        data-testid="league-sign-in"
        onClick={async () => {
          setBusy(true);
          try {
            await signIn();
          } finally {
            setBusy(false);
          }
        }}
      >
        Sign in with Google
      </button>
      {error && <p className="mt-2 text-sm text-danger" role="status">{error}</p>}
    </div>
  );
}

/** Weekly leagues: opt-in, signed-in readers only, scored on the server. */
export default function LeagueTab() {
  const session = useLeagueSession();
  if (session.state === 'unavailable') return <Line testId="league-unavailable">Leagues need sign-in, which this copy of Polymind does not have.</Line>;
  if (session.state === 'loading') return <Line testId="league-loading">Loading your league…</Line>;
  if (session.state === 'failed') return <Line testId="league-error-offline" onRetry={session.retry}>Sign-in could not load. Check the connection.</Line>;
  if (session.state === 'out') return <SignedOut signIn={session.signIn} error={session.error} />;
  return <SignedIn key={session.user.uid} user={session.user} />;
}
