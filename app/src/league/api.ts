// The reader's league lives behind the Polymind API (infra/polymind-api), next to their document at /users/me.
// Every request carries the signed-in reader's Firebase ID token; the server works out XP itself.
import { idToken } from './session';
import type { JoinLeague, LeagueView } from './types';

const API_URL = (import.meta.env.VITE_POLYMIND_API_URL || '').replace(/\/$/, '');

export type LeagueErrorKind = 'offline' | 'server' | 'signed-out' | 'invalid';

export class LeagueError extends Error {
  readonly kind: LeagueErrorKind;
  readonly status?: number;
  constructor(kind: LeagueErrorKind, message: string, status?: number) {
    super(message);
    this.kind = kind;
    this.status = status;
  }
}

async function request(method: 'GET' | 'PUT' | 'DELETE', body?: JoinLeague): Promise<Response> {
  const token = await idToken();
  if (!token) throw new LeagueError('signed-out', 'Not signed in');
  if (navigator.onLine === false) throw new LeagueError('offline', 'You are offline');
  try {
    return await fetch(`${API_URL}/leagues/me`, {
      method,
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: { ...(body === undefined ? {} : { 'content-type': 'application/json' }), authorization: `Bearer ${token}` },
    });
  } catch {
    throw new LeagueError('offline', 'The league server could not be reached');
  }
}

/** The server's own words for a refused request, when it sent any. */
async function refusal(res: Response): Promise<LeagueError> {
  let detail = '';
  try {
    const body = (await res.json()) as { error?: unknown; message?: unknown };
    detail = String(body.error ?? body.message ?? '');
  } catch {
    // No JSON body: the status says enough.
  }
  if (res.status === 400) return new LeagueError('invalid', detail || 'That name cannot be used', 400);
  if (res.status === 401 || res.status === 403) return new LeagueError('signed-out', 'Sign in again to see your league', res.status);
  return new LeagueError('server', `The league server answered ${res.status}`, res.status);
}

/** The reader's league this week, or null when they have not joined. */
export async function getLeague(): Promise<LeagueView | null> {
  const res = await request('GET');
  if (res.status === 404) return null;
  if (!res.ok) throw await refusal(res);
  return (await res.json()) as LeagueView;
}

/** Join, or change the shown name. */
export async function joinLeague({ displayName }: JoinLeague): Promise<LeagueView> {
  const res = await request('PUT', { displayName: displayName.trim() });
  if (!res.ok) throw await refusal(res);
  return (await res.json()) as LeagueView;
}

/** Leave: the reader disappears from every board. */
export async function leaveLeague(): Promise<void> {
  const res = await request('DELETE');
  if (!res.ok && res.status !== 404) throw await refusal(res);
}
