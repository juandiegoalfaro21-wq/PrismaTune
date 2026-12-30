import React, { useEffect, useRef, useState } from 'react';
import {
  Battery,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  X,
  Zap,
} from 'lucide-react';
import { audioEngine } from '../services/audioEngine';
import { CoverPalette, getResolvedTrackCover } from '../services/colorExtractor';
import { AudioMetersSnapshot, Track, VisualizerMode } from '../types/prismatune';

interface AmbientVisualizerModalProps {
  open: boolean;
  timeStr: string;
  dateStr: string;
  track: Track | null;
  isPlaying: boolean;
  palette: CoverPalette;
  batteryLevel: number | null;
  isCharging: boolean;
  initialMode?: VisualizerMode;
  onChangeMode?: (mode: VisualizerMode) => void;
  onClose: () => void;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
}

const VIS_MODES: { id: VisualizerMode; label: string }[] = [
  { id: 'spectrum', label: 'Espectro' },
  { id: 'bars3d', label: 'Barras 3D' },
  { id: 'wave', label: 'Ondas' },
  { id: 'circular', label: 'Circular' },
  { id: 'particles', label: 'Partículas' },
  { id: 'milkdrop', label: 'MilkDrop' },
  { id: 'bassTreble', label: 'Bajos/Agudos' },
];

export const AmbientVisualizerModal: React.FC<AmbientVisualizerModalProps> = ({
  open,
  timeStr,
  dateStr,
  track,
  isPlaying,
  palette,
  batteryLevel,
  isCharging,
  initialMode = 'spectrum',
  onChangeMode,
  onClose,
  onTogglePlay,
  onPrev,
  onNext,
}) => {
  const [mode, setMode] = useState<VisualizerMode>(initialMode);
  const [cinemaRot, setCinemaRot] = useState(false);
  const [meters, setMeters] = useState<AudioMetersSnapshot>({
    rmsDb: -60,
    peakDb: -60,
    vuPercent: 0,
    clipping: false,
    lufsApprox: -60,
  });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (open) return;
    if (cinemaRot) {
      setCinemaRot(false);
      const orientation = screen.orientation as ScreenOrientation & { unlock?: () => void };
      orientation?.unlock?.();
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    }
  }, [open, cinemaRot]);

  useEffect(() => {
    if (!open) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const freqBuf = new Uint8Array(new ArrayBuffer(256));
    const waveBuf = new Uint8Array(new ArrayBuffer(256));
    const particles = Array.from({ length: 58 }, (_, i) => ({
      angle: (i / 58) * Math.PI * 2,
      radius: 0.15 + Math.random() * 0.65,
      speed: 0.004 + Math.random() * 0.012,
      size: 2 + Math.random() * 4,
    }));

    let rafId = 0;
    let phase = 0;
    let frame = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = () => {
      if (document.hidden) {
        rafId = requestAnimationFrame(draw);
        return;
      }
      frame++;
      phase += isPlaying ? 0.045 : 0.014;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const hasFreq = audioEngine.getFrequencyData(freqBuf);
      const hasWave = audioEngine.getTimeDomainData(waveBuf);

      if (isPlaying && frame % 8 === 0) {
        setMeters(audioEngine.getAudioMeters());
      }

      if (mode === 'milkdrop') {
        ctx.fillStyle = 'rgba(4,4,9,0.16)';
        ctx.fillRect(0, 0, w, h);
      } else {
        ctx.clearRect(0, 0, w, h);
      }

      const bassEnergy = hasFreq
        ? (freqBuf[1] + freqBuf[2] + freqBuf[3] + freqBuf[4]) / (4 * 255)
        : isPlaying
        ? 0.35 + 0.28 * Math.abs(Math.sin(phase * 1.4))
        : 0.08;
      const trebleEnergy = hasFreq
        ? (freqBuf[80] + freqBuf[110] + freqBuf[140] + freqBuf[170]) / (4 * 255)
        : isPlaying
        ? 0.25 + 0.22 * Math.abs(Math.cos(phase * 1.9))
        : 0.05;

      if (mode === 'spectrum') {
        const count = 64;
        const gap = 4;
        const barW = Math.max(2, (w - gap * (count - 1)) / count);
        for (let i = 0; i < count; i++) {
          const val = hasFreq
            ? freqBuf[Math.floor((i / count) * 190)] / 255
            : isPlaying
            ? 0.16 + 0.28 * Math.abs(Math.sin(phase * 1.3 + i * 0.28))
            : 0.06 + 0.04 * Math.sin(phase + i * 0.22);
          const bh = Math.max(6, val * h * 0.88);
          const x = i * (barW + gap);
          const y = h - bh;
          const grad = ctx.createLinearGradient(0, y, 0, h);
          grad.addColorStop(0, `rgba(${palette.accentRgb}, ${(0.55 + val * 0.45).toFixed(2)})`);
          grad.addColorStop(0.55, `rgba(${palette.primaryRgb}, ${(0.35 + val * 0.45).toFixed(2)})`);
          grad.addColorStop(1, `rgba(${palette.secondaryRgb}, 0.1)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.roundRect(x, y, barW, bh, [barW / 2, barW / 2, 0, 0]);
          ctx.fill();
        }
      } else if (mode === 'bars3d') {
        const count = 42;
        const barW = Math.max(4, w / count - 4);
        const midY = h * 0.56;
        for (let i = 0; i < count; i++) {
          const val = hasFreq
            ? freqBuf[Math.floor((i / count) * 170)] / 255
            : isPlaying
            ? 0.2 + 0.3 * Math.abs(Math.sin(phase * 1.5 + i * 0.3))
            : 0.08;
          const bh = Math.max(8, val * h * 0.46);
          const x = i * (w / count) + 2;
          // Top volumetric bar
          const grad = ctx.createLinearGradient(x, midY - bh, x + barW, midY);
          grad.addColorStop(0, `rgba(${palette.accentRgb}, 0.95)`);
          grad.addColorStop(1, `rgba(${palette.primaryRgb}, 0.65)`);
          ctx.fillStyle = grad;
          ctx.fillRect(x, midY - bh, barW, bh);
          // 3D side cap highlight
          ctx.fillStyle = 'rgba(255,255,255,0.45)';
          ctx.fillRect(x, midY - bh, barW, 3);
          // Mirror reflection
          ctx.fillStyle = `rgba(${palette.secondaryRgb}, ${(val * 0.34).toFixed(2)})`;
          ctx.fillRect(x, midY + 4, barW, bh * 0.55);
        }
      } else if (mode === 'wave') {
        for (let layer = 0; layer < 3; layer++) {
          ctx.beginPath();
          const amp = (h * (0.22 - layer * 0.05)) * (isPlaying ? 1 : 0.4);
          for (let x = 0; x <= w; x += 6) {
            const norm = x / w;
            const sample = hasWave
              ? (waveBuf[Math.floor(norm * 220)] - 128) / 128
              : Math.sin(norm * Math.PI * (5 + layer) + phase * (1.6 + layer * 0.4)) * 0.55;
            const y = h / 2 + sample * amp + Math.sin(norm * Math.PI * 2 + phase + layer) * 14;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle =
            layer === 0
              ? `rgba(${palette.accentRgb}, 0.95)`
              : layer === 1
              ? `rgba(${palette.primaryRgb}, 0.7)`
              : `rgba(${palette.secondaryRgb}, 0.45)`;
          ctx.lineWidth = 3 - layer * 0.6;
          ctx.stroke();
        }
      } else if (mode === 'circular') {
        const cx = w / 2;
        const cy = h / 2;
        const baseR = Math.min(w, h) * 0.25;
        const spokes = 72;
        for (let i = 0; i < spokes; i++) {
          const angle = (i / spokes) * Math.PI * 2 + phase * 0.2;
          const val = hasFreq
            ? freqBuf[Math.floor((i / spokes) * 150)] / 255
            : isPlaying
            ? 0.2 + 0.3 * Math.abs(Math.sin(phase * 1.4 + i * 0.26))
            : 0.06;
          const len = baseR * 0.25 + val * Math.min(w, h) * 0.24;
          const x1 = cx + Math.cos(angle) * baseR;
          const y1 = cy + Math.sin(angle) * baseR;
          const x2 = cx + Math.cos(angle) * (baseR + len);
          const y2 = cy + Math.sin(angle) * (baseR + len);
          ctx.strokeStyle = `rgba(${i % 2 === 0 ? palette.accentRgb : palette.primaryRgb}, ${(0.45 + val * 0.55).toFixed(2)})`;
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      } else if (mode === 'particles') {
        const cx = w / 2;
        const cy = h / 2;
        for (const p of particles) {
          p.angle += p.speed * (1 + bassEnergy * 2.5);
          const r = p.radius * Math.min(w, h) * (0.48 + bassEnergy * 0.14);
          const x = cx + Math.cos(p.angle) * r;
          const y = cy + Math.sin(p.angle * 1.3) * r * 0.65;
          ctx.beginPath();
          ctx.arc(x, y, p.size * (0.8 + trebleEnergy * 1.4), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${palette.accentRgb}, ${(0.35 + bassEnergy * 0.55).toFixed(2)})`;
          ctx.fill();
        }
      } else if (mode === 'milkdrop') {
        const cx = w / 2;
        const cy = h / 2;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(phase * 0.35);
        for (let r = 0; r < 5; r++) {
          ctx.beginPath();
          const rad = (24 + r * 24) * (1 + bassEnergy * 0.6);
          for (let a = 0; a <= Math.PI * 2 + 0.1; a += 0.18) {
            const warp = Math.sin(a * (4 + r) + phase * 2) * (14 + trebleEnergy * 26);
            const x = Math.cos(a) * (rad + warp);
            const y = Math.sin(a) * (rad + warp);
            if (a === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = `hsla(${(phase * 50 + r * 62) % 360}, 92%, 66%, 0.72)`;
          ctx.lineWidth = 2.2;
          ctx.stroke();
        }
        ctx.restore();
      } else if (mode === 'bassTreble') {
        const cx = w / 2;
        const cy = h / 2;
        // Left Bass Reactor
        ctx.beginPath();
        ctx.arc(cx * 0.58, cy, Math.min(w, h) * (0.18 + bassEnergy * 0.2), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${palette.primaryRgb}, ${(0.32 + bassEnergy * 0.5).toFixed(2)})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(${palette.accentRgb}, 0.85)`;
        ctx.lineWidth = 3;
        ctx.stroke();

        // Right Treble Reactor
        ctx.beginPath();
        ctx.arc(cx * 1.42, cy, Math.min(w, h) * (0.14 + trebleEnergy * 0.22), 0, Math.PI * 2);
        ctx.fillStyle = `rgba(56, 189, 248, ${(0.28 + trebleEnergy * 0.55).toFixed(2)})`;
        ctx.fill();
        ctx.strokeStyle = 'rgba(186,230,253,0.9)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      rafId = requestAnimationFrame(draw);
    };

    draw();
    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(rafId);
    };
  }, [open, isPlaying, palette, mode]);

  if (!open) return null;

  return (
    <div
      className="anim-backdrop-enter fixed inset-0 z-[60] flex flex-col items-center justify-between overflow-hidden px-4 py-5 text-white sm:px-6 sm:py-6"
      style={{
        background: `radial-gradient(120% 90% at 50% 25%, rgba(${palette.primaryRgb}, 0.65) 0%, rgba(${palette.secondaryRgb}, 0.42) 48%, #040407 100%)`,
      }}
    >
      {/* Top Bar: Battery, Live Meters, Cinema Toggle, Close */}
      <div className="flex w-full max-w-5xl flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-full border border-white/20 bg-black/35 px-3 py-1.5 font-mono-tabular text-xs backdrop-blur-xl">
            {isCharging ? (
              <Zap className="h-3.5 w-3.5 fill-emerald-300 text-emerald-300" />
            ) : (
              <Battery className="h-3.5 w-3.5 text-white/80" />
            )}
            <span>{batteryLevel !== null ? `${batteryLevel}%` : 'N/D'}</span>
          </div>
          <div className="hidden items-center gap-2 rounded-full border border-white/18 bg-black/35 px-3 py-1.5 font-mono-tabular text-[11px] backdrop-blur-xl sm:flex">
            <span className="text-sky-300">RMS {meters.rmsDb}dB</span>
            <span className="text-amber-300">Peak {meters.peakDb}dB</span>
            {meters.clipping && <span className="font-bold text-rose-400">CLIP</span>}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !cinemaRot;
              setCinemaRot(next);
              const orientation = screen.orientation as ScreenOrientation & {
                lock?: (o: string) => Promise<void>;
                unlock?: () => void;
              };
              if (next) {
                document.documentElement.requestFullscreen?.().catch(() => {});
                orientation?.lock?.('landscape').catch(() => {});
              } else {
                orientation?.unlock?.();
                if (document.fullscreenElement) {
                  document.exitFullscreen?.().catch(() => {});
                }
              }
            }}
            aria-label="Modo Cine Horizontal"
            className="press-spring flex h-9 items-center gap-1.5 rounded-full border border-white/25 bg-black/35 px-3 text-xs font-semibold backdrop-blur-xl hover:bg-white/20"
          >
            {cinemaRot ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{cinemaRot ? 'Salir Cine' : 'Modo Cine'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar visualizador"
            className="press-spring flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-black/35 text-white backdrop-blur-xl hover:bg-white/20"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>
      </div>

      {/* Mode Switcher Strip */}
      <div className="prismatune-scroll mt-2 flex max-w-full gap-1.5 overflow-x-auto pb-1">
        {VIS_MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => {
              setMode(m.id);
              onChangeMode?.(m.id);
            }}
            className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
              mode === m.id
                ? 'bg-white text-slate-950 shadow-lg'
                : 'border border-white/18 bg-black/35 text-white/80 hover:bg-white/15'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      {/* Center Responsive Stage (vertical stack on portrait, side-by-side on landscape) */}
      <div className="flex w-full max-w-5xl flex-1 flex-col items-center justify-center gap-4 landscape:flex-row landscape:gap-8">
        <div className="flex flex-col items-center text-center">
          <span className="text-[11px] font-semibold tracking-[0.26em] text-white/80">
            {dateStr.toUpperCase()}
          </span>
          <div className="clock-outlined-glass text-[62px] leading-none sm:text-[96px] landscape:text-[64px]">
            {timeStr}
          </div>
        </div>

        {track && (
          <div className="flex items-center gap-4 landscape:flex-row flex-col text-center landscape:text-left">
            <img
              src={getResolvedTrackCover(track)}
              alt={track.title}
              className="h-28 w-28 rounded-3xl border border-white/35 object-cover shadow-[0_20px_50px_rgba(0,0,0,0.65)] sm:h-36 sm:w-36"
            />
            <div className="flex flex-col items-center gap-2 landscape:items-start">
              <div className="max-w-[260px]">
                <div className="truncate font-display text-lg font-bold text-white sm:text-xl">
                  {track.title}
                </div>
                <div className="truncate text-xs text-white/75 sm:text-sm">{track.artist}</div>
              </div>
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onPrev}
                  aria-label="Anterior"
                  className="press-spring flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/12 hover:bg-white/22"
                >
                  <SkipBack className="h-4.5 w-4.5 fill-current" />
                </button>
                <button
                  type="button"
                  onClick={onTogglePlay}
                  aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
                  className="press-spring flex h-12 w-12 items-center justify-center rounded-full border border-white/40 bg-white/24 shadow-lg hover:bg-white/34"
                >
                  {isPlaying ? (
                    <Pause className="h-5 w-5 fill-current" />
                  ) : (
                    <Play className="h-5 w-5 translate-x-0.5 fill-current" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={onNext}
                  aria-label="Siguiente"
                  className="press-spring flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-white/12 hover:bg-white/22"
                >
                  <SkipForward className="h-4.5 w-4.5 fill-current" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom 60fps Live Audio Visualizer Canvas */}
      <canvas ref={canvasRef} className="h-32 w-full max-w-5xl rounded-2xl opacity-95 sm:h-40 landscape:h-28" />
    </div>
  );
};
