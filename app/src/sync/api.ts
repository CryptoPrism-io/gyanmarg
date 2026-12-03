// The reader's document lives behind the Polymind API (infra/polymind-api). Every request carries the
// signed-in user's Firebase ID token, and the API only reads and writes that user's record.
import { getFirebaseAuth } from './firebase';
import type { CloudDoc } from './wire';

const API_URL = (import.meta.env.VITE_POLYMIND_API_URL || '').replace(/\/$/, '');

async function request(method: 'GET' | 'POST' | 'PATCH', body?: unknown): Promise<Response> {
  const user = getFirebaseAuth().currentUser;
  if (!user) throw new Error('Not signed in');
  const token = await user.getIdToken();
  const res = await fetch(`${API_URL}/users/me`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
    headers: { ...(body === undefined ? {} : { 'content-type': 'application/json' }), authorization: `Bearer ${token}` },
    // Lets a sync that starts as the tab is hidden still finish.
    keepalive: method !== 'GET' && JSON.stringify(body ?? '').length < 60_000,
  });
  if (!res.ok && res.status !== 404) throw new Error(`Sync server answered ${res.status}`);
  return res;
}

export async function fetchCloudDoc(): Promise<CloudDoc | null> {
  const res = await request('GET');
  return res.status === 404 ? null : ((await res.json()) as CloudDoc);
}

export async function writeCloudDoc(fields: Record<string, unknown>, exists: boolean): Promise<void> {
  const user = getFirebaseAuth().currentUser;
  const res = exists ? await request('PATCH', fields) : null;
  if (res && res.status !== 404) return;
  const created = await request('POST', {
    email: user?.email ?? '',
    displayName: user?.displayName ?? '',
    photoURL: user?.photoURL ?? null,
    ...fields,
  });
  if (created.status === 404) throw new Error('Sync server route not found');
}
