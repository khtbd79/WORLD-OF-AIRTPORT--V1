import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/700.css';
import '@fontsource/noto-sans-bengali/bengali-400.css';
import '@fontsource/noto-sans-bengali/bengali-500.css';
import '@fontsource/noto-sans-bengali/bengali-600.css';
import '@fontsource/noto-sans-bengali/bengali-700.css';
import '@fontsource/noto-sans-bengali/bengali-800.css';
import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import '@fontsource/plus-jakarta-sans/800.css';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register offline Service Worker only in production builds (skip dev & standalone/file://)
// and avoid forcing mid-session reloads while the player is actively working.
if (import.meta.env.DEV && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((regs) => {
      for (const reg of regs) {
        reg.unregister().catch(() => {});
      }
    })
    .catch(() => {});
} else if (
  import.meta.env.PROD &&
  (window.location.protocol === 'http:' || window.location.protocol === 'https:') &&
  document.querySelector('link[rel="manifest"]')
) {
  registerSW({
    immediate: true,
    onNeedReload() {
      // Defer update reload until next natural launch so gameplay is never interrupted
    },
  });
}

// Rely on CSS overscroll-behavior-y: none without non-passive touchmove preventDefault()
// so Android WebView never drops native scroll streams to a parent SwipeRefreshLayout.

createRoot(document.getElementById('root')!).render(<App />);
