import { useEffect, useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { APP_CONFIG } from '../config/app';
import { TactileButton } from './ui3d';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface PwaInstallState {
  canInstall: boolean;
  isInstalled: boolean;
  isIosSafari: boolean;
  promptInstall: () => Promise<boolean>;
}

export function usePwaInstall(): PwaInstallState {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as { standalone?: boolean }).standalone === true
    );
  });

  const isIosSafari = (() => {
    if (typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent.toLowerCase();
    const isIos = /iphone|ipad|ipod/.test(ua);
    const isSafari = /safari/.test(ua) && !/crios|fxios|edgios/.test(ua);
    return isIos && isSafari;
  })();

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const promptInstall = async (): Promise<boolean> => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    canInstall: Boolean(deferredPrompt),
    isInstalled,
    isIosSafari,
    promptInstall,
  };
}

export function InstallBanner({ install }: { install: PwaInstallState }) {
  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(APP_CONFIG.storageKeys.installDismissed) === '1';
    } catch {
      return false;
    }
  });

  if (install.isInstalled || dismissed) return null;
  if (!install.canInstall && !install.isIosSafari) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(APP_CONFIG.storageKeys.installDismissed, '1');
    } catch {
      // Ignore
    }
  };

  return (
    <div className="no-print ticket-card mb-3 flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-[#1B1917] dark:text-[#F3EDE2]">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#1B1917] bg-[#1B4332] text-[#FFFDF8]">
        {install.isIosSafari && !install.canInstall ? (
          <Share className="h-4 w-4" />
        ) : (
          <Download className="h-4 w-4" />
        )}
      </div>
      <div className="min-w-0 flex-1 text-xs leading-snug">
        <p className="font-display font-bold">Install {APP_CONFIG.name} for offline trips</p>
        {install.canInstall ? (
          <p className="text-[#635B51] dark:text-[#A69E92]">
            Keep your travel wallet on your home screen.
          </p>
        ) : (
          <p className="text-[#635B51] dark:text-[#A69E92]">
            Tap <strong>Share</strong> then <strong>Add to Home Screen</strong> in Safari.
          </p>
        )}
      </div>
      {install.canInstall && (
        <TactileButton variant="terracotta" size="sm" onClick={() => void install.promptInstall()}>
          Install
        </TactileButton>
      )}
      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Dismiss install banner"
        className="shrink-0 cursor-pointer rounded-lg p-1 text-[#635B51] transition hover:bg-[#EAE2D3] dark:text-[#A69E92] dark:hover:bg-[#262F2B]"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
