import {
  POLYMIND_CONFIG,
  type SyncStorePayload,
  type SyncUserDocument,
} from '@polymind/core';

export class PolymindApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'PolymindApiError';
    this.status = status;
  }
}

async function requestJson<T>(
  path: string,
  token: string,
  init: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${POLYMIND_CONFIG.apiBaseUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init.headers ?? {}),
    },
  });

  if (!res.ok) {
    const text = await res.text().catch(() => res.statusText);
    throw new PolymindApiError(res.status, text || `HTTP ${res.status}`);
  }

  return (await res.json()) as T;
}

export interface CreateUserRequest extends SyncStorePayload {
  email: string;
  displayName: string;
  photoURL: string | null;
}

export const polymindApiClient = {
  async getMe(token: string): Promise<SyncUserDocument | null> {
    try {
      return await requestJson<SyncUserDocument>('/users/me', token, { method: 'GET' });
    } catch (err) {
      if (err instanceof PolymindApiError && err.status === 404) {
        return null;
      }
      throw err;
    }
  },

  createMe(token: string, payload: CreateUserRequest): Promise<SyncUserDocument> {
    return requestJson<SyncUserDocument>('/users/me', token, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  patchMe(
    token: string,
    payload: Partial<SyncStorePayload>
  ): Promise<{ lastSyncAt: string }> {
    return requestJson<{ lastSyncAt: string }>('/users/me', token, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
};
