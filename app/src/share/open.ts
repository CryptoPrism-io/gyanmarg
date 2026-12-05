import { create } from 'zustand';
import type { SharePayload } from './types';

/** The one share sheet in the app: any screen opens it with a payload; ShareHost (mounted once in the shell) draws it. */
export const useShareSheet = create<{ payload: SharePayload | null; open: (p: SharePayload) => void; close: () => void }>()((set) => ({
  payload: null,
  open: (payload) => set({ payload }),
  close: () => set({ payload: null }),
}));

export const openShare = (payload: SharePayload): void => useShareSheet.getState().open(payload);
