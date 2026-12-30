import { useEffect, useRef, useState } from 'react';
import { AppModuleId } from '../types/prismatune';

interface BatteryManagerLike extends EventTarget {
  level: number;
  charging: boolean;
}

export function useSystemStatus(
  activeModule: AppModuleId,
  onReturnHome: () => void,
  launcherLock: boolean,
  kioskFullscreen: boolean,
  wakeLockEnabled: boolean,
  interceptVolumeKeys: boolean,
  onInternalVolumeStep: (delta: number) => void
) {
  const [timeStr, setTimeStr] = useState(() =>
    new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })
  );
  const [dateStr, setDateStr] = useState(() =>
    new Date().toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })
  );
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [batteryLevel, setBatteryLevel] = useState<number | null>(null);
  const [isCharging, setIsCharging] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setTimeStr(now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }));
      setDateStr(
        now.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })
      );
    };
    const timer = window.setInterval(updateClock, 15000);
    return () => clearInterval(timer);
  }, []);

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

  useEffect(() => {
    let active = true;
    let batteryRef: BatteryManagerLike | null = null;
    const nav = navigator as unknown as { getBattery?: () => Promise<BatteryManagerLike> };

    const syncBattery = () => {
      if (!active || !batteryRef) return;
      if (typeof batteryRef.level === 'number' && Number.isFinite(batteryRef.level)) {
        const pct = Math.max(0, Math.min(100, Math.round(batteryRef.level * 100)));
        setBatteryLevel(pct);
      } else {
        setBatteryLevel(null);
      }
      setIsCharging(Boolean(batteryRef.charging));
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncBattery();
      }
    };

    if (typeof nav.getBattery === 'function') {
      nav
        .getBattery()
        .then((b) => {
          if (!active) return;
          batteryRef = b;
          syncBattery();
          b.addEventListener('levelchange', syncBattery);
          b.addEventListener('chargingchange', syncBattery);
          window.addEventListener('focus', syncBattery);
          document.addEventListener('visibilitychange', handleVisibility);
        })
        .catch(() => {
          if (!active) return;
          setBatteryLevel(null);
          setIsCharging(false);
        });
    } else {
      setBatteryLevel(null);
      setIsCharging(false);
    }

    return () => {
      active = false;
      window.removeEventListener('focus', syncBattery);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (batteryRef) {
        batteryRef.removeEventListener('levelchange', syncBattery);
        batteryRef.removeEventListener('chargingchange', syncBattery);
      }
    };
  }, []);

  // Launcher Back-Button Trap (Browser history + Android Capacitor hardware back)
  const backGuardPushedRef = useRef(false);
  useEffect(() => {
    if (!launcherLock) {
      backGuardPushedRef.current = false;
      return;
    }

    if (activeModule !== 'home' && !backGuardPushedRef.current) {
      window.history.pushState({ prismatuneGuard: true }, '');
      backGuardPushedRef.current = true;
    } else if (activeModule === 'home') {
      backGuardPushedRef.current = false;
    }

    const handlePopState = () => {
      backGuardPushedRef.current = false;
      onReturnHome();
    };

    const handleHardwareBack = () => {
      onReturnHome();
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('prismatune:hardware-back', handleHardwareBack);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('prismatune:hardware-back', handleHardwareBack);
    };
  }, [activeModule, launcherLock, onReturnHome]);

  // Intercepción de teclas/botones de volumen para controlar solo el volumen interno de PrismaTune
  useEffect(() => {
    if (!interceptVolumeKeys) return;

    const handleVolumeStepEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ delta?: number }>).detail;
      if (typeof detail?.delta === 'number') {
        onInternalVolumeStep(detail.delta);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'AudioVolumeUp' || e.key === 'VolumeUp') {
        e.preventDefault();
        onInternalVolumeStep(0.05);
      } else if (e.key === 'AudioVolumeDown' || e.key === 'VolumeDown') {
        e.preventDefault();
        onInternalVolumeStep(-0.05);
      }
    };

    window.addEventListener('prismatune:volume-step', handleVolumeStepEvent);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('prismatune:volume-step', handleVolumeStepEvent);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [interceptVolumeKeys, onInternalVolumeStep]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    let sentinel: { release: () => Promise<void> } | null = null;
    let active = true;
    const nav = navigator as unknown as {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    const acquireWakeLock = () => {
      if (!active || !wakeLockEnabled || !nav.wakeLock || document.hidden) return;
      nav.wakeLock
        .request('screen')
        .then((s) => {
          if (!active) {
            void s.release().catch(() => {});
            return;
          }
          sentinel = s;
        })
        .catch(() => {});
    };
    acquireWakeLock();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        acquireWakeLock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVisibility);
      sentinel?.release().catch(() => {});
    };
  }, [wakeLockEnabled, kioskFullscreen]);

  const toggleFullscreen = async (target?: boolean) => {
    try {
      const wantFs = target ?? !document.fullscreenElement;
      if (wantFs && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else if (!wantFs && document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen may be blocked in embedded iframe previews
    }
  };

  return {
    timeStr,
    dateStr,
    isOnline,
    batteryLevel,
    isCharging,
    isFullscreen,
    toggleFullscreen,
  };
}
