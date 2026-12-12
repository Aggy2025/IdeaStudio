import React, { useEffect, useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import type { LangCode } from '../core/blockly/sumobotBlocks';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() =>
    typeof window !== 'undefined' ? window.__ideastudioDeferredPrompt ?? null : null,
  );
  const [isInstalled, setIsInstalled] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      Boolean(window.__ideastudioAppInstalled) ||
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true
    );
  });
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const syncState = () => {
      const isStandalone =
        Boolean(window.__ideastudioAppInstalled) ||
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as unknown as { standalone?: boolean }).standalone === true;
      setIsInstalled(isStandalone);
      setDeferredPrompt(window.__ideastudioDeferredPrompt ?? null);
    };

    syncState();

    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      window.__ideastudioDeferredPrompt = e as BeforeInstallPromptEvent;
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      window.__ideastudioDeferredPrompt = null;
      window.__ideastudioAppInstalled = true;
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('ideastudio-pwa-state', syncState);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('ideastudio-pwa-state', syncState);
    };
  }, []);

  const install = async () => {
    const activePrompt = deferredPrompt ?? window.__ideastudioDeferredPrompt ?? null;
    if (!activePrompt) return 'unavailable' as const;
    try {
      await activePrompt.prompt();
      const { outcome } = await activePrompt.userChoice;
      window.__ideastudioDeferredPrompt = null;
      setDeferredPrompt(null);
      if (outcome === 'accepted') {
        window.__ideastudioAppInstalled = true;
        setIsInstalled(true);
        return 'accepted' as const;
      }
      return 'dismissed' as const;
    } catch {
      window.__ideastudioDeferredPrompt = null;
      setDeferredPrompt(null);
      return 'error' as const;
    }
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return isOnline;
}

export const PWAInstallButton: React.FC<{ lang: LangCode }> = ({ lang }) => {
  const isEs = lang === 'es';
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!showGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowGuide(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showGuide]);

  if (isInstalled) return null;

  const isInIframe =
    typeof window !== 'undefined' && window.self !== window.top;
  const currentUrl =
    typeof window !== 'undefined' ? window.location.href : './';

  const handleClick = async () => {
    const hasPrompt =
      isInstallable ||
      (typeof window !== 'undefined' && Boolean(window.__ideastudioDeferredPrompt));
    if (hasPrompt) {
      const result = await install();
      if (result === 'error' || result === 'unavailable') {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        data-testid="pwa-install-btn"
        onClick={() => {
          void handleClick();
        }}
        aria-label={isEs ? 'Instalar App' : 'Install App'}
        title={
          isEs
            ? 'Instalar IdeaStudio en tu dispositivo para usar sin internet'
            : 'Install IdeaStudio on your device for offline use'
        }
        className="h-10 px-2.5 sm:px-3 rounded-xl border border-sky-200 bg-sky-50 text-sky-700 hover:bg-sky-100 hover:border-sky-300 dark:border-sky-800/80 dark:bg-sky-950/60 dark:text-sky-300 dark:hover:bg-sky-900/70 inline-flex items-center gap-1.5 text-xs font-semibold transition-all shrink-0 whitespace-nowrap"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline">
          {isEs ? 'Instalar App' : 'Install App'}
        </span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isEs ? 'Instalar IdeaStudio' : 'Install IdeaStudio'}
          onClick={() => setShowGuide(false)}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {isIOS
                  ? isEs
                    ? 'Instalar en iPhone / iPad'
                    : 'Install on iPhone / iPad'
                  : isEs
                    ? 'Instalar IdeaStudio como App'
                    : 'Install IdeaStudio App'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label={isEs ? 'Cerrar' : 'Close'}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {isEs ? (
                  <>
                    1. Toca el botón <strong>Compartir</strong> en la barra de Safari.
                    <br />
                    2. Desliza y elige <strong>Agregar a inicio</strong> para usar IdeaStudio sin internet.
                  </>
                ) : (
                  <>
                    1. Tap the <strong>Share</strong> button in Safari toolbar.
                    <br />
                    2. Scroll down and tap <strong>Add to Home Screen</strong> for offline access.
                  </>
                )}
              </p>
            ) : isInIframe ? (
              <div className="space-y-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                <p>
                  {isEs
                    ? 'Estás viendo IdeaStudio dentro de un marco de vista previa. Para instalar la aplicación en tu computadora o celular:'
                    : 'You are viewing IdeaStudio inside a preview frame. To install the app on your computer or phone:'}
                </p>
                <p>
                  {isEs ? (
                    <>
                      1. Abre la aplicación en una <strong>pestaña directa</strong>.
                      <br />
                      2. Pulsa <strong>Instalar App</strong> o el ícono de instalación en la barra de direcciones de Chrome/Edge.
                    </>
                  ) : (
                    <>
                      1. Open the app in a <strong>direct browser tab</strong>.
                      <br />
                      2. Click <strong>Install App</strong> or the install icon in the Chrome/Edge address bar.
                    </>
                  )}
                </p>
                <a
                  href={currentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex w-full items-center justify-center rounded-xl border border-sky-300 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300 dark:hover:bg-sky-900/70 transition-colors"
                >
                  {isEs ? 'Abrir en pestaña directa' : 'Open in direct tab'}
                </a>
              </div>
            ) : (
              <div className="space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                <p>
                  {isEs ? (
                    <>
                      En <strong>Google Chrome o Microsoft Edge</strong>, haz clic en el ícono de instalar en la barra de direcciones (a la derecha de la URL).
                    </>
                  ) : (
                    <>
                      In <strong>Google Chrome or Microsoft Edge</strong>, click the install icon in the address bar (on the right side of the URL).
                    </>
                  )}
                </p>
                <p>
                  {isEs ? (
                    <>
                      Si no ves el ícono, abre el menú del navegador (<strong>⋮</strong> o <strong>⋯</strong>) → <strong>Transmitir, guardar y compartir</strong> → <strong>Instalar IdeaStudio</strong>. (No disponible en modo Incógnito).
                    </>
                  ) : (
                    <>
                      If the icon is hidden, open the browser menu (<strong>⋮</strong> or <strong>⋯</strong>) → <strong>Cast, save, and share</strong> → <strong>Install IdeaStudio</strong>. (Unavailable in Incognito mode).
                    </>
                  )}
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full rounded-xl bg-sky-600 py-2 text-xs font-semibold text-white hover:bg-sky-700 transition-colors"
            >
              {isEs ? 'Entendido' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC<{ lang: LangCode }> = ({ lang }) => {
  const isOnline = useOnlineStatus();
  const isEs = lang === 'es';

  if (isOnline) return null;

  return (
    <div
      role="status"
      data-testid="pwa-offline-banner"
      className="fixed bottom-12 left-4 z-50 flex items-center gap-2 rounded-xl border border-amber-400/50 bg-amber-500 px-3 py-2 text-xs font-semibold text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>
        {isEs
          ? 'Sin conexión — Modo offline activo'
          : 'Offline — Using cached workspace'}
      </span>
    </div>
  );
};
