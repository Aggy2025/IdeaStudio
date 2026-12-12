import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __ideastudioDeferredPrompt?: BeforeInstallPromptEvent | null;
    __ideastudioAppInstalled?: boolean;
    __ideastudioPwaListenersBound?: boolean;
  }
}

if (typeof window !== 'undefined') {
  if (!window.__ideastudioPwaListenersBound) {
    window.__ideastudioPwaListenersBound = true;
    window.addEventListener('beforeinstallprompt', (e: Event) => {
      e.preventDefault();
      window.__ideastudioDeferredPrompt = e as BeforeInstallPromptEvent;
      window.dispatchEvent(new Event('ideastudio-pwa-state'));
    });

    window.addEventListener('appinstalled', () => {
      window.__ideastudioDeferredPrompt = null;
      window.__ideastudioAppInstalled = true;
      window.dispatchEvent(new Event('ideastudio-pwa-state'));
    });
  }

  if ('serviceWorker' in navigator) {
    registerSW({ immediate: true });
  }
}

createRoot(document.getElementById('root')!).render(<App />);
