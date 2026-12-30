import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, SkipBack, SkipForward } from 'lucide-react';

interface CrimsonClickWheelProps {
  liquidGlass: boolean;
  christmasMode?: boolean;
  isPlaying: boolean;
  volume: number;
  muted: boolean;
  onMenu: () => void;
  onPrev: () => void;
  onNext: () => void;
  onPlayPause: () => void;
  onCenterClick: () => void;
  onVolumeChange: (nextVol: number) => void;
  onWheelTick?: () => void;
}

export const CrimsonClickWheel: React.FC<CrimsonClickWheelProps> = ({
  liquidGlass,
  christmasMode = false,
  isPlaying,
  volume,
  muted,
  onMenu,
  onPrev,
  onNext,
  onPlayPause,
  onCenterClick,
  onVolumeChange,
  onWheelTick,
}) => {
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const lastAngleRef = useRef<number | null>(null);
  const [showVolHud, setShowVolHud] = useState(false);
  const volTimerRef = useRef<number | null>(null);

  const revealVolumeHud = () => {
    setShowVolHud(true);
    if (volTimerRef.current) clearTimeout(volTimerRef.current);
    volTimerRef.current = window.setTimeout(() => setShowVolHud(false), 1150);
  };

  useEffect(() => {
    return () => {
      if (volTimerRef.current) clearTimeout(volTimerRef.current);
    };
  }, []);

  const getPointerAngle = (clientX: number, clientY: number): number | null => {
    const el = wheelRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < rect.width * 0.22) return null;
    return Math.atan2(dy, dx) * (180 / Math.PI);
  };

  const handleWheelPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Nunca interceptar toques dirigidos a cualquiera de los botones de la rueda
    if ((e.target as HTMLElement)?.closest('button')) {
      activePointerIdRef.current = null;
      lastAngleRef.current = null;
      return;
    }
    const angle = getPointerAngle(e.clientX, e.clientY);
    if (angle !== null) {
      activePointerIdRef.current = e.pointerId;
      lastAngleRef.current = angle;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignorar si no soporta captura
      }
    }
  };

  const handleWheelPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId || lastAngleRef.current === null) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) return;

    const angle = getPointerAngle(e.clientX, e.clientY);
    if (angle === null) return;

    let delta = angle - lastAngleRef.current;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;

    if (Math.abs(delta) >= 6) {
      lastAngleRef.current = angle;
      const step = delta > 0 ? 0.03 : -0.03;
      onVolumeChange(Math.max(0, Math.min(1.25, volume + step)));
      onWheelTick?.();
      revealVolumeHud();
    }
  };

  const handleWheelPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current === e.pointerId) {
      activePointerIdRef.current = null;
      lastAngleRef.current = null;
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignorar
      }
    }
  };

  const buttonPointerIsolation = {
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      activePointerIdRef.current = null;
      lastAngleRef.current = null;
    },
    onPointerMove: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
    },
  };

  const triggerButton = (fn: () => void) => (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    onWheelTick?.();
    fn();
  };

  return (
    <div className="relative flex flex-col items-center justify-center select-none">
      {/* Live Internal Volume HUD when rotating the crimson ring */}
      {showVolHud && (
        <div
          className={`anim-popover-enter pointer-events-none absolute -top-9 z-20 rounded-lg px-3 py-1 font-mono-tabular text-xs font-semibold text-white ${
            liquidGlass ? 'glass-surface-subtle' : 'flat-surface-subtle'
          }`}
        >
          Vol. interno {muted ? 0 : Math.round(volume * 100)}%
        </div>
      )}

      {/* Outer Crimson Click Wheel */}
      <div
        ref={wheelRef}
        onPointerDown={handleWheelPointerDown}
        onPointerMove={handleWheelPointerMove}
        onPointerUp={handleWheelPointerEnd}
        onPointerCancel={handleWheelPointerEnd}
        onLostPointerCapture={handleWheelPointerEnd}
        className={`relative flex h-52 w-52 touch-none items-center justify-center rounded-full transition-all duration-200 sm:h-56 sm:w-56 ${
          liquidGlass ? 'wheel-crimson-glass' : 'wheel-crimson-flat'
        } ${christmasMode ? 'ring-2 ring-sky-200/55 shadow-[0_0_28px_rgba(125,211,252,0.3)]' : ''}`}
      >
        {(liquidGlass || christmasMode) && (
          <>
            <div
              className={`pointer-events-none absolute inset-2 rounded-full border ${
                christmasMode ? 'border-amber-200/45' : 'border-white/25'
              }`}
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-1 rounded-full bg-[linear-gradient(155deg,rgba(255,255,255,0.22)_0%,rgba(255,255,255,0.03)_36%,transparent_60%)]"
              aria-hidden="true"
            />
          </>
        )}

        {/* TOP: MENU */}
        <button
          type="button"
          {...buttonPointerIsolation}
          onClick={triggerButton(onMenu)}
          aria-label="Menú principal y aplicaciones"
          className="absolute top-2 left-1/2 z-10 flex h-12 min-w-[76px] -translate-x-1/2 items-center justify-center rounded-full px-3 text-xs font-bold tracking-[0.18em] text-white/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] transition-transform duration-150 ease-[cubic-bezier(0.22,1.25,0.36,1)] hover:text-white active:scale-90 focus-visible:outline-2 focus-visible:outline-white"
        >
          MENU
        </button>

        {/* LEFT: PREVIOUS */}
        <button
          type="button"
          {...buttonPointerIsolation}
          onClick={triggerButton(onPrev)}
          aria-label="Pista anterior"
          className="absolute top-1/2 left-2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full text-white/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] transition-[transform,background-color] duration-150 ease-[cubic-bezier(0.22,1.25,0.36,1)] hover:bg-white/12 active:scale-88 focus-visible:outline-2 focus-visible:outline-white"
        >
          <SkipBack className="h-5 w-5 fill-current" />
        </button>

        {/* RIGHT: NEXT */}
        <button
          type="button"
          {...buttonPointerIsolation}
          onClick={triggerButton(onNext)}
          aria-label="Siguiente pista"
          className="absolute top-1/2 right-2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full text-white/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] transition-[transform,background-color] duration-150 ease-[cubic-bezier(0.22,1.25,0.36,1)] hover:bg-white/12 active:scale-88 focus-visible:outline-2 focus-visible:outline-white"
        >
          <SkipForward className="h-5 w-5 fill-current" />
        </button>

        {/* BOTTOM: PLAY / PAUSE */}
        <button
          type="button"
          {...buttonPointerIsolation}
          onClick={triggerButton(onPlayPause)}
          aria-label={isPlaying ? 'Pausar reproducción' : 'Reproducir'}
          className="absolute bottom-2 left-1/2 z-10 flex h-12 w-16 -translate-x-1/2 items-center justify-center rounded-full text-white/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.65)] transition-[transform,background-color] duration-150 ease-[cubic-bezier(0.22,1.25,0.36,1)] hover:bg-white/12 active:scale-88 focus-visible:outline-2 focus-visible:outline-white"
        >
          {isPlaying ? (
            <Pause className="h-5 w-5 fill-current" />
          ) : (
            <Play className="h-5 w-5 fill-current translate-x-0.5" />
          )}
        </button>

        {/* CENTER: Tactile Crystal Hub Button */}
        <button
          type="button"
          {...buttonPointerIsolation}
          onClick={triggerButton(onCenterClick)}
          aria-label="Abrir lanzador de aplicaciones PrismaTune"
          className={`relative z-10 flex h-20 w-20 flex-col items-center justify-center overflow-hidden rounded-full text-[11px] font-semibold tracking-wide text-white transition-transform duration-150 ease-[cubic-bezier(0.22,1.25,0.36,1)] hover:scale-[1.03] active:scale-92 focus-visible:outline-2 focus-visible:outline-white ${
            liquidGlass ? 'wheel-center-glass' : 'wheel-center-flat'
          }`}
        >
          {liquidGlass && (
            <div
              className="pointer-events-none absolute inset-x-3 top-1 h-4 rounded-full bg-gradient-to-b from-white/30 to-transparent"
              aria-hidden="true"
            />
          )}
          <span className="font-display text-xs font-bold tracking-wider drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">
            APPS
          </span>
          <span className="mt-0.5 text-[10px] font-normal text-white/75">Centro</span>
        </button>
      </div>
    </div>
  );
};
