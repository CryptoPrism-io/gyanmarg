import { lazy, Suspense } from 'react';
import { useShareSheet } from './open';

// The sheet, the card renderer and html-to-image download the first time something is shared.
const ShareSheet = lazy(() => import('./ShareSheet'));

/** Mounted once in the shell: draws the share sheet whenever a screen calls openShare. */
export function ShareHost() {
  const payload = useShareSheet((s) => s.payload);
  const close = useShareSheet((s) => s.close);
  if (!payload) return null;
  return (
    <Suspense fallback={null}>
      <ShareSheet key={JSON.stringify(payload)} payload={payload} onClose={close} />
    </Suspense>
  );
}
