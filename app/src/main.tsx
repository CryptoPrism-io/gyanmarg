import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { loadCore, readBootHints } from './boot/core';
import { startLoader, whenLoaderClosed } from './boot/loader';
import { isNative } from './native/platform';
import { installNativeShims } from './native/shims';
import { resumeSync } from './sync/session';
import './index.css';

installNativeShims();

// The loader leaves once the core set is in and React has mounted. Nothing else downloads before that.
const hints = readBootHints();
// The app ships its files inside the package, so there is no first download to cover with the loader.
startLoader({ preferModule: hints.focusModule, ...(isNative ? { firstVisit: false } : {}) });
void loadCore(hints);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// In the app every file is already on the phone: no service worker, no background download.
void whenLoaderClosed().then(() =>
  isNative
    ? import('./native/setup').then((m) => m.startNative()).catch(() => {})
    : import('./boot/background').then((m) => m.startBackground({ quizzes: hints.quizzes })),
);

// A device that signed in before loads the sync engine once the first screen is up; others never download it.
const idle = window.requestIdleCallback ?? ((fn: () => void) => setTimeout(fn, 1500));
idle(() => void resumeSync());
