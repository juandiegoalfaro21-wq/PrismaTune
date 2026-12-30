import React, { useEffect, useRef, useState } from 'react';
import { AudioLines, RotateCcw, Sliders, Sparkles, Volume2 } from 'lucide-react';
import { audioEngine } from '../services/audioEngine';
import { EQ_PRESET_BANDS } from '../services/storage';
import { EQConfig, EQPreset } from '../types/prismatune';
import { SnowCap } from './ChristmasDecorations';
import christmasEqBackdrop from '../assets/images/christmas_eq_backdrop_1797435645177.jpg';

interface Equalizer3DProps {
  liquidGlass: boolean;
  christmasMode?: boolean;
  eq: EQConfig;
  isPlaying: boolean;
  compact?: boolean;
  onChangeEq: (next: EQConfig) => void;
}

const BAND_META = [
  { label: '60Hz', short: 'Sub' },
  { label: '230Hz', short: 'Graves' },
  { label: '910Hz', short: 'Medios' },
  { label: '3.6kHz', short: 'Pres.' },
  { label: '14kHz', short: 'Agudos' },
];

const PRESET_ORDER: Exclude<EQPreset, 'custom'>[] = [
  'normal',
  'bass',
  'rock',
  'pop',
  'jazz',
  'vocal',
  'classical',
  'electronic',
  'studio',
  'christmas',
];

export const Equalizer3D: React.FC<Equalizer3DProps> = ({
  liquidGlass,
  christmasMode = false,
  eq,
  isPlaying,
  compact = false,
  onChangeEq,
}) => {
  const [spectrum, setSpectrum] = useState<number[]>([28, 42, 36, 48, 32]);
  const rafRef = useRef<number>(0);
  const activePointerRef = useRef<{ idx: number; id: number } | null>(null);

  useEffect(() => {
    const freqBuffer = new Uint8Array(new ArrayBuffer(32));
    let phase = 0;
    let frame = 0;
    let settledPaused = false;

    const tick = () => {
      rafRef.current = requestAnimationFrame(tick);
      if (document.hidden) return;
      frame++;
      if (!isPlaying && settledPaused && frame % 12 !== 0) return;
      if (frame % 3 !== 0) return;

      const hasLive = audioEngine.getFrequencyData(freqBuffer);
      if (hasLive) {
        settledPaused = false;
        const bins = [
          Math.round((freqBuffer[1] / 255) * 100),
          Math.round((freqBuffer[3] / 255) * 100),
          Math.round((freqBuffer[6] / 255) * 100),
          Math.round((freqBuffer[11] / 255) * 100),
          Math.round((freqBuffer[17] / 255) * 100),
        ];
        setSpectrum(bins.map((v, i) => Math.max(12, Math.min(100, v + (eq.bands[i] + 12) * 1.1))));
      } else {
        phase += isPlaying ? 0.24 : 0.06;
        settledPaused = !isPlaying;
        setSpectrum(
          eq.bands.map((db, idx) => {
            const base = ((db + 12) / 24) * 65 + 16;
            const wave = Math.sin(phase + idx * 0.9) * (isPlaying ? 16 : 5);
            return Math.max(10, Math.min(98, Math.round(base + wave)));
          })
        );
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafRef.current);
  }, [isPlaying, eq.bands]);

  const handleSelectPreset = (preset: Exclude<EQPreset, 'custom'>) => {
    const def = EQ_PRESET_BANDS[preset];
    onChangeEq({
      ...eq,
      preset,
      bands: [...def.bands] as [number, number, number, number, number],
      preampDb: def.preampDb,
    });
  };

  const handleBandChange = (index: number, dbValue: number) => {
    const nextBands = [...eq.bands] as [number, number, number, number, number];
    nextBands[index] = dbValue;
    onChangeEq({
      ...eq,
      preset: 'custom',
      bands: nextBands,
    });
  };

  // Macro tone sliders (Graves, Medios, Agudos)
  const bassAvg = Math.round(((eq.bands[0] + eq.bands[1]) / 2) * 10) / 10;
  const midVal = Math.round(eq.bands[2] * 10) / 10;
  const trebleAvg = Math.round(((eq.bands[3] + eq.bands[4]) / 2) * 10) / 10;

  const setMacroBass = (val: number) => {
    const nextBands = [...eq.bands] as [number, number, number, number, number];
    nextBands[0] = val;
    nextBands[1] = Math.round(val * 0.75 * 10) / 10;
    onChangeEq({ ...eq, preset: 'custom', bands: nextBands });
  };

  const setMacroMid = (val: number) => {
    handleBandChange(2, val);
  };

  const setMacroTreble = (val: number) => {
    const nextBands = [...eq.bands] as [number, number, number, number, number];
    nextBands[3] = Math.round(val * 0.8 * 10) / 10;
    nextBands[4] = val;
    onChangeEq({ ...eq, preset: 'custom', bands: nextBands });
  };

  const handleVerticalDrag = (
    index: number,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = 1 - Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const db = Math.round((ratio * 24 - 12) * 2) / 2;
    handleBandChange(index, db);
  };

  const surface = liquidGlass ? 'glass-surface-subtle' : 'flat-surface-subtle';

  return (
    <div className="flex flex-col gap-3">
      {/* Header + Spatial 3D Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/20 text-rose-300">
            <Sliders className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-display text-sm font-semibold text-white">
              {christmasMode ? 'Ecualizador 3D · Edición Navideña' : 'Ecualizador 3D Liquid Glass'}
            </h3>
            <p className="text-[11px] text-slate-400">
              Preset:{' '}
              <span className="font-semibold text-rose-300">
                {eq.preset === 'custom'
                  ? 'Personalizado'
                  : EQ_PRESET_BANDS[eq.preset]?.label || 'Normal'}
              </span>{' '}
              · Preamp {eq.preampDb >= 0 ? `+${eq.preampDb}` : eq.preampDb} dB
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => handleSelectPreset('normal')}
          aria-label="Restablecer ecualizador"
          className={`flex min-h-[34px] items-center gap-1 rounded-xl px-2.5 text-[11px] font-medium text-slate-200 ${surface} hover:bg-white/10`}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Normal</span>
        </button>
      </div>

      {/* Presets Selector Strip */}
      <div className="flex flex-wrap gap-1.5">
        {PRESET_ORDER.map((key) => {
          const active = eq.preset === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleSelectPreset(key)}
              className={`min-h-[34px] rounded-xl px-3 py-1 text-xs font-semibold transition ${
                active
                  ? 'bg-gradient-to-b from-rose-500 to-rose-700 text-white shadow-[0_6px_16px_-4px_rgba(225,29,72,0.7)]'
                  : `${surface} text-slate-300 hover:text-white`
              }`}
            >
              {EQ_PRESET_BANDS[key].label}
            </button>
          );
        })}
        {eq.preset === 'custom' && (
          <span className="flex min-h-[34px] items-center rounded-xl border border-sky-400/40 bg-sky-500/20 px-3 text-xs font-semibold text-sky-200">
            Manual
          </span>
        )}
      </div>

      {/* 3D Perspective Equalizer Deck */}
      <div className="eq3d-stage">
        <div
          className={`relative overflow-hidden rounded-3xl p-4 transition-all ${
            liquidGlass ? 'eq3d-deck-glass' : 'eq3d-deck-flat'
          } ${christmasMode ? 'christmas-eq3d-deck' : ''}`}
        >
          {christmasMode && (
            <>
              <img
                src={christmasEqBackdrop}
                alt=""
                referrerPolicy="no-referrer"
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-60 brightness-90 contrast-[1.06]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060911]/90 via-[#080e1a]/60 to-[#060a13]/72"
              />
              <SnowCap />
            </>
          )}
          {liquidGlass && (
            <div
              aria-hidden="true"
              className="glass-specular-sheen pointer-events-none absolute inset-0 opacity-45"
            />
          )}
          {/* Ambient 3D Spatial Rings Background */}
          {eq.spatial3D && (
            <div
              className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-40"
              aria-hidden="true"
            >
              <div className="h-44 w-72 rounded-full border border-sky-400/40 shadow-[0_0_24px_rgba(56,189,248,0.18)]" />
              <div className="absolute h-32 w-52 rounded-full border border-rose-400/40 shadow-[0_0_20px_rgba(244,63,94,0.18)]" />
            </div>
          )}

          {/* 5 Volumetric 3D Frequency Columns */}
          <div className="relative z-10 grid grid-cols-5 gap-2.5 sm:gap-4">
            {BAND_META.map((band, idx) => {
              const db = eq.bands[idx];
              const thumbPercent = ((db + 12) / 24) * 100;
              const liveHeight = spectrum[idx] ?? 30;

              return (
                <div key={band.label} className="flex flex-col items-center gap-2">
                  {/* Live dB badge */}
                  <span className="font-mono-tabular text-[11px] font-semibold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]">
                    {db > 0 ? `+${db.toFixed(1)}` : db.toFixed(1)}
                  </span>

                  {/* 3D Vertical Glass Rail + Live Animated Prism Column */}
                  <div
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId);
                      activePointerRef.current = { idx, id: e.pointerId };
                      handleVerticalDrag(idx, e);
                    }}
                    onPointerMove={(e) => {
                      const active = activePointerRef.current;
                      if (active && active.idx === idx && active.id === e.pointerId) {
                        handleVerticalDrag(idx, e);
                      }
                    }}
                    onPointerUp={() => {
                      activePointerRef.current = null;
                    }}
                    onPointerCancel={() => {
                      activePointerRef.current = null;
                    }}
                    role="slider"
                    tabIndex={0}
                    aria-label={`Banda ${band.label} ${band.short}`}
                    aria-valuemin={-12}
                    aria-valuemax={12}
                    aria-valuenow={db}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowUp') {
                        e.preventDefault();
                        handleBandChange(idx, Math.min(12, db + 1));
                      } else if (e.key === 'ArrowDown') {
                        e.preventDefault();
                        handleBandChange(idx, Math.max(-12, db - 1));
                      }
                    }}
                    className={`eq3d-rail relative flex w-10 cursor-ns-resize touch-none items-end justify-center overflow-hidden rounded-2xl p-1 sm:w-12 ${
                      compact ? 'h-32' : 'h-40'
                    }`}
                  >
                    {/* Calibrated dB reference hairlines (+6, 0, -6 dB) */}
                    <div
                      className="pointer-events-none absolute inset-x-1.5 top-1/4 h-px bg-white/12"
                      aria-hidden="true"
                    />
                    <div
                      className="pointer-events-none absolute inset-x-1 top-1/2 h-px bg-white/30"
                      aria-hidden="true"
                    />
                    <div
                      className="pointer-events-none absolute inset-x-1.5 top-3/4 h-px bg-white/12"
                      aria-hidden="true"
                    />

                    {/* Animated 3D Spectrum Pillar with inner optical gloss tube */}
                    <div
                      className="pointer-events-none relative w-full overflow-hidden rounded-xl transition-[height] duration-75"
                      style={{
                        height: `${liveHeight}%`,
                        background: christmasMode
                          ? 'linear-gradient(180deg, rgba(254,240,138,0.98) 0%, rgba(245,158,11,0.88) 36%, rgba(225,29,72,0.84) 72%, rgba(186,230,253,0.65) 100%)'
                          : 'linear-gradient(180deg, rgba(254,205,211,0.95) 0%, rgba(244,63,94,0.86) 35%, rgba(225,29,72,0.74) 68%, rgba(56,189,248,0.5) 100%)',
                        boxShadow: christmasMode
                          ? '0 0 22px rgba(251,191,36,0.54), inset 0 1.5px 2px rgba(255,255,255,0.9)'
                          : '0 0 20px rgba(244,63,94,0.5), inset 0 1.5px 2px rgba(255,255,255,0.78)',
                      }}
                    >
                      <span
                        aria-hidden="true"
                        className="absolute inset-y-0 left-0.5 w-1 rounded-full bg-gradient-to-b from-white/45 via-white/15 to-transparent"
                      />
                    </div>

                    {/* 3D Machined Fader Cap with illuminated center slit */}
                    <div
                      className="eq3d-knob-thumb pointer-events-none absolute left-1 right-1 flex h-4 -translate-y-1/2 items-center justify-center rounded-lg transition-[bottom] duration-75"
                      style={{ bottom: `calc(${thumbPercent}% - 8px)` }}
                    >
                      <span className="h-[1.5px] w-4 rounded-full bg-white/95 shadow-[0_0_4px_#ffffff]" />
                    </div>
                  </div>

                  {/* Frequency Labels */}
                  <div className="text-center leading-tight">
                    <div className="font-mono-tabular text-[11px] font-semibold text-slate-100">
                      {band.label}
                    </div>
                    <div className="text-[10px] text-slate-400">{band.short}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Macro Tone Controls (Graves / Medios / Agudos) + Preamp + 3D Spatial Surround */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {/* Manual Bass / Mid / Treble */}
        <div className={`flex flex-col gap-2.5 rounded-2xl p-3.5 ${surface}`}>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-300">
            <AudioLines className="h-3.5 w-3.5" />
            <span>Graves, Medios y Agudos</span>
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Graves (Bass)</span>
              <span className="font-mono-tabular font-semibold text-white">
                {bassAvg > 0 ? `+${bassAvg}` : bassAvg} dB
              </span>
            </div>
            <input
              type="range"
              min={-12}
              max={12}
              step={0.5}
              value={bassAvg}
              onChange={(e) => setMacroBass(Number(e.target.value))}
              className="w-full accent-rose-500"
            />
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Medios (Mid)</span>
              <span className="font-mono-tabular font-semibold text-white">
                {midVal > 0 ? `+${midVal}` : midVal} dB
              </span>
            </div>
            <input
              type="range"
              min={-12}
              max={12}
              step={0.5}
              value={midVal}
              onChange={(e) => setMacroMid(Number(e.target.value))}
              className="w-full accent-rose-500"
            />
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex justify-between text-[11px] text-slate-300">
              <span>Agudos (Treble)</span>
              <span className="font-mono-tabular font-semibold text-white">
                {trebleAvg > 0 ? `+${trebleAvg}` : trebleAvg} dB
              </span>
            </div>
            <input
              type="range"
              min={-12}
              max={12}
              step={0.5}
              value={trebleAvg}
              onChange={(e) => setMacroTreble(Number(e.target.value))}
              className="w-full accent-rose-500"
            />
          </div>
        </div>

        {/* Preamp Gain + 3D Spatial Surround */}
        <div className={`flex flex-col justify-between gap-3 rounded-2xl p-3.5 ${surface}`}>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 font-semibold text-rose-300">
                <Volume2 className="h-3.5 w-3.5" />
                <span>Preamplificador</span>
              </span>
              <span className="font-mono-tabular font-semibold text-white">
                {eq.preampDb > 0 ? `+${eq.preampDb}` : eq.preampDb} dB
              </span>
            </div>
            <input
              type="range"
              min={-6}
              max={9}
              step={0.5}
              value={eq.preampDb}
              onChange={(e) =>
                onChangeEq({ ...eq, preampDb: Number(e.target.value) })
              }
              className="w-full accent-rose-500"
            />
          </div>

          <div className="border-t border-white/10 pt-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-sky-300" />
                <div>
                  <div className="text-xs font-semibold text-white">
                    Envolvente Espacial 3D
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Escena estéreo inmersiva
                  </div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={eq.spatial3D}
                aria-label="Activar efecto espacial 3D"
                onClick={() => onChangeEq({ ...eq, spatial3D: !eq.spatial3D })}
                className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${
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

            {eq.spatial3D && (
              <div className="mt-2 flex flex-col gap-1">
                <div className="flex justify-between text-[11px] text-slate-300">
                  <span>Amplitud 3D</span>
                  <span className="font-mono-tabular font-semibold text-sky-200">
                    {Math.round(eq.spatialDepth * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={Math.round(eq.spatialDepth * 100)}
                  onChange={(e) =>
                    onChangeEq({
                      ...eq,
                      spatialDepth: Number(e.target.value) / 100,
                    })
                  }
                  className="w-full accent-sky-400"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Pro Audio DSP Rack: Bass Boost, Reverb & Virtualizer */}
      <div className={`grid grid-cols-1 gap-3 rounded-2xl p-3.5 sm:grid-cols-3 ${surface}`}>
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-amber-300">Bass Boost (85Hz)</span>
            <span className="font-mono-tabular font-semibold text-white">
              +{(eq.bassBoostDb ?? 0).toFixed(1)} dB
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={10}
            step={0.5}
            value={eq.bassBoostDb ?? 0}
            onChange={(e) =>
              onChangeEq({ ...eq, bassBoostDb: Number(e.target.value) })
            }
            className="w-full accent-amber-400"
          />
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-fuchsia-300">Reverb Sala</span>
            <span className="font-mono-tabular font-semibold text-white">
              {Math.round((eq.reverbMix ?? 0) * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round((eq.reverbMix ?? 0) * 100)}
            onChange={(e) =>
              onChangeEq({ ...eq, reverbMix: Number(e.target.value) / 100 })
            }
            className="w-full accent-fuchsia-400"
          />
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-cyan-300">Virtualizador Estéreo</span>
            <span className="font-mono-tabular font-semibold text-white">
              {Math.round((eq.virtualizer ?? 0) * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round((eq.virtualizer ?? 0) * 100)}
            onChange={(e) =>
              onChangeEq({ ...eq, virtualizer: Number(e.target.value) / 100 })
            }
            className="w-full accent-cyan-400"
          />
        </div>
      </div>
    </div>
  );
};
