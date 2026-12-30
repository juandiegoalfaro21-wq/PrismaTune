import React, { useEffect, useId, useRef, useState } from 'react';
import { ProgressMotionStyle, ProgressTipStyle } from '../types/prismatune';
import { ProgressTipOrnamentArt, ProgressTipOrnamentDefs } from './ProgressTipOrnament';

export interface ProgressMotionOption {
  id: ProgressMotionStyle;
  label: string;
  description: string;
}

export const PROGRESS_MOTION_OPTIONS: ProgressMotionOption[] = [
  {
    id: 'snake',
    label: 'Serpiente',
    description: 'Línea ondulada que serpentea con el adorno en la punta',
  },
  {
    id: 'shake',
    label: 'Temblor',
    description: 'Sacudida rápida y vibración rítmica en toda la barra',
  },
  {
    id: 'ripple',
    label: 'Ondulación',
    description: 'Olas fluidas que suben y bajan suavemente',
  },
  {
    id: 'normal',
    label: 'Avance normal',
    description: 'Línea recta con destello continuo y adorno deslizante',
  },
];

interface WavyProgressBarProps {
  value: number;
  max: number;
  disabled?: boolean;
  isPlaying?: boolean;
  animated: boolean;
  motionStyle: ProgressMotionStyle;
  tipStyle?: ProgressTipStyle;
  accentTheme?: 'rose' | 'emerald' | 'orange' | 'christmas';
  ariaLabel?: string;
  onChange: (nextValue: number) => void;
}

const ACCENT_PALETTES: Record<
  NonNullable<WavyProgressBarProps['accentTheme']>,
  { start: string; end: string; glow: string; stroke: string }
> = {
  rose: {
    start: '#fda4af',
    end: '#e11d48',
    glow: 'rgba(244, 63, 94, 0.55)',
    stroke: '#fb7185',
  },
  christmas: {
    start: '#bae6fd',
    end: '#f43f5e',
    glow: 'rgba(125, 211, 252, 0.55)',
    stroke: '#7dd3fc',
  },
  emerald: {
    start: '#6ee7b7',
    end: '#10b981',
    glow: 'rgba(16, 185, 129, 0.5)',
    stroke: '#34d399',
  },
  orange: {
    start: '#fdba74',
    end: '#f97316',
    glow: 'rgba(249, 115, 22, 0.5)',
    stroke: '#fb923c',
  },
};

function computeWaveY(
  x: number,
  phase: number,
  style: ProgressMotionStyle,
  isPlaying: boolean
): number {
  const midY = 15;
  if (style === 'normal') return midY;

  const leftTaper = Math.min(1, Math.max(0, (x - 2) / 10));

  if (style === 'snake') {
    const amp = (isPlaying ? 4.3 : 3.2) * leftTaper;
    return midY + Math.sin(x * 0.22 - phase * 4.5) * amp;
  }

  if (style === 'shake') {
    const amp = (isPlaying ? 4.2 : 3.0) * leftTaper;
    const rapid =
      Math.sin(x * 0.34 + phase * 12.5) * 0.62 + Math.cos(x * 0.82 - phase * 17.0) * 0.38;
    const verticalJitter = Math.sin(phase * 22.0) * (isPlaying ? 1.25 : 0.75) * leftTaper;
    return midY + rapid * amp + verticalJitter;
  }

  const breathe = 0.4 + 0.6 * Math.abs(Math.sin(phase * 2.1));
  const amp = (isPlaying ? 4.8 : 3.5) * breathe * leftTaper;
  return midY + Math.sin(x * 0.16 - phase * 2.2) * amp;
}

export const WavyProgressBar: React.FC<WavyProgressBarProps> = ({
  value,
  max,
  disabled = false,
  isPlaying = false,
  animated,
  motionStyle,
  tipStyle = 'bead',
  accentTheme = 'rose',
  ariaLabel = 'Posición de reproducción',
  onChange,
}) => {
  const rawId = useId().replace(/:/g, '');
  const gradId = `wgrad-${rawId}`;
  const shimmerId = `wshim-${rawId}`;
  const tipPrefix = `wtip-${rawId}`;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const trackHitRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const glowPathRef = useRef<SVGPathElement | null>(null);
  const pathRef = useRef<SVGPathElement | null>(null);
  const trackLineRef = useRef<SVGLineElement | null>(null);
  const tipGroupRef = useRef<SVGGElement | null>(null);
  const pulseRingRef = useRef<SVGCircleElement | null>(null);

  const [width, setWidth] = useState(280);
  const [isDragging, setIsDragging] = useState(false);

  const safeMax = Math.max(1, max || 1);
  const clampedVal = Math.max(0, Math.min(safeMax, value || 0));
  const pct = disabled ? 0 : Math.min(100, Math.max(0, (clampedVal / safeMax) * 100));

  useEffect(() => {
    if (disabled) {
      activePointerIdRef.current = null;
      setIsDragging(false);
    }
  }, [disabled]);

  const animRef = useRef({
    pct,
    width,
    isPlaying,
    motionStyle,
    tipStyle,
    isDragging,
    disabled,
  });
  animRef.current = { pct, width, isPlaying, motionStyle, tipStyle, isDragging, disabled };

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const next = Math.max(80, Math.round(el.clientWidth));
      setWidth(next);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!animated) return;

    let rafId = 0;
    const startMs = performance.now();

    const drawFrame = (nowMs: number) => {
      if (document.hidden) {
        rafId = window.requestAnimationFrame(drawFrame);
        return;
      }
      const {
        pct: curPct,
        width: curW,
        isPlaying: playing,
        motionStyle: style,
        tipStyle: curTip,
        isDragging: dragging,
        disabled: isDisabled,
      } = animRef.current;

      const phase = ((nowMs - startMs) / 1000) * (playing ? 1 : 0.55);
      const pad = curTip === 'bead' ? 7 : 12;
      const usableW = Math.max(14, curW - pad * 2);
      const tipX = isDisabled ? pad : pad + (curPct / 100) * usableW;
      const midY = 15;

      const tipY = isDisabled ? midY : computeWaveY(tipX, phase, style, playing);

      let pathD = `M ${pad} ${midY} L ${pad} ${midY}`;
      if (tipX > pad + 1) {
        if (style === 'normal') {
          pathD = `M ${pad} ${midY} L ${tipX.toFixed(1)} ${midY}`;
        } else {
          const step = Math.max(2.5, Math.min(5, curW / 120));
          let d = `M ${pad} ${computeWaveY(pad, phase, style, playing).toFixed(2)}`;
          for (let x = pad + step; x < tipX; x += step) {
            const y = computeWaveY(x, phase, style, playing);
            d += ` L ${x.toFixed(1)} ${y.toFixed(2)}`;
          }
          d += ` L ${tipX.toFixed(1)} ${tipY.toFixed(2)}`;
          pathD = d;
        }
      }
      if (pathRef.current) {
        pathRef.current.setAttribute('d', pathD);
      }
      if (glowPathRef.current) {
        glowPathRef.current.setAttribute('d', pathD);
      }

      if (trackLineRef.current) {
        const clearance = curTip === 'bead' ? (dragging ? 8.5 : 7) : dragging ? 13 : 11;
        const rightStart = Math.min(curW - pad, tipX + clearance);
        trackLineRef.current.setAttribute('x1', rightStart.toFixed(1));
        trackLineRef.current.setAttribute('x2', Math.max(rightStart, curW - pad).toFixed(1));
      }

      if (tipGroupRef.current) {
        let tiltDeg = 0;
        if (!isDisabled && style !== 'normal' && curPct > 1) {
          const yPrev = computeWaveY(Math.max(pad, tipX - 3), phase, style, playing);
          const yNext = computeWaveY(tipX + 3, phase, style, playing);
          const rawAngle = (Math.atan2(yNext - yPrev, 6) * 180) / Math.PI;
          const maxTilt = curTip === 'ornament' ? 14 : 9;
          tiltDeg = Math.max(-maxTilt, Math.min(maxTilt, rawAngle * 0.35));
        }
        const scale = dragging ? 1.16 : 1;
        tipGroupRef.current.setAttribute(
          'transform',
          `translate(${tipX.toFixed(1)}, ${tipY.toFixed(2)}) rotate(${tiltDeg.toFixed(1)}) scale(${scale})`
        );
      }

      if (pulseRingRef.current) {
        pulseRingRef.current.setAttribute('cx', tipX.toFixed(1));
        pulseRingRef.current.setAttribute('cy', tipY.toFixed(2));
        if (style === 'normal' || style === 'ripple') {
          const baseR = curTip === 'bead' ? 5.5 : 10;
          const pulse = baseR + ((phase * 6) % 5.5);
          const alpha = Math.max(0, 0.42 * (1 - (pulse - baseR) / 5.5));
          pulseRingRef.current.setAttribute('r', pulse.toFixed(1));
          pulseRingRef.current.setAttribute('stroke-opacity', alpha.toFixed(2));
        } else {
          pulseRingRef.current.setAttribute('stroke-opacity', '0');
        }
      }

      rafId = window.requestAnimationFrame(drawFrame);
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [animated]);

  const palette = ACCENT_PALETTES[accentTheme];

  const computeValueFromClientX = (clientX: number): number => {
    const el = trackHitRef.current || containerRef.current;
    if (!el) return 0;
    const rect = el.getBoundingClientRect();
    const pad = animated ? (tipStyle === 'bead' ? 7 : 12) : 0;
    const usableW = Math.max(1, rect.width - pad * 2);
    const ratio = Math.max(0, Math.min(1, (clientX - (rect.left + pad)) / usableW));
    return ratio * safeMax;
  };

  const handleTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    activePointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
    setIsDragging(true);
    onChange(computeValueFromClientX(e.clientX));
  };

  const handleTrackPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || activePointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    onChange(computeValueFromClientX(e.clientX));
  };

  const endTrackPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    activePointerIdRef.current = null;
    setIsDragging(false);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
  };

  return (
    <div
      ref={containerRef}
      className={`relative flex w-full items-center select-none ${
        animated && tipStyle !== 'bead' ? 'h-9' : 'h-7'
      }`}
    >
      {!animated ? (
        <div className="pointer-events-none h-1.5 w-full overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full rounded-full transition-[width] duration-150"
            style={{
              width: `${pct}%`,
              background: `linear-gradient(90deg, ${palette.start}, ${palette.end})`,
            }}
          />
        </div>
      ) : (
        <svg
          viewBox={`0 0 ${width} 30`}
          className="pointer-events-none h-[30px] w-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={palette.start} />
              <stop offset="100%" stopColor={palette.end} />
            </linearGradient>
            <linearGradient id={shimmerId} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={palette.start} />
              <stop offset="50%" stopColor="#ffffff" />
              <stop offset="100%" stopColor={palette.end} />
            </linearGradient>
            <ProgressTipOrnamentDefs
              idPrefix={tipPrefix}
              accentStart={palette.start}
              accentEnd={palette.end}
            />
          </defs>

          {/* Tramo restante recto a la derecha de la punta */}
          <line
            ref={trackLineRef}
            x1={10}
            y1={15}
            x2={width - 8}
            y2={15}
            stroke="rgba(255,255,255,0.22)"
            strokeWidth={3}
            strokeLinecap="round"
          />

          {/* Halo volumétrico suave bajo la curva */}
          <path
            ref={glowPathRef}
            d={`M 8 15 L ${8 + (pct / 100) * Math.max(12, width - 16)} 15`}
            fill="none"
            stroke={palette.glow}
            strokeWidth={6.4}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={0.42}
          />

          {/* Línea activa ondulada o recta en alta definición */}
          <path
            ref={pathRef}
            d={`M 8 15 L ${8 + (pct / 100) * Math.max(12, width - 16)} 15`}
            fill="none"
            stroke={`url(#${motionStyle === 'normal' ? shimmerId : gradId})`}
            strokeWidth={3.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              filter: `drop-shadow(0 0 4px ${palette.glow})`,
            }}
          />

          {/* Anillo de pulso para ondulación / avance normal */}
          <circle
            ref={pulseRingRef}
            cx={8}
            cy={15}
            r={6}
            fill="none"
            stroke={palette.stroke}
            strokeWidth={1.4}
            strokeOpacity={0}
          />

          {/* Adorno 3D o bolita que avanza en la punta */}
          <g ref={tipGroupRef} transform="translate(8, 15)">
            <ProgressTipOrnamentArt
              tipStyle={tipStyle}
              idPrefix={tipPrefix}
              isDragging={isDragging}
              disabled={disabled}
            />
          </g>
        </svg>
      )}

      <div
        ref={trackHitRef}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={ariaLabel}
        aria-disabled={disabled}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={disabled ? 0 : Math.round(clampedVal)}
        onPointerDown={handleTrackPointerDown}
        onPointerMove={handleTrackPointerMove}
        onPointerUp={endTrackPointer}
        onPointerCancel={endTrackPointer}
        onLostPointerCapture={endTrackPointer}
        onKeyDown={(e) => {
          if (disabled) return;
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            onChange(Math.min(safeMax, clampedVal + 5));
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            onChange(Math.max(0, clampedVal - 5));
          }
        }}
        className={`absolute inset-x-0 top-0 bottom-0 z-10 touch-none ${
          disabled ? 'cursor-default pointer-events-none' : 'cursor-pointer'
        }`}
      />
    </div>
  );
};
