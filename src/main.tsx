import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  (window.location.protocol === 'https:' || window.location.hostname === 'localhost')
) {
  try {
    registerSW({ immediate: true });
  } catch {
    // Ignore SW registration errors inside standalone WebView / APK environments.
  }
}

createRoot(document.getElementById('root')!).render(<App />);
