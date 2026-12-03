import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { resumeSync } from './sync/session';
import './index.css';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((registration) => setInterval(() => registration.update(), 60 * 60 * 1000))
      .catch(() => {});
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// A device that signed in before loads the sync engine once the first screen is up; others never download it.
const idle = window.requestIdleCallback ?? ((fn: () => void) => setTimeout(fn, 1500));
idle(() => void resumeSync());
