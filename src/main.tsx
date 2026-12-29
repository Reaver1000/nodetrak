import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { IS_DEMO } from './demo/mode';

async function start() {
  if (IS_DEMO) {
    // Load the browser-only demo backend before React mounts so the very first
    // /api/auth/me request is answered from local demo state and never travels
    // to a server.
    const { installDemoBackend } = await import('./demo/backend');
    installDemoBackend();
  }

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );

  // The public demo is a static, browser-only build. Skip the service worker so
  // a redeploy is never masked by a stale app shell.
  if (!IS_DEMO && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' })
        .then((reg) => console.log('Service Worker registered, scope:', reg.scope))
        .catch((err) => console.error('Service Worker registration failed:', err));
    });
  }
}

void start();
