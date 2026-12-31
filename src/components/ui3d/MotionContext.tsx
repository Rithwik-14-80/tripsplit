import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  getStoredGyroTilt,
  getStoredReducedMotion,
  saveStoredGyroTilt,
  saveStoredReducedMotion,
} from '../../utils/storage';

interface MotionSettingsValue {
  reducedMotion: boolean;
  setReducedMotion: (next: boolean) => void;
  toggleReducedMotion: () => void;
  gyroEnabled: boolean;
  setGyroEnabled: (next: boolean) => void;
  requestGyroPermission: () => Promise<boolean>;
}

const MotionContext = createContext<MotionSettingsValue | null>(null);

export function MotionSettingsProvider({ children }: { children: ReactNode }) {
  const [reducedMotion, setReducedMotionState] = useState<boolean>(getStoredReducedMotion);
  const [gyroEnabled, setGyroEnabledState] = useState<boolean>(getStoredGyroTilt);

  useEffect(() => {
    const root = document.documentElement;
    if (reducedMotion) {
      root.classList.add('reduced-motion');
    } else {
      root.classList.remove('reduced-motion');
    }
    saveStoredReducedMotion(reducedMotion);
  }, [reducedMotion]);

  useEffect(() => {
    saveStoredGyroTilt(gyroEnabled);
  }, [gyroEnabled]);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setReducedMotionState(true);
    };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const setReducedMotion = useCallback((next: boolean) => {
    setReducedMotionState(next);
  }, []);

  const toggleReducedMotion = useCallback(() => {
    setReducedMotionState((prev) => !prev);
  }, []);

  const setGyroEnabled = useCallback((next: boolean) => {
    setGyroEnabledState(next);
  }, []);

  const requestGyroPermission = useCallback(async (): Promise<boolean> => {
    const devOrient = window.DeviceOrientationEvent as
      | (typeof DeviceOrientationEvent & { requestPermission?: () => Promise<'granted' | 'denied'> })
      | undefined;

    if (!devOrient) return false;
    if (typeof devOrient.requestPermission === 'function') {
      try {
        const res = await devOrient.requestPermission();
        if (res === 'granted') {
          setGyroEnabledState(true);
          return true;
        }
        return false;
      } catch {
        return false;
      }
    }
    setGyroEnabledState(true);
    return true;
  }, []);

  return (
    <MotionContext.Provider
      value={{
        reducedMotion,
        setReducedMotion,
        toggleReducedMotion,
        gyroEnabled,
        setGyroEnabled,
        requestGyroPermission,
      }}
    >
      {children}
    </MotionContext.Provider>
  );
}

export function useMotionSettings(): MotionSettingsValue {
  const ctx = useContext(MotionContext);
  if (!ctx) {
    throw new Error('useMotionSettings must be used within MotionSettingsProvider');
  }
  return ctx;
}
