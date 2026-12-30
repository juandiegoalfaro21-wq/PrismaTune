import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AudioLines,
  BookmarkPlus,
  Gauge,
  Power,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Waves,
} from 'lucide-react';
import { audioEngine } from '../services/audioEngine';
import {
  compress31To5Bands,
  DEFAULT_DSP_EFFECTS,
  DEFAULT_PARAMETRIC_BANDS,
  expand5To31Bands,
  formatFreqLabel,
  ISO_10_INDICES,
  ISO_20_INDICES,
  ISO_31_FREQUENCIES,
  PRO_EQ_PRESETS,
} from '../services/proAudioPresets';
import {
  AudioMetersSnapshot,
  DspEffectsConfig,
  EQConfig,
  EQPreset,
  EqViewMode,
  ParametricBand,
  ParametricFilterType,
  ReverbRoomType,
  SavedEqPreset,
} from '../types/prismatune';

interface ProEqualizerStudioProps {
  liquidGlass: boolean;
  christmasMode?: boolean;
  eq: EQConfig;
  isPlaying: boolean;
  onChangeEq: (next: EQConfig) => void;
}

const ALL_PRESET_KEYS = Object.keys(PRO_EQ_PRESETS) as Exclude<EQPreset, 'custom'>[];
const REVERB_ROOMS: { id: ReverbRoomType; label: string }[] = [
  { id: 'studio', label: 'Estudio' },
  { id: 'club', label: 'Club' },
  { id: 'hall', label: 'Sala' },
  { id: 'arena', label: 'Estadio' },
  { id: 'cathedral', label: 'Catedral' },
];

/** Rotary SVG Knob for Hardware Rack view */
const RotaryKnob: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  accent?: string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, unit = '', accent = '#38bdf8', onChange }) => {
  const startY = useRef<number | null>(null);
  const startVal = useRef<number>(value);
  const pct = Math.max(0, Math.min(1, (value - min) / Math.max(0.0001, max - min)));
  const angle = -135 + pct * 270;

  return (
    <div className="flex flex-col items-center gap-1 select-none">
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          startY.current = e.clientY;
          startVal.current = value;
        }}
        onPointerMove={(e) => {
          if (startY.current === null || (e.pointerType !== 'touch' && e.buttons === 0)) return;
          const dy = startY.current - e.clientY;
          const next = startVal.current + (dy / 120) * (max - min);
          const clamped = Math.max(min, Math.min(max, next));
          onChange(Math.round(clamped * 100) / 100);
        }}
        onPointerUp={() => {
          startY.current = null;
        }}
        onPointerCancel={() => {
          startY.current = null;
        }}
        onKeyDown={(e) => {
          const step = (max - min) / 40;
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
            e.preventDefault();
            onChange(Math.min(max, Math.round((value + step) * 100) / 100));
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
            e.preventDefault();
            onChange(Math.max(min, Math.round((value - step) * 100) / 100));
          }
        }}
        className="relative flex h-12 w-12 cursor-ns-resize touch-none items-center justify-center rounded-full border border-white/25 bg-gradient-to-b from-[#272b35] to-[#0f1117] shadow-[inset_0_2px_4px_rgba(255,255,255,0.2),0_6px_14px_rgba(0,0,0,0.6)]"
      >
        <svg viewBox="0 0 48 48" className="absolute inset-0 h-full w-full">
          <circle
            cx="24"
            cy="24"
            r="20"
            fill="none"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="2.5"
            strokeDasharray="94 40"
            strokeDashoffset="-17"
            transform="rotate(135 24 24)"
          />
          <circle
            cx="24"
            cy="24"
            r="20"
            fill="none"
            stroke={accent}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeDasharray={`${Math.max(2, pct * 94)} 140`}
            strokeDashoffset="-17"
            transform="rotate(135 24 24)"
          />
        </svg>
        <div
          className="relative h-8 w-8 rounded-full bg-gradient-to-b from-white/16 to-black/60"
          style={{ transform: `rotate(${angle}deg)` }}
        >
          <span
            className="absolute left-1/2 top-1 h-2.5 w-1 -translate-x-1/2 rounded-full"
            style={{ backgroundColor: accent, boxShadow: `0 0 6px ${accent}` }}
          />
        </div>
      </div>
      <div className="text-center leading-tight">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">{label}</div>
        <div className="font-mono-tabular text-[10px] text-white/85">
          {Math.abs(value) >= 100 ? Math.round(value) : value.toFixed(Math.abs(max - min) <= 2 ? 2 : 1)}
          {unit}
        </div>
      </div>
    </div>
  );
};

function logFreqToX(freq: number, width: number): number {
  const minLog = Math.log10(20);
  const maxLog = Math.log10(20000);
  return ((Math.log10(Math.max(20, Math.min(20000, freq))) - minLog) / (maxLog - minLog)) * width;
}

function xToLogFreq(x: number, width: number): number {
  const minLog = Math.log10(20);
  const maxLog = Math.log10(20000);
  const t = Math.max(0, Math.min(1, x / Math.max(1, width)));
  return Math.round(Math.pow(10, minLog + t * (maxLog - minLog)));
}

function dbToY(db: number, height: number, maxDb = 15): number {
  const norm = 0.5 - db / (maxDb * 2);
  return Math.max(6, Math.min(height - 6, norm * height));
}

function yToDb(y: number, height: number, maxDb = 15): number {
  const norm = 0.5 - y / Math.max(1, height);
  return Math.max(-maxDb, Math.min(maxDb, Math.round(norm * maxDb * 2 * 2) / 2));
}

function approxBandResponseDb(band: ParametricBand, freq: number): number {
  if (!band.enabled) return 0;
  const ratio = freq / Math.max(20, band.frequency);
  const logDist = Math.log2(ratio);
  switch (band.type) {
    case 'lowcut':
      return freq < band.frequency ? -18 * Math.min(1, Math.abs(logDist) * 1.4) : 0;
    case 'highcut':
      return freq > band.frequency ? -18 * Math.min(1, Math.abs(logDist) * 1.4) : 0;
    case 'lowshelf': {
      const s = 1 / (1 + Math.exp(logDist * 2.2));
      return band.gain * s;
    }
    case 'highshelf': {
      const s = 1 / (1 + Math.exp(-logDist * 2.2));
      return band.gain * s;
    }
    case 'bandpass': {
      const width = Math.max(0.2, 1.4 / band.q);
      return -14 * Math.min(1, (logDist * logDist) / (width * width));
    }
    default: {
      const width = Math.max(0.18, 1.1 / band.q);
      return band.gain * Math.exp(-(logDist * logDist) / (2 * width * width));
    }
  }
}

export const ProEqualizerStudio: React.FC<ProEqualizerStudioProps> = ({
  liquidGlass,
  christmasMode = false,
  eq,
  isPlaying,
  onChangeEq,
}) => {
  const viewMode: EqViewMode = eq.viewMode || 'vertical';
  const bandCount: 5 | 10 | 20 | 31 = eq.bandCount || 10;
  const eqEnabled = eq.eqEnabled !== false;
  const toneEnabled = eq.toneEnabled !== false;
  const limitEnabled = eq.limitEnabled !== false;
  const dsp: DspEffectsConfig = { ...DEFAULT_DSP_EFFECTS, ...(eq.dsp || {}) };
  const bands31: number[] = useMemo(() => {
    if (eq.graphicBands31 && eq.graphicBands31.length === 31) return eq.graphicBands31;
    return expand5To31Bands(eq.bands);
  }, [eq.graphicBands31, eq.bands]);

  const parametricBands: ParametricBand[] = useMemo(() => {
    if (eq.parametricBands && eq.parametricBands.length === 6) return eq.parametricBands;
    return DEFAULT_PARAMETRIC_BANDS;
  }, [eq.parametricBands]);

  const [selectedParamIdx, setSelectedParamIdx] = useState<number>(2);
  const [draggingParamIdx, setDraggingParamIdx] = useState<number | null>(null);
  const [draggingMobileIdx, setDraggingMobileIdx] = useState<number | null>(null);
  const [savePresetName, setSavePresetName] = useState('');
  const [showSaveBar, setShowSaveBar] = useState(false);
  const [meters, setMeters] = useState<AudioMetersSnapshot>({
    rmsDb: -60,
    peakDb: -60,
    vuPercent: 0,
    clipping: false,
    lufsApprox: -60,
  });

  const liveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const paramCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const hwSpectrumRef = useRef<HTMLCanvasElement | null>(null);

  const visibleIndices = useMemo(() => {
    if (bandCount === 31) return ISO_31_FREQUENCIES.map((_, i) => i);
    if (bandCount === 20) return ISO_20_INDICES;
    if (bandCount === 10) return ISO_10_INDICES;
    return [4, 10, 17, 23, 28];
  }, [bandCount]);

  // Live meters & spectrum loop
  useEffect(() => {
    const fftBuf = new Uint8Array(new ArrayBuffer(256));
    let rafId = 0;
    let frame = 0;
    let phase = 0;

    const tick = () => {
      if (document.hidden) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      frame++;
      phase += isPlaying ? 0.08 : 0.02;
      const hasAudio = audioEngine.getFrequencyData(fftBuf);

      if (viewMode === 'hardware' && frame % 4 === 0) {
        setMeters(audioEngine.getAudioMeters());
      }

      // 1) Bottom curve canvas in Vertical mode
      if (viewMode === 'vertical' && liveCanvasRef.current) {
        const c = liveCanvasRef.current;
        const ctx = c.getContext('2d');
        if (ctx) {
          const w = c.clientWidth;
          const h = c.clientHeight;
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          if (c.width !== w * dpr || c.height !== h * dpr) {
            c.width = w * dpr;
            c.height = h * dpr;
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, w, h);

          // Grid lines
          ctx.strokeStyle = 'rgba(255,255,255,0.08)';
          ctx.lineWidth = 1;
          for (let g = 1; g < 4; g++) {
            const y = (h / 4) * g;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
          }

          // Live background bars
          const barCount = 44;
          const bw = w / barCount;
          for (let i = 0; i < barCount; i++) {
            const raw = hasAudio
              ? fftBuf[Math.floor((i / barCount) * 180)] / 255
              : isPlaying
              ? 0.14 + 0.18 * Math.abs(Math.sin(phase + i * 0.25))
              : 0.05;
            const bh = raw * h * 0.85;
            ctx.fillStyle = `rgba(56, 189, 248, ${(0.12 + raw * 0.28).toFixed(2)})`;
            ctx.fillRect(i * bw + 1, h - bh, Math.max(1, bw - 2), bh);
          }

          // EQ response curve
          ctx.beginPath();
          visibleIndices.forEach((isoIdx, i) => {
            const x = (i / Math.max(1, visibleIndices.length - 1)) * w;
            const db = eqEnabled ? bands31[isoIdx] ?? 0 : 0;
            const y = dbToY(db, h, 15);
            if (i === 0) ctx.moveTo(x, y);
            else {
              const prevIso = visibleIndices[i - 1];
              const px = ((i - 1) / Math.max(1, visibleIndices.length - 1)) * w;
              const py = dbToY(eqEnabled ? bands31[prevIso] ?? 0 : 0, h, 15);
              ctx.bezierCurveTo((px + x) / 2, py, (px + x) / 2, y, x, y);
            }
          });
          ctx.strokeStyle = christmasMode ? '#fbbf24' : '#38bdf8';
          ctx.lineWidth = 2.4;
          ctx.stroke();
        }
      }

      // 2) Parametric FabFilter-style FFT canvas
      if (viewMode === 'parametric' && paramCanvasRef.current) {
        const c = paramCanvasRef.current;
        const ctx = c.getContext('2d');
        if (ctx) {
          const w = c.clientWidth;
          const h = c.clientHeight;
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          if (c.width !== w * dpr || c.height !== h * dpr) {
            c.width = w * dpr;
            c.height = h * dpr;
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, w, h);

          // Live FFT fill
          ctx.beginPath();
          ctx.moveTo(0, h);
          const samples = 96;
          for (let i = 0; i <= samples; i++) {
            const freq = xToLogFreq((i / samples) * w, w);
            const bin = Math.min(255, Math.floor((freq / 20000) * 240));
            const raw = hasAudio
              ? fftBuf[bin] / 255
              : isPlaying
              ? 0.16 + 0.16 * Math.abs(Math.sin(phase * 1.1 + i * 0.2))
              : 0.04;
            ctx.lineTo((i / samples) * w, h - raw * h * 0.72);
          }
          ctx.lineTo(w, h);
          ctx.closePath();
          const fftGrad = ctx.createLinearGradient(0, 0, 0, h);
          fftGrad.addColorStop(0, 'rgba(56,189,248,0.28)');
          fftGrad.addColorStop(1, 'rgba(15,23,42,0.04)');
          ctx.fillStyle = fftGrad;
          ctx.fill();

          // Individual colored parametric fills
          const steps = 120;
          for (const band of parametricBands) {
            if (!band.enabled) continue;
            ctx.beginPath();
            const baseY = dbToY(0, h, 15);
            ctx.moveTo(0, baseY);
            for (let s = 0; s <= steps; s++) {
              const x = (s / steps) * w;
              const freq = xToLogFreq(x, w);
              const db = approxBandResponseDb(band, freq);
              ctx.lineTo(x, dbToY(db, h, 15));
            }
            ctx.lineTo(w, baseY);
            ctx.closePath();
            ctx.fillStyle = `${band.color}26`;
            ctx.fill();
            ctx.strokeStyle = `${band.color}99`;
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }

          // Combined white/gold master curve
          ctx.beginPath();
          for (let s = 0; s <= steps; s++) {
            const x = (s / steps) * w;
            const freq = xToLogFreq(x, w);
            const sumDb = eqEnabled
              ? parametricBands.reduce((acc, b) => acc + approxBandResponseDb(b, freq), 0)
              : 0;
            const y = dbToY(sumDb, h, 15);
            if (s === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = '#f8fafc';
          ctx.lineWidth = 2.4;
          ctx.stroke();
        }
      }

      // 3) Hardware rack blue/green vertical spectrum
      if (viewMode === 'hardware' && hwSpectrumRef.current) {
        const c = hwSpectrumRef.current;
        const ctx = c.getContext('2d');
        if (ctx) {
          const w = c.clientWidth;
          const h = c.clientHeight;
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          if (c.width !== w * dpr || c.height !== h * dpr) {
            c.width = w * dpr;
            c.height = h * dpr;
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, w, h);

          const bars = 36;
          const gap = 3;
          const bw = Math.max(2, (w - gap * (bars - 1)) / bars);
          for (let i = 0; i < bars; i++) {
            const raw = hasAudio
              ? fftBuf[Math.floor((i / bars) * 200)] / 255
              : isPlaying
              ? 0.18 + 0.3 * Math.abs(Math.sin(phase * 1.2 + i * 0.34))
              : 0.06;
            const segs = Math.max(1, Math.round(raw * 14));
            const sh = (h - 14) / 14;
            for (let s = 0; s < segs; s++) {
              const color =
                s >= 12 ? '#ef4444' : s >= 9 ? '#facc15' : s >= 5 ? '#22c55e' : '#38bdf8';
              ctx.fillStyle = color;
              ctx.fillRect(i * (bw + gap), h - (s + 1) * (sh + 1), bw, Math.max(2, sh - 1));
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [viewMode, isPlaying, bands31, parametricBands, visibleIndices, eqEnabled, christmasMode]);

  const updateDsp = (patch: Partial<DspEffectsConfig>) => {
    onChangeEq({
      ...eq,
      dsp: { ...dsp, ...patch },
    });
  };

  const applyPreset = (key: Exclude<EQPreset, 'custom'>) => {
    const def = PRO_EQ_PRESETS[key];
    onChangeEq({
      ...eq,
      preset: key,
      bands: [...def.bands5] as [number, number, number, number, number],
      graphicBands31: expand5To31Bands(def.bands5),
      preampDb: def.preampDb,
      bassBoostDb: def.bassBoostDb ?? 0,
      reverbMix: def.reverbMix ?? 0,
      virtualizer: def.virtualizer ?? 0,
    });
  };

  const handle31BandChange = (isoIdx: number, db: number) => {
    const clamped = Math.max(-15, Math.min(15, Math.round(db * 2) / 2));
    const next31 = [...bands31];
    next31[isoIdx] = clamped;
    onChangeEq({
      ...eq,
      preset: 'custom',
      graphicBands31: next31,
      bands: compress31To5Bands(next31),
    });
  };

  const handleSaveCustomPreset = () => {
    const name = savePresetName.trim();
    if (!name) return;
    const item: SavedEqPreset = {
      id: `eq-p-${Date.now()}`,
      name,
      bands5: [...eq.bands] as [number, number, number, number, number],
      bands31: [...bands31],
      preampDb: eq.preampDb,
      bassBoostDb: eq.bassBoostDb ?? 0,
      reverbMix: eq.reverbMix ?? 0,
      virtualizer: eq.virtualizer ?? 0,
      createdAt: Date.now(),
    };
    onChangeEq({
      ...eq,
      customPresets: [item, ...(eq.customPresets || [])].slice(0, 12),
    });
    setSavePresetName('');
    setShowSaveBar(false);
  };

  const handleParamPointer = (e: React.PointerEvent<HTMLDivElement>, idx: number) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const nextBands = parametricBands.map((b, i) =>
      i === idx
        ? {
            ...b,
            enabled: true,
            frequency: xToLogFreq(x, rect.width),
            gain: yToDb(y, rect.height, 15),
          }
        : b
    );
    onChangeEq({ ...eq, preset: 'custom', parametricBands: nextBands });
  };

  const selectedParam = parametricBands[selectedParamIdx] || parametricBands[0];
  const surface = liquidGlass
    ? 'border border-white/18 bg-black/42 backdrop-blur-2xl'
    : 'border border-white/10 bg-[#0d1118]';

  return (
    <div className="flex flex-col gap-3.5 text-white">
      {/* Top 4-Mode Studio Switcher */}
      <div className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl p-2 ${surface}`}>
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'vertical' as EqViewMode, label: 'Sliders Verticales', icon: SlidersHorizontal },
            { id: 'mobile' as EqViewMode, label: 'Curva Móvil', icon: Waves },
            { id: 'parametric' as EqViewMode, label: 'Paramétrico Pro', icon: Activity },
            { id: 'hardware' as EqViewMode, label: 'Estudio / Rack', icon: Gauge },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = viewMode === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeEq({ ...eq, viewMode: tab.id })}
                className={`press-spring flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-gradient-to-r from-sky-500/90 to-cyan-400/90 text-slate-950 shadow-[0_6px_18px_-4px_rgba(56,189,248,0.65)]'
                    : 'bg-white/6 text-slate-200 hover:bg-white/14'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Master ON / OFF Switch */}
        <button
          type="button"
          onClick={() => onChangeEq({ ...eq, eqEnabled: !eqEnabled })}
          className={`press-spring flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
            eqEnabled
              ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
              : 'border-white/15 bg-white/5 text-slate-400'
          }`}
        >
          <Power className="h-3.5 w-3.5" />
          <span>{eqEnabled ? 'EQ ACTIVO' : 'BYPASS'}</span>
        </button>
      </div>

      {/* Reference-style Control Toolbar: Band Count + Reset/Save/Custom/Equ/Tone/Limit */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {([5, 10, 20, 31] as const).map((cnt) => (
            <button
              key={cnt}
              type="button"
              onClick={() => onChangeEq({ ...eq, bandCount: cnt })}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                bandCount === cnt
                  ? 'bg-amber-400 text-slate-950'
                  : 'border border-white/14 bg-white/6 text-slate-300 hover:bg-white/12'
              }`}
            >
              {cnt} Bandas
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => applyPreset('normal')}
            className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/6 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/14"
          >
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
          <button
            type="button"
            onClick={() => setShowSaveBar((s) => !s)}
            className="flex items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/18 px-2.5 py-1 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/30"
          >
            <Save className="h-3 w-3" /> Save
          </button>
          <button
            type="button"
            onClick={() => onChangeEq({ ...eq, eqEnabled: !eqEnabled })}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
              eqEnabled ? 'bg-cyan-400 text-slate-950' : 'bg-white/8 text-slate-400'
            }`}
          >
            Equ
          </button>
          <button
            type="button"
            onClick={() => onChangeEq({ ...eq, toneEnabled: !toneEnabled })}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
              toneEnabled ? 'bg-yellow-400 text-slate-950' : 'bg-white/8 text-slate-400'
            }`}
          >
            Tone
          </button>
          <button
            type="button"
            onClick={() => onChangeEq({ ...eq, limitEnabled: !limitEnabled })}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
              limitEnabled ? 'bg-emerald-400 text-slate-950' : 'bg-white/8 text-slate-400'
            }`}
          >
            Limit
          </button>
        </div>
      </div>

      {/* Inline Save Custom Preset Input */}
      {showSaveBar && (
        <div className="flex items-center gap-2 rounded-xl border border-sky-400/30 bg-sky-950/35 p-2">
          <input
            type="text"
            value={savePresetName}
            onChange={(e) => setSavePresetName(e.target.value)}
            placeholder="Nombre del preset personalizado..."
            className="min-w-0 flex-1 rounded-lg bg-black/45 px-3 py-1.5 text-xs text-white outline-none placeholder:text-slate-400"
          />
          <button
            type="button"
            onClick={handleSaveCustomPreset}
            className="flex items-center gap-1 rounded-lg bg-sky-400 px-3 py-1.5 text-xs font-bold text-slate-950"
          >
            <BookmarkPlus className="h-3.5 w-3.5" /> Guardar
          </button>
        </div>
      )}

      {/* 25 Presets Strip + Custom Presets */}
      <div className="prismatune-scroll flex gap-1.5 overflow-x-auto pb-1">
        {ALL_PRESET_KEYS.map((key) => {
          const active = eq.preset === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => applyPreset(key)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                active
                  ? 'bg-gradient-to-r from-rose-500 to-amber-500 text-white shadow-[0_4px_14px_rgba(244,63,94,0.45)]'
                  : 'border border-white/12 bg-white/5 text-slate-300 hover:bg-white/12 hover:text-white'
              }`}
            >
              {PRO_EQ_PRESETS[key].label}
            </button>
          );
        })}
        {(eq.customPresets || []).map((cp) => (
          <div
            key={cp.id}
            className="flex shrink-0 items-center gap-1 rounded-full border border-cyan-400/40 bg-cyan-500/15 pl-3 pr-1.5 py-1"
          >
            <button
              type="button"
              onClick={() =>
                onChangeEq({
                  ...eq,
                  preset: 'custom',
                  bands: [...cp.bands5] as [number, number, number, number, number],
                  graphicBands31: [...cp.bands31],
                  preampDb: cp.preampDb,
                  bassBoostDb: cp.bassBoostDb,
                  reverbMix: cp.reverbMix,
                  virtualizer: cp.virtualizer,
                })
              }
              className="text-[11px] font-semibold text-cyan-200"
            >
              {cp.name}
            </button>
            <button
              type="button"
              aria-label={`Eliminar ${cp.name}`}
              onClick={() =>
                onChangeEq({
                  ...eq,
                  customPresets: (eq.customPresets || []).filter((x) => x.id !== cp.id),
                })
              }
              className="rounded-full p-0.5 text-cyan-200/70 hover:bg-white/10 hover:text-rose-300"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        ))}
      </div>

      {/* ================== VIEW 1: VERTICAL LUMINOUS FADERS (10/20/31 BANDS) ================== */}
      {viewMode === 'vertical' && (
        <div className={`flex flex-col gap-3 rounded-3xl p-4 ${surface}`}>
          <div className="prismatune-scroll flex items-end gap-1.5 overflow-x-auto pb-2">
            {/* Preamp Fader */}
            <div className="mr-1.5 flex shrink-0 flex-col items-center gap-1.5 border-r border-white/12 pr-3">
              <span className="font-mono-tabular text-[10px] font-bold text-amber-300">
                {eq.preampDb > 0 ? `+${eq.preampDb}` : eq.preampDb}
              </span>
              <div
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  const rect = e.currentTarget.getBoundingClientRect();
                  const db = yToDb(e.clientY - rect.top, rect.height, 12);
                  onChangeEq({ ...eq, preampDb: db });
                }}
                onPointerMove={(e) => {
                  if (!e.currentTarget.hasPointerCapture(e.pointerId) && (e.pointerType !== 'touch' && e.buttons === 0)) return;
                  if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                  const rect = e.currentTarget.getBoundingClientRect();
                  const db = yToDb(e.clientY - rect.top, rect.height, 12);
                  onChangeEq({ ...eq, preampDb: db });
                }}
                onPointerUp={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                }}
                onPointerCancel={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                  }
                }}
                className="relative flex h-44 w-7 cursor-ns-resize touch-none items-end justify-center rounded-xl border border-amber-400/35 bg-black/55 p-1"
              >
                <div className="pointer-events-none absolute inset-x-1 top-1/2 h-px bg-white/30" />
                <div
                  className="pointer-events-none w-full rounded-lg bg-gradient-to-t from-amber-600 via-yellow-400 to-white"
                  style={{ height: `${((eq.preampDb + 12) / 24) * 100}%` }}
                />
              </div>
              <span className="text-[10px] font-bold text-amber-300">PRE</span>
            </div>

            {/* Graphic ISO Vertical Faders (Blue / Yellow / Green) */}
            {visibleIndices.map((isoIdx, i) => {
              const db = bands31[isoIdx] ?? 0;
              const pct = ((db + 15) / 30) * 100;
              const fLabel = formatFreqLabel(ISO_31_FREQUENCIES[isoIdx]);
              const isSub = isoIdx < 8;
              const isHigh = isoIdx >= 22;
              const grad = isSub
                ? 'from-sky-600 via-cyan-400 to-sky-200'
                : isHigh
                ? 'from-emerald-600 via-emerald-400 to-lime-200'
                : 'from-amber-600 via-yellow-400 to-amber-100';

              return (
                <div
                  key={`${isoIdx}-${i}`}
                  className={`flex shrink-0 flex-col items-center gap-1.5 ${
                    bandCount >= 20 ? 'w-7' : 'flex-1 min-w-[34px]'
                  }`}
                >
                  <span className="font-mono-tabular text-[9px] text-white/80">
                    {db > 0 ? `+${db}` : db}
                  </span>
                  <div
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      const rect = e.currentTarget.getBoundingClientRect();
                      handle31BandChange(isoIdx, yToDb(e.clientY - rect.top, rect.height, 15));
                    }}
                    onPointerMove={(e) => {
                      if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      handle31BandChange(isoIdx, yToDb(e.clientY - rect.top, rect.height, 15));
                    }}
                    onPointerUp={(e) => {
                      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                        e.currentTarget.releasePointerCapture(e.pointerId);
                      }
                    }}
                    onPointerCancel={(e) => {
                      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                        e.currentTarget.releasePointerCapture(e.pointerId);
                      }
                    }}
                    className="relative flex h-44 w-full cursor-ns-resize touch-none items-end justify-center rounded-xl border border-white/12 bg-black/60 p-0.5 shadow-inner"
                  >
                    <div className="pointer-events-none absolute inset-x-0.5 top-1/2 h-px bg-white/30" />
                    <div
                      className={`pointer-events-none w-full rounded-lg bg-gradient-to-t transition-[height] duration-75 ${grad}`}
                      style={{ height: `${Math.max(4, pct)}%`, opacity: eqEnabled ? 1 : 0.3 }}
                    />
                    <div
                      className="pointer-events-none absolute inset-x-0 h-2 -translate-y-1/2 rounded-sm border border-white/80 bg-white shadow-[0_0_8px_rgba(255,255,255,0.75)]"
                      style={{ bottom: `calc(${pct}% - 4px)` }}
                    />
                  </div>
                  <span className="font-mono-tabular text-[9px] font-semibold text-slate-300">
                    {fLabel}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Live Response Curve Canvas Below Sliders */}
          <canvas
            ref={liveCanvasRef}
            className="h-24 w-full rounded-2xl border border-white/10 bg-[#05080e]/90"
          />
        </div>
      )}

      {/* ================== VIEW 2: CLEAN MOBILE SPLINE CURVE ================== */}
      {viewMode === 'mobile' && (
        <div className={`flex flex-col gap-3 rounded-3xl p-4 ${surface}`}>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-bold text-white">Curva Limpia Interactiva</div>
              <div className="text-[11px] text-slate-400">
                Arrastra cada punto luminoso hacia arriba o abajo
              </div>
            </div>
            <span className="rounded-full bg-white/10 px-2.5 py-1 font-mono-tabular text-[11px] text-cyan-300">
              {bandCount} nodos
            </span>
          </div>

          <div
            className="relative h-64 w-full touch-none overflow-hidden rounded-2xl border border-white/12 bg-gradient-to-b from-[#0b1220] to-[#05070c]"
            onPointerMove={(e) => {
              if (draggingMobileIdx === null || (e.pointerType !== 'touch' && e.buttons === 0)) return;
              const rect = e.currentTarget.getBoundingClientRect();
              handle31BandChange(draggingMobileIdx, yToDb(e.clientY - rect.top, rect.height, 15));
            }}
            onPointerUp={() => setDraggingMobileIdx(null)}
            onPointerCancel={() => setDraggingMobileIdx(null)}
            onPointerLeave={() => setDraggingMobileIdx(null)}
          >
            <svg viewBox="0 0 1000 300" preserveAspectRatio="none" className="h-full w-full">
              <defs>
                <linearGradient id="mobileEqFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={christmasMode ? '#fbbf24' : '#38bdf8'} stopOpacity="0.45" />
                  <stop offset="100%" stopColor={christmasMode ? '#e11d48' : '#0ea5e9'} stopOpacity="0.02" />
                </linearGradient>
              </defs>
              {[75, 150, 225].map((y) => (
                <line key={y} x1="0" y1={y} x2="1000" y2={y} stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
              ))}
              {(() => {
                const pts = visibleIndices.map((isoIdx, i) => ({
                  x: (i / Math.max(1, visibleIndices.length - 1)) * 1000,
                  y: dbToY(eqEnabled ? bands31[isoIdx] ?? 0 : 0, 300, 15),
                }));
                let d = `M ${pts[0].x} ${pts[0].y}`;
                for (let i = 1; i < pts.length; i++) {
                  const cx = (pts[i - 1].x + pts[i].x) / 2;
                  d += ` C ${cx} ${pts[i - 1].y}, ${cx} ${pts[i].y}, ${pts[i].x} ${pts[i].y}`;
                }
                const fillD = `${d} L 1000 300 L 0 300 Z`;
                return (
                  <>
                    <path d={fillD} fill="url(#mobileEqFill)" />
                    <path
                      d={d}
                      fill="none"
                      stroke={christmasMode ? '#fde047' : '#38bdf8'}
                      strokeWidth="4"
                    />
                  </>
                );
              })()}
            </svg>

            {/* Draggable glowing dots */}
            {visibleIndices.map((isoIdx, i) => {
              const xPct = (i / Math.max(1, visibleIndices.length - 1)) * 100;
              const db = bands31[isoIdx] ?? 0;
              const yPct = dbToY(eqEnabled ? db : 0, 300, 15) / 3;
              return (
                <button
                  key={isoIdx}
                  type="button"
                  aria-label={`Banda ${formatFreqLabel(ISO_31_FREQUENCIES[isoIdx])}Hz`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setDraggingMobileIdx(isoIdx);
                  }}
                  style={{ left: `${xPct}%`, top: `${yPct}%` }}
                  className="absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 cursor-ns-resize items-center justify-center rounded-full border-2 border-white bg-cyan-400/90 shadow-[0_0_16px_rgba(56,189,248,0.85)]"
                >
                  <span className="h-2 w-2 rounded-full bg-white" />
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ================== VIEW 3: FABFILTER-STYLE PARAMETRIC EQ ================== */}
      {viewMode === 'parametric' && (
        <div className={`flex flex-col gap-3 rounded-3xl p-4 ${surface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-cyan-200">
              Paramétrico 6 Bandas · Espectro Real FFT
            </span>
            <span className="text-[11px] text-slate-400">
              Arrastra los nodos de color sobre el gráfico
            </span>
          </div>

          <div
            className="relative h-64 w-full touch-none overflow-hidden rounded-2xl border border-white/15 bg-[#04070d]"
            onPointerMove={(e) => {
              if (draggingParamIdx === null || (e.pointerType !== 'touch' && e.buttons === 0)) return;
              handleParamPointer(e, draggingParamIdx);
            }}
            onPointerUp={() => setDraggingParamIdx(null)}
            onPointerCancel={() => setDraggingParamIdx(null)}
            onPointerLeave={() => setDraggingParamIdx(null)}
          >
            <canvas ref={paramCanvasRef} className="h-full w-full" />
            {/* Frequency grid labels */}
            {[50, 100, 250, 500, 1000, 2500, 5000, 10000].map((f) => (
              <div
                key={f}
                style={{ left: `${(logFreqToX(f, 100))}%` }}
                className="pointer-events-none absolute inset-y-0 border-l border-white/8"
              >
                <span className="absolute bottom-1 left-1 font-mono-tabular text-[9px] text-slate-500">
                  {formatFreqLabel(f)}
                </span>
              </div>
            ))}

            {/* Draggable colored nodes */}
            {parametricBands.map((band, idx) => (
              <button
                key={band.id}
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setSelectedParamIdx(idx);
                  setDraggingParamIdx(idx);
                }}
                style={{
                  left: `${logFreqToX(band.frequency, 100)}%`,
                  top: `${dbToY(band.gain, 256, 15) / 2.56}%`,
                  backgroundColor: band.enabled ? band.color : '#475569',
                  boxShadow: selectedParamIdx === idx ? `0 0 0 3px #fff, 0 0 18px ${band.color}` : `0 0 10px ${band.color}`,
                }}
                className="absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 cursor-move items-center justify-center rounded-full text-[10px] font-bold text-white"
              >
                {idx + 1}
              </button>
            ))}
          </div>

          {/* Selected Parametric Band Inspector */}
          {selectedParam && (
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-white/12 bg-black/40 p-3 sm:grid-cols-5">
              <div className="flex flex-col gap-1">
                <span className="text-[10px] font-semibold uppercase text-slate-400">
                  Banda {selectedParamIdx + 1} · {selectedParam.label}
                </span>
                <select
                  value={selectedParam.type}
                  onChange={(e) => {
                    const nextType = e.target.value as ParametricFilterType;
                    onChangeEq({
                      ...eq,
                      parametricBands: parametricBands.map((b, i) =>
                        i === selectedParamIdx ? { ...b, type: nextType, enabled: true } : b
                      ),
                    });
                  }}
                  className="rounded-lg border border-white/15 bg-black/60 px-2 py-1 text-xs text-white"
                >
                  <option value="lowcut">Low Cut</option>
                  <option value="lowshelf">Low Shelf</option>
                  <option value="bell">Bell</option>
                  <option value="highshelf">High Shelf</option>
                  <option value="highcut">High Cut</option>
                  <option value="bandpass">Bandpass</option>
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[10px] text-slate-400">
                  Freq: <strong className="text-white">{formatFreqLabel(selectedParam.frequency)}Hz</strong>
                </span>
                <input
                  type="range"
                  min={20}
                  max={20000}
                  value={selectedParam.frequency}
                  onChange={(e) =>
                    onChangeEq({
                      ...eq,
                      parametricBands: parametricBands.map((b, i) =>
                        i === selectedParamIdx ? { ...b, frequency: Number(e.target.value), enabled: true } : b
                      ),
                    })
                  }
                  className="w-full accent-cyan-400"
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[10px] text-slate-400">
                  Ganancia: <strong className="text-white">{selectedParam.gain > 0 ? `+${selectedParam.gain}` : selectedParam.gain} dB</strong>
                </span>
                <input
                  type="range"
                  min={-15}
                  max={15}
                  step={0.5}
                  value={selectedParam.gain}
                  onChange={(e) =>
                    onChangeEq({
                      ...eq,
                      parametricBands: parametricBands.map((b, i) =>
                        i === selectedParamIdx ? { ...b, gain: Number(e.target.value), enabled: true } : b
                      ),
                    })
                  }
                  className="w-full accent-amber-400"
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[10px] text-slate-400">
                  Q (Ancho): <strong className="text-white">{selectedParam.q.toFixed(1)}</strong>
                </span>
                <input
                  type="range"
                  min={0.3}
                  max={8}
                  step={0.1}
                  value={selectedParam.q}
                  onChange={(e) =>
                    onChangeEq({
                      ...eq,
                      parametricBands: parametricBands.map((b, i) =>
                        i === selectedParamIdx ? { ...b, q: Number(e.target.value) } : b
                      ),
                    })
                  }
                  className="w-full accent-emerald-400"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() =>
                    onChangeEq({
                      ...eq,
                      parametricBands: parametricBands.map((b, i) =>
                        i === selectedParamIdx ? { ...b, enabled: !b.enabled } : b
                      ),
                    })
                  }
                  className={`w-full rounded-lg py-1.5 text-xs font-bold ${
                    selectedParam.enabled
                      ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                      : 'bg-white/8 text-slate-400'
                  }`}
                >
                  {selectedParam.enabled ? 'Activa' : 'Inactiva'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================== VIEW 4: HARDWARE / STUDIO RACK ================== */}
      {viewMode === 'hardware' && (
        <div className={`flex flex-col gap-4 rounded-3xl p-4 ${surface}`}>
          {/* Top Analog Knobs Row: LLF, LF, MF, HF, Gain, Threshold, Ratio, Q, Attack, Release */}
          <div className="grid grid-cols-5 gap-3 rounded-2xl border border-white/12 bg-gradient-to-b from-[#171b24] to-[#0a0d13] p-4 sm:grid-cols-10">
            <RotaryKnob label="LLF" value={eq.bands[0]} min={-12} max={12} unit="dB" accent="#38bdf8" onChange={(v) => onChangeEq({ ...eq, preset: 'custom', bands: [v, eq.bands[1], eq.bands[2], eq.bands[3], eq.bands[4]] })} />
            <RotaryKnob label="LF" value={eq.bands[1]} min={-12} max={12} unit="dB" accent="#22d3ee" onChange={(v) => onChangeEq({ ...eq, preset: 'custom', bands: [eq.bands[0], v, eq.bands[2], eq.bands[3], eq.bands[4]] })} />
            <RotaryKnob label="MF" value={eq.bands[2]} min={-12} max={12} unit="dB" accent="#facc15" onChange={(v) => onChangeEq({ ...eq, preset: 'custom', bands: [eq.bands[0], eq.bands[1], v, eq.bands[3], eq.bands[4]] })} />
            <RotaryKnob label="HF" value={eq.bands[4]} min={-12} max={12} unit="dB" accent="#4ade80" onChange={(v) => onChangeEq({ ...eq, preset: 'custom', bands: [eq.bands[0], eq.bands[1], eq.bands[2], eq.bands[3], v] })} />
            <RotaryKnob label="Gain" value={eq.preampDb} min={-12} max={6} unit="dB" accent="#fb923c" onChange={(v) => onChangeEq({ ...eq, preampDb: v })} />
            <RotaryKnob label="Thresh" value={dsp.compressorThreshold} min={-60} max={0} unit="dB" accent="#f43f5e" onChange={(v) => updateDsp({ compressorEnabled: true, compressorThreshold: v })} />
            <RotaryKnob label="Ratio" value={dsp.compressorRatio} min={1} max={20} unit=":1" accent="#ec4899" onChange={(v) => updateDsp({ compressorEnabled: true, compressorRatio: v })} />
            <RotaryKnob label="Q" value={selectedParam?.q ?? 1} min={0.3} max={8} accent="#a855f7" onChange={(v) => onChangeEq({ ...eq, parametricBands: parametricBands.map((b, i) => i === selectedParamIdx ? { ...b, q: v } : b) })} />
            <RotaryKnob label="Attack" value={Math.round(dsp.compressorAttack * 1000)} min={1} max={150} unit="ms" accent="#38bdf8" onChange={(v) => updateDsp({ compressorEnabled: true, compressorAttack: v / 1000 })} />
            <RotaryKnob label="Release" value={Math.round(dsp.compressorRelease * 1000)} min={20} max={800} unit="ms" accent="#22c55e" onChange={(v) => updateDsp({ compressorEnabled: true, compressorRelease: v / 1000 })} />
          </div>

          {/* Live Blue/Green Spectrum + RMS/True Peak/VU/LUFS/Clipping Meters */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <canvas
              ref={hwSpectrumRef}
              className="h-28 w-full rounded-2xl border border-white/12 bg-[#04070d] sm:col-span-2"
            />
            <div className="flex flex-col justify-between gap-2 rounded-2xl border border-white/12 bg-black/45 p-3">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-cyan-300">Medidores en Vivo</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    meters.clipping
                      ? 'bg-rose-500 text-white'
                      : 'bg-emerald-500/20 text-emerald-300'
                  }`}
                >
                  {meters.clipping ? 'CLIP' : 'OK'}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-sky-400 via-emerald-400 to-rose-500 transition-[width] duration-75"
                  style={{ width: `${meters.vuPercent}%` }}
                />
              </div>
              <div className="grid grid-cols-3 gap-1 text-center font-mono-tabular text-[10px]">
                <div>
                  <div className="text-slate-400">RMS</div>
                  <div className="font-bold text-white">{meters.rmsDb} dB</div>
                </div>
                <div>
                  <div className="text-slate-400">Peak</div>
                  <div className="font-bold text-amber-300">{meters.peakDb} dB</div>
                </div>
                <div>
                  <div className="text-slate-400">LUFS</div>
                  <div className="font-bold text-cyan-300">{meters.lufsApprox}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================== REAL DSP EFFECTS RACK (ALWAYS ACCESSIBLE) ================== */}
      <div className={`flex flex-col gap-3 rounded-3xl p-4 ${surface}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-fuchsia-300" />
            <span className="text-xs font-bold uppercase tracking-wider text-white">
              Rack DSP Real (Web Audio API)
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => updateDsp({ compressorEnabled: !dsp.compressorEnabled })}
              className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                dsp.compressorEnabled ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-300'
              }`}
            >
              Compresor {dsp.compressorEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => updateDsp({ noiseReduction: !dsp.noiseReduction })}
              className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                dsp.noiseReduction ? 'bg-cyan-400 text-slate-950' : 'bg-white/10 text-slate-300'
              }`}
            >
              Reducción Ruido
            </button>
            <button
              type="button"
              onClick={() => onChangeEq({ ...eq, mono: !eq.mono })}
              className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                eq.mono ? 'bg-rose-400 text-slate-950' : 'bg-white/10 text-slate-300'
              }`}
            >
              {eq.mono ? 'MONO' : 'ESTÉREO'}
            </button>
          </div>
        </div>

        {/* Reverb Room Selector */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-semibold text-slate-300">Sala Reverb:</span>
          {REVERB_ROOMS.map((room) => (
            <button
              key={room.id}
              type="button"
              onClick={() => updateDsp({ reverbRoom: room.id })}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                dsp.reverbRoom === room.id
                  ? 'bg-fuchsia-500 text-white'
                  : 'bg-white/8 text-slate-300 hover:bg-white/15'
              }`}
            >
              {room.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'Bass Boost', val: Math.round((eq.bassBoostDb ?? 0) * 10) / 10, min: 0, max: 12, unit: 'dB', onChange: (v: number) => onChangeEq({ ...eq, bassBoostDb: v }) },
            { label: 'Reverb', val: Math.round((eq.reverbMix ?? 0) * 100), min: 0, max: 100, unit: '%', onChange: (v: number) => onChangeEq({ ...eq, reverbMix: v / 100 }) },
            { label: 'Virtualizador', val: Math.round((eq.virtualizer ?? 0) * 100), min: 0, max: 100, unit: '%', onChange: (v: number) => onChangeEq({ ...eq, virtualizer: v / 100 }) },
            { label: 'Echo / Delay', val: Math.round(dsp.echoMix * 100), min: 0, max: 100, unit: '%', onChange: (v: number) => updateDsp({ echoMix: v / 100 }) },
            { label: 'Chorus', val: Math.round(dsp.chorusMix * 100), min: 0, max: 100, unit: '%', onChange: (v: number) => updateDsp({ chorusMix: v / 100 }) },
            { label: 'Flanger', val: Math.round(dsp.flangerMix * 100), min: 0, max: 100, unit: '%', onChange: (v: number) => updateDsp({ flangerMix: v / 100 }) },
            { label: 'Phaser', val: Math.round(dsp.phaserMix * 100), min: 0, max: 100, unit: '%', onChange: (v: number) => updateDsp({ phaserMix: v / 100 }) },
            { label: 'Distorsión', val: Math.round(dsp.distortionAmount * 100), min: 0, max: 100, unit: '%', onChange: (v: number) => updateDsp({ distortionAmount: v / 100 }) },
            { label: 'Loudness', val: Math.round(dsp.loudness * 100), min: 0, max: 100, unit: '%', onChange: (v: number) => updateDsp({ loudness: v / 100 }) },
            { label: 'Harmonic Air', val: Math.round(dsp.harmonicMix * 100), min: 0, max: 100, unit: '%', onChange: (v: number) => updateDsp({ harmonicMix: v / 100 }) },
            { label: 'Balance L/R', val: Math.round((eq.balance ?? 0) * 100), min: -100, max: 100, unit: '', onChange: (v: number) => onChangeEq({ ...eq, balance: v / 100 }) },
            { label: 'Velocidad', val: Math.round((eq.playbackRate ?? 1) * 100), min: 50, max: 200, unit: '%', onChange: (v: number) => { audioEngine.setPlaybackRate(v / 100); onChangeEq({ ...eq, playbackRate: v / 100 }); } },
          ].map((ctrl) => (
            <div key={ctrl.label} className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-slate-300">{ctrl.label}</span>
                <span className="font-mono-tabular font-semibold text-white">
                  {ctrl.label === 'Balance L/R'
                    ? ctrl.val === 0
                      ? 'C'
                      : ctrl.val < 0
                      ? `L${Math.abs(ctrl.val)}`
                      : `R${ctrl.val}`
                    : `${ctrl.val}${ctrl.unit}`}
                </span>
              </div>
              <input
                type="range"
                min={ctrl.min}
                max={ctrl.max}
                value={ctrl.val}
                onChange={(e) => ctrl.onChange(Number(e.target.value))}
                className="w-full accent-sky-400"
              />
            </div>
          ))}
        </div>

        {/* Spatial 3D Toggle + Depth */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
          <div className="flex items-center gap-2 text-xs">
            <AudioLines className="h-4 w-4 text-sky-300" />
            <span className="font-semibold">Audio Espacial 3D</span>
          </div>
          <div className="flex items-center gap-3">
            {eq.spatial3D && (
              <input
                type="range"
                min={10}
                max={100}
                value={Math.round(eq.spatialDepth * 100)}
                onChange={(e) => onChangeEq({ ...eq, spatialDepth: Number(e.target.value) / 100 })}
                className="w-28 accent-sky-400"
              />
            )}
            <button
              type="button"
              role="switch"
              aria-checked={eq.spatial3D}
              onClick={() => onChangeEq({ ...eq, spatial3D: !eq.spatial3D })}
              className={`relative h-6 w-11 rounded-full transition-colors ${
                eq.spatial3D ? 'bg-sky-500' : 'bg-slate-700'
              }`}
            >
              <span
                className={`block h-4 w-4 rounded-full bg-white transition-transform ${
                  eq.spatial3D ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
