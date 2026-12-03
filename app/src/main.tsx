import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { loadCore, readBootHints } from './boot/core';
import { startLoader, whenLoaderClosed } from './boot/loader';
import { resumeSync } from './sync/session';
import './index.css';

// The loader leaves once the core set is in and React has mounted. Nothing else downloads before that.
const hints = readBootHints();
startLoader({ preferModule: hints.focusModule });
void loadCore(hints);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

void whenLoaderClosed()
  .then(() => import('./boot/background'))
  .then((m) => m.startBackground({ quizzes: hints.quizzes }));

// A device that signed in before loads the sync engine once the first screen is up; others never download it.
const idle = window.requestIdleCallback ?? ((fn: () => void) => setTimeout(fn, 1500));
idle(() => void resumeSync());
