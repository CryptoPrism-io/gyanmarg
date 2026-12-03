import { useSyncExternalStore } from 'react';

const query = '(min-width: 1024px)';
const subscribe = (onChange: () => void) => {
  const media = window.matchMedia(query);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
};

/** True on a screen wide enough for a two-page spread. */
export const useWide = (): boolean => useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
