import {
  DspEffectsConfig,
  EQPreset,
  ParametricBand,
  SoundProfileMode,
} from '../types/prismatune';

export const ISO_31_FREQUENCIES: number[] = [
  20, 25, 31.5, 40, 50, 63, 80, 100, 125, 160,
  200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600,
  2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000,
  20000,
];

export const ISO_10_INDICES = [1, 4, 7, 10, 13, 17, 20, 23, 26, 29];
export const ISO_20_INDICES = [
  0, 2, 4, 5, 7, 8, 10, 11, 13, 15, 17, 18, 20, 21, 23, 24, 26, 27, 29, 30,
];

export function formatFreqLabel(hz: number): string {
  if (hz >= 1000) {
    const k = hz / 1000;
    return Number.isInteger(k) ? `${k}k` : `${k.toFixed(1)}k`;
  }
  return hz % 1 === 0 ? `${hz}` : hz.toFixed(1);
}

export const DEFAULT_DSP_EFFECTS: DspEffectsConfig = {
  echoMix: 0,
  echoDelayMs: 280,
  echoFeedback: 0.35,
  chorusMix: 0,
  flangerMix: 0,
  phaserMix: 0,
  distortionAmount: 0,
  loudness: 0,
  harmonicMix: 0,
  noiseGateDb: -75,
  compressorEnabled: false,
  compressorThreshold: -18,
  compressorRatio: 4,
  compressorAttack: 0.015,
  compressorRelease: 0.18,
  compressorKnee: 12,
  limiterThreshold: -1.5,
  reverbRoom: 'studio',
  vocalReduce: false,
  noiseReduction: false,
};

export const DEFAULT_PARAMETRIC_BANDS: ParametricBand[] = [
  { id: 'p-1', label: 'Sub', color: '#ef4444', type: 'lowcut', frequency: 32, gain: 0, q: 0.7, enabled: false },
  { id: 'p-2', label: 'Low', color: '#f59e0b', type: 'lowshelf', frequency: 95, gain: 0, q: 0.85, enabled: true },
  { id: 'p-3', label: 'Low-Mid', color: '#22c55e', type: 'bell', frequency: 320, gain: 0, q: 1.2, enabled: true },
  { id: 'p-4', label: 'Mid', color: '#06b6d4', type: 'bell', frequency: 1200, gain: 0, q: 1.1, enabled: true },
  { id: 'p-5', label: 'Pres', color: '#6366f1', type: 'highshelf', frequency: 4800, gain: 0, q: 0.8, enabled: true },
  { id: 'p-6', label: 'Air', color: '#ec4899', type: 'highcut', frequency: 18000, gain: 0, q: 0.7, enabled: false },
];

export interface ProEqPresetDef {
  label: string;
  bands5: [number, number, number, number, number];
  preampDb: number;
  bassBoostDb?: number;
  reverbMix?: number;
  virtualizer?: number;
  loudness?: number;
}

export const PRO_EQ_PRESETS: Record<Exclude<EQPreset, 'custom'>, ProEqPresetDef> = {
  normal: { label: 'Normal', bands5: [0, 0, 0, 0, 0], preampDb: 0, bassBoostDb: 0, reverbMix: 0, virtualizer: 0 },
  bass: { label: 'Bass Boost', bands5: [6.5, 4, 0, -1, 1], preampDb: -2, bassBoostDb: 4 },
  deepbass: { label: 'Deep Bass', bands5: [9, 5, -1, -1.5, 0.5], preampDb: -3, bassBoostDb: 6.5 },
  extrabass: { label: 'Extra Bass', bands5: [10.5, 6.5, -0.5, 0, 2], preampDb: -4, bassBoostDb: 8 },
  megabass: { label: 'Mega Bass', bands5: [12, 7.5, -1, 1, 2.5], preampDb: -5, bassBoostDb: 10 },
  clearbass: { label: 'Clear Bass', bands5: [7, 2.5, 0.5, 3, 4], preampDb: -2.5, bassBoostDb: 4.5, virtualizer: 0.25 },
  treble: { label: 'Treble Boost', bands5: [-1, 0, 1.5, 5.5, 8], preampDb: -1.5 },
  vocal: { label: 'Vocal Boost', bands5: [-2.5, -1, 5, 4.5, 1.5], preampDb: 0 },
  voiceclarity: { label: 'Voice Clarity', bands5: [-4, -1.5, 4, 6, 3.5], preampDb: 0 },
  rock: { label: 'Rock', bands5: [5, 2.5, -1.5, 3.5, 5.5], preampDb: -1.5, virtualizer: 0.2 },
  pop: { label: 'Pop', bands5: [3, 2, 0.5, 2.5, 4], preampDb: -1 },
  jazz: { label: 'Jazz', bands5: [2.5, 1.5, 2, 2.5, 3], preampDb: -0.5, reverbMix: 0.22 },
  classical: { label: 'Classical', bands5: [3.5, 1.5, -0.5, 2, 4.5], preampDb: -0.5, reverbMix: 0.35, virtualizer: 0.3 },
  hiphop: { label: 'Hip-Hop', bands5: [8, 5, -0.5, 2, 4], preampDb: -2.5, bassBoostDb: 5 },
  electronic: { label: 'Electronic', bands5: [7.5, 3.5, -1.5, 4, 6], preampDb: -2, bassBoostDb: 4, virtualizer: 0.4 },
  dance: { label: 'Dance', bands5: [7, 4, 0, 3.5, 5.5], preampDb: -2, bassBoostDb: 4.5 },
  acoustic: { label: 'Acoustic', bands5: [3.5, 2, 1.5, 3, 4], preampDb: -1, reverbMix: 0.18 },
  rnb: { label: 'R&B', bands5: [6, 4.5, -0.5, 2, 3.5], preampDb: -2, bassBoostDb: 3.5 },
  metal: { label: 'Metal', bands5: [5.5, 2, -2.5, 4.5, 6.5], preampDb: -2.5 },
  podcast: { label: 'Podcast', bands5: [-5, -1, 4.5, 5.5, 2], preampDb: 0.5 },
  gaming: { label: 'Gaming', bands5: [4.5, 1, 0, 5, 6], preampDb: -1.5, virtualizer: 0.65 },
  movie: { label: 'Movie', bands5: [6.5, 3, -0.5, 3.5, 5], preampDb: -2, reverbMix: 0.28, virtualizer: 0.7 },
  sony: { label: 'Modo Sony', bands5: [5.5, 2.5, 0.5, 3.5, 5.5], preampDb: -1.5, bassBoostDb: 3.5, virtualizer: 0.5 },
  studio: { label: 'Estudio', bands5: [1, 0, 0.5, 1.5, 2], preampDb: 0 },
  christmas: { label: 'Navideño', bands5: [4, 2, 1, 3.5, 6], preampDb: -1, reverbMix: 0.35, virtualizer: 0.45 },
};

/**
 * Interpolates 5 anchor dB bands smoothly onto 31 ISO third-octave bands
 */
export function expand5To31Bands(bands5: [number, number, number, number, number]): number[] {
  const anchors = [
    { idx: 4, val: bands5[0] }, // ~50Hz
    { idx: 10, val: bands5[1] }, // ~200Hz
    { idx: 17, val: bands5[2] }, // ~1kHz
    { idx: 23, val: bands5[3] }, // ~4kHz
    { idx: 28, val: bands5[4] }, // ~12.5kHz
  ];
  return ISO_31_FREQUENCIES.map((_f, i) => {
    if (i <= anchors[0].idx) return roundHalf(anchors[0].val);
    if (i >= anchors[anchors.length - 1].idx) return roundHalf(anchors[anchors.length - 1].val);
    for (let a = 0; a < anchors.length - 1; a++) {
      const left = anchors[a];
      const right = anchors[a + 1];
      if (i >= left.idx && i <= right.idx) {
        const t = (i - left.idx) / (right.idx - left.idx);
        // smooth cosine interpolation
        const s = (1 - Math.cos(t * Math.PI)) / 2;
        return roundHalf(left.val + (right.val - left.val) * s);
      }
    }
    return 0;
  });
}

export function compress31To5Bands(bands31: number[]): [number, number, number, number, number] {
  const avg = (indices: number[]) =>
    roundHalf(
      indices.reduce((sum, idx) => sum + (bands31[idx] ?? 0), 0) / Math.max(1, indices.length)
    );
  return [
    avg([2, 3, 4, 5]),
    avg([9, 10, 11]),
    avg([16, 17, 18]),
    avg([22, 23, 24]),
    avg([27, 28, 29]),
  ];
}

function roundHalf(n: number): number {
  return Math.max(-15, Math.min(15, Math.round(n * 2) / 2));
}

export interface SoundProfileMeta {
  id: SoundProfileMode;
  label: string;
  desc: string;
  preset: Exclude<EQPreset, 'custom'>;
  bassBoostDb?: number;
  reverbMix?: number;
  virtualizer?: number;
}

export const SOUND_PROFILES: SoundProfileMeta[] = [
  { id: 'auto', label: 'Estándar', desc: 'Equilibrio original del archivo', preset: 'normal' },
  { id: 'sony', label: 'Sony ClearAudio', desc: 'Graves limpios + escena amplia', preset: 'sony', bassBoostDb: 3.5, virtualizer: 0.5 },
  { id: 'walkman', label: 'Walkman Hi-Res', desc: 'Coloración cálida clásica Sony', preset: 'clearbass', bassBoostDb: 4, virtualizer: 0.35 },
  { id: 'ipod', label: 'iPod Classic', desc: 'Respuesta dinámica de época', preset: 'pop', bassBoostDb: 1.5 },
  { id: 'hifi', label: 'Hi-Fi Reference', desc: 'Curva plana de alta fidelidad', preset: 'studio' },
  { id: 'dolby', label: 'Espacial (Estilo Dolby)', desc: 'Procesamiento virtual envolvente', preset: 'movie', reverbMix: 0.25, virtualizer: 0.85 },
  { id: 'dj', label: 'DJ Club', desc: 'Pegada sub-bass y agudos vivos', preset: 'dance', bassBoostDb: 6, reverbMix: 0.15 },
  { id: 'karaoke', label: 'Karaoke', desc: 'Realce vocal y eco de sala', preset: 'vocal', reverbMix: 0.35 },
  { id: 'party', label: 'Fiesta', desc: 'Potencia y amplitud máxima', preset: 'megabass', bassBoostDb: 8, virtualizer: 0.6 },
  { id: 'studio', label: 'Estudio', desc: 'Monitoreo preciso sin coloración', preset: 'studio' },
  { id: 'cinema', label: 'Cine / Película', desc: 'Subgraves profundos y entorno 3D', preset: 'movie', reverbMix: 0.3, virtualizer: 0.75 },
  { id: 'retro', label: 'Retro', desc: 'Calidez analógica media', preset: 'acoustic', reverbMix: 0.18 },
  { id: 'car', label: 'Coche / Ruta', desc: 'Claridad sobre ruido de carretera', preset: 'bass', bassBoostDb: 4 },
  { id: 'powersave', label: 'Ahorro Ligero', desc: 'Menor consumo gráfico y DSP', preset: 'normal' },
];
