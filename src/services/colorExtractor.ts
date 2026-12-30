import albumCristalSur from '../assets/images/album_cristal_sur_1797433403070.jpg';
import albumNeonPiel from '../assets/images/album_neon_piel_1797433402426.jpg';
import albumPulsoNocturno from '../assets/images/album_pulso_nocturno_1797433401878.jpg';
import ultrapodPinkCrystalIcon from '../assets/images/ultrapod_pink_crystal_icon_1797433400687.jpg';
import ultrapodStageScene from '../assets/images/ultrapod_stage_scene_1797433402669.jpg';
import { Track } from '../types/prismatune';

export interface CoverPalette {
  /** Vibrant dominant hue color (hex or rgb string) */
  primary: string;
  /** Warm/complementary secondary aurora hue */
  secondary: string;
  /** Bright highlight accent used in edge rims and progress glow */
  accent: string;
  /** Soft rgba glow for shadows and halos */
  glow: string;
  /** Deep tinted base color for dark canvas blending */
  deep: string;
  /** Primary RGB tuple for CSS alpha composition (e.g. "245, 130, 32") */
  primaryRgb: string;
  /** Secondary RGB tuple */
  secondaryRgb: string;
  /** Accent RGB tuple */
  accentRgb: string;
}

const FALLBACK_COVERS = [
  albumCristalSur,
  albumNeonPiel,
  albumPulsoNocturno,
  ultrapodPinkCrystalIcon,
  ultrapodStageScene,
];

const CURATED_AURORA_PALETTES: CoverPalette[] = [
  {
    primary: 'rgb(245, 146, 28)',
    secondary: 'rgb(214, 54, 42)',
    accent: 'rgb(255, 206, 84)',
    glow: 'rgba(245, 146, 28, 0.52)',
    deep: 'rgb(34, 14, 8)',
    primaryRgb: '245, 146, 28',
    secondaryRgb: '214, 54, 42',
    accentRgb: '255, 206, 84',
  },
  {
    primary: 'rgb(225, 45, 92)',
    secondary: 'rgb(138, 36, 118)',
    accent: 'rgb(255, 138, 168)',
    glow: 'rgba(225, 45, 92, 0.5)',
    deep: 'rgb(24, 9, 18)',
    primaryRgb: '225, 45, 92',
    secondaryRgb: '138, 36, 118',
    accentRgb: '255, 138, 168',
  },
  {
    primary: 'rgb(42, 166, 224)',
    secondary: 'rgb(52, 82, 198)',
    accent: 'rgb(142, 224, 255)',
    glow: 'rgba(42, 166, 224, 0.48)',
    deep: 'rgb(7, 16, 32)',
    primaryRgb: '42, 166, 224',
    secondaryRgb: '52, 82, 198',
    accentRgb: '142, 224, 255',
  },
  {
    primary: 'rgb(16, 185, 129)',
    secondary: 'rgb(14, 116, 144)',
    accent: 'rgb(110, 231, 183)',
    glow: 'rgba(16, 185, 129, 0.46)',
    deep: 'rgb(6, 22, 18)',
    primaryRgb: '16, 185, 129',
    secondaryRgb: '14, 116, 144',
    accentRgb: '110, 231, 183',
  },
  {
    primary: 'rgb(147, 72, 224)',
    secondary: 'rgb(219, 54, 128)',
    accent: 'rgb(208, 164, 255)',
    glow: 'rgba(147, 72, 224, 0.48)',
    deep: 'rgb(19, 10, 32)',
    primaryRgb: '147, 72, 224',
    secondaryRgb: '219, 54, 128',
    accentRgb: '208, 164, 255',
  },
];

export const DEFAULT_COVER_PALETTE: CoverPalette = CURATED_AURORA_PALETTES[0];

export const APP_COLOR_PALETTES: Record<string, CoverPalette> = {
  home: CURATED_AURORA_PALETTES[0],
  library: {
    primary: 'rgb(244, 63, 94)',
    secondary: 'rgb(159, 18, 57)',
    accent: 'rgb(253, 164, 175)',
    glow: 'rgba(244, 63, 94, 0.5)',
    deep: 'rgb(26, 8, 15)',
    primaryRgb: '244, 63, 94',
    secondaryRgb: '159, 18, 57',
    accentRgb: '253, 164, 175',
  },
  music: {
    primary: 'rgb(236, 72, 153)',
    secondary: 'rgb(190, 24, 93)',
    accent: 'rgb(249, 168, 212)',
    glow: 'rgba(236, 72, 153, 0.48)',
    deep: 'rgb(28, 10, 20)',
    primaryRgb: '236, 72, 153',
    secondaryRgb: '190, 24, 93',
    accentRgb: '249, 168, 212',
  },
  eq3d: {
    primary: 'rgb(192, 38, 211)',
    secondary: 'rgb(225, 29, 72)',
    accent: 'rgb(240, 171, 252)',
    glow: 'rgba(192, 38, 211, 0.48)',
    deep: 'rgb(24, 8, 28)',
    primaryRgb: '192, 38, 211',
    secondaryRgb: '225, 29, 72',
    accentRgb: '240, 171, 252',
  },
  radio: {
    primary: 'rgb(6, 182, 212)',
    secondary: 'rgb(37, 99, 235)',
    accent: 'rgb(103, 232, 249)',
    glow: 'rgba(6, 182, 212, 0.5)',
    deep: 'rgb(6, 18, 30)',
    primaryRgb: '6, 182, 212',
    secondaryRgb: '37, 99, 235',
    accentRgb: '103, 232, 249',
  },
  spotify: {
    primary: 'rgb(29, 185, 84)',
    secondary: 'rgb(13, 148, 136)',
    accent: 'rgb(110, 231, 183)',
    glow: 'rgba(29, 185, 84, 0.5)',
    deep: 'rgb(6, 24, 15)',
    primaryRgb: '29, 185, 84',
    secondaryRgb: '13, 148, 136',
    accentRgb: '110, 231, 183',
  },
  soundcloud: {
    primary: 'rgb(255, 102, 0)',
    secondary: 'rgb(217, 70, 39)',
    accent: 'rgb(253, 186, 116)',
    glow: 'rgba(255, 102, 0, 0.52)',
    deep: 'rgb(34, 14, 6)',
    primaryRgb: '255, 102, 0',
    secondaryRgb: '217, 70, 39',
    accentRgb: '253, 186, 116',
  },
  connect: {
    primary: 'rgb(249, 115, 22)',
    secondary: 'rgb(225, 29, 72)',
    accent: 'rgb(254, 215, 170)',
    glow: 'rgba(249, 115, 22, 0.48)',
    deep: 'rgb(30, 12, 10)',
    primaryRgb: '249, 115, 22',
    secondaryRgb: '225, 29, 72',
    accentRgb: '254, 215, 170',
  },
  bluetooth: {
    primary: 'rgb(56, 189, 248)',
    secondary: 'rgb(59, 130, 246)',
    accent: 'rgb(186, 230, 253)',
    glow: 'rgba(56, 189, 248, 0.48)',
    deep: 'rgb(7, 17, 34)',
    primaryRgb: '56, 189, 248',
    secondaryRgb: '59, 130, 246',
    accentRgb: '186, 230, 253',
  },
  camera: {
    primary: 'rgb(99, 102, 241)',
    secondary: 'rgb(56, 189, 248)',
    accent: 'rgb(199, 210, 254)',
    glow: 'rgba(99, 102, 241, 0.46)',
    deep: 'rgb(12, 14, 34)',
    primaryRgb: '99, 102, 241',
    secondaryRgb: '56, 189, 248',
    accentRgb: '199, 210, 254',
  },
  gallery: {
    primary: 'rgb(20, 184, 166)',
    secondary: 'rgb(14, 165, 233)',
    accent: 'rgb(153, 246, 228)',
    glow: 'rgba(20, 184, 166, 0.46)',
    deep: 'rgb(7, 22, 24)',
    primaryRgb: '20, 184, 166',
    secondaryRgb: '14, 165, 233',
    accentRgb: '153, 246, 228',
  },
  recorder: {
    primary: 'rgb(239, 68, 68)',
    secondary: 'rgb(185, 28, 28)',
    accent: 'rgb(252, 165, 165)',
    glow: 'rgba(239, 68, 68, 0.5)',
    deep: 'rgb(30, 10, 10)',
    primaryRgb: '239, 68, 68',
    secondaryRgb: '185, 28, 28',
    accentRgb: '252, 165, 165',
  },
  clock: {
    primary: 'rgb(139, 92, 246)',
    secondary: 'rgb(79, 70, 229)',
    accent: 'rgb(221, 214, 254)',
    glow: 'rgba(139, 92, 246, 0.48)',
    deep: 'rgb(16, 10, 32)',
    primaryRgb: '139, 92, 246',
    secondaryRgb: '79, 70, 229',
    accentRgb: '221, 214, 254',
  },
  notes: {
    primary: 'rgb(234, 179, 8)',
    secondary: 'rgb(217, 119, 6)',
    accent: 'rgb(254, 240, 138)',
    glow: 'rgba(234, 179, 8, 0.48)',
    deep: 'rgb(30, 22, 6)',
    primaryRgb: '234, 179, 8',
    secondaryRgb: '217, 119, 6',
    accentRgb: '254, 240, 138',
  },
  calculator: {
    primary: 'rgb(245, 158, 11)',
    secondary: 'rgb(180, 83, 9)',
    accent: 'rgb(253, 230, 138)',
    glow: 'rgba(245, 158, 11, 0.48)',
    deep: 'rgb(28, 18, 6)',
    primaryRgb: '245, 158, 11',
    secondaryRgb: '180, 83, 9',
    accentRgb: '253, 230, 138',
  },
  calendar: {
    primary: 'rgb(225, 29, 72)',
    secondary: 'rgb(234, 88, 12)',
    accent: 'rgb(253, 186, 116)',
    glow: 'rgba(225, 29, 72, 0.48)',
    deep: 'rgb(28, 10, 14)',
    primaryRgb: '225, 29, 72',
    secondaryRgb: '234, 88, 12',
    accentRgb: '253, 186, 116',
  },
  compass: {
    primary: 'rgb(132, 204, 22)',
    secondary: 'rgb(16, 185, 129)',
    accent: 'rgb(217, 249, 157)',
    glow: 'rgba(132, 204, 22, 0.46)',
    deep: 'rgb(14, 24, 8)',
    primaryRgb: '132, 204, 22',
    secondaryRgb: '16, 185, 129',
    accentRgb: '217, 249, 157',
  },
  clickwheel: {
    primary: 'rgb(225, 29, 72)',
    secondary: 'rgb(136, 19, 55)',
    accent: 'rgb(254, 205, 211)',
    glow: 'rgba(225, 29, 72, 0.52)',
    deep: 'rgb(26, 8, 14)',
    primaryRgb: '225, 29, 72',
    secondaryRgb: '136, 19, 55',
    accentRgb: '254, 205, 211',
  },
  video: {
    primary: 'rgb(99, 102, 241)',
    secondary: 'rgb(67, 56, 202)',
    accent: 'rgb(199, 210, 254)',
    glow: 'rgba(99, 102, 241, 0.5)',
    deep: 'rgb(12, 12, 32)',
    primaryRgb: '99, 102, 241',
    secondaryRgb: '67, 56, 202',
    accentRgb: '199, 210, 254',
  },
  carmode: {
    primary: 'rgb(16, 185, 129)',
    secondary: 'rgb(5, 150, 105)',
    accent: 'rgb(167, 243, 208)',
    glow: 'rgba(16, 185, 129, 0.5)',
    deep: 'rgb(6, 22, 16)',
    primaryRgb: '16, 185, 129',
    secondaryRgb: '5, 150, 105',
    accentRgb: '167, 243, 208',
  },
  cutter: {
    primary: 'rgb(236, 72, 153)',
    secondary: 'rgb(190, 24, 93)',
    accent: 'rgb(251, 207, 232)',
    glow: 'rgba(236, 72, 153, 0.5)',
    deep: 'rgb(28, 8, 20)',
    primaryRgb: '236, 72, 153',
    secondaryRgb: '190, 24, 93',
    accentRgb: '251, 207, 232',
  },
  wifi: {
    primary: 'rgb(6, 182, 212)',
    secondary: 'rgb(14, 116, 144)',
    accent: 'rgb(165, 243, 252)',
    glow: 'rgba(6, 182, 212, 0.5)',
    deep: 'rgb(6, 20, 26)',
    primaryRgb: '6, 182, 212',
    secondaryRgb: '14, 116, 144',
    accentRgb: '165, 243, 252',
  },
  diagnostics: {
    primary: 'rgb(20, 184, 166)',
    secondary: 'rgb(15, 118, 110)',
    accent: 'rgb(153, 246, 228)',
    glow: 'rgba(20, 184, 166, 0.48)',
    deep: 'rgb(6, 22, 20)',
    primaryRgb: '20, 184, 166',
    secondaryRgb: '15, 118, 110',
    accentRgb: '153, 246, 228',
  },
  studio: {
    primary: 'rgb(168, 85, 247)',
    secondary: 'rgb(236, 72, 153)',
    accent: 'rgb(240, 171, 252)',
    glow: 'rgba(168, 85, 247, 0.52)',
    deep: 'rgb(24, 8, 34)',
    primaryRgb: '168, 85, 247',
    secondaryRgb: '236, 72, 153',
    accentRgb: '240, 171, 252',
  },
  discover: {
    primary: 'rgb(245, 158, 11)',
    secondary: 'rgb(244, 63, 94)',
    accent: 'rgb(253, 224, 71)',
    glow: 'rgba(245, 158, 11, 0.5)',
    deep: 'rgb(30, 14, 8)',
    primaryRgb: '245, 158, 11',
    secondaryRgb: '244, 63, 94',
    accentRgb: '253, 224, 71',
  },
  podcasts: {
    primary: 'rgb(249, 115, 22)',
    secondary: 'rgb(180, 83, 9)',
    accent: 'rgb(253, 186, 116)',
    glow: 'rgba(249, 115, 22, 0.5)',
    deep: 'rgb(28, 14, 6)',
    primaryRgb: '249, 115, 22',
    secondaryRgb: '180, 83, 9',
    accentRgb: '253, 186, 116',
  },
  stats: {
    primary: 'rgb(56, 189, 248)',
    secondary: 'rgb(99, 102, 241)',
    accent: 'rgb(186, 230, 253)',
    glow: 'rgba(56, 189, 248, 0.5)',
    deep: 'rgb(8, 18, 36)',
    primaryRgb: '56, 189, 248',
    secondaryRgb: '99, 102, 241',
    accentRgb: '186, 230, 253',
  },
  prismalabs: {
    primary: 'rgb(217, 70, 239)',
    secondary: 'rgb(56, 189, 248)',
    accent: 'rgb(245, 208, 254)',
    glow: 'rgba(217, 70, 239, 0.55)',
    deep: 'rgb(18, 8, 34)',
    primaryRgb: '217, 70, 239',
    secondaryRgb: '56, 189, 248',
    accentRgb: '245, 208, 254',
  },
  settings: {
    primary: 'rgb(148, 163, 184)',
    secondary: 'rgb(71, 85, 105)',
    accent: 'rgb(226, 232, 240)',
    glow: 'rgba(148, 163, 184, 0.36)',
    deep: 'rgb(14, 18, 26)',
    primaryRgb: '148, 163, 184',
    secondaryRgb: '71, 85, 105',
    accentRgb: '226, 232, 240',
  },
};

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

export function getFallbackCoverArt(track: Track | null | undefined, index = 0): string {
  if (!track) return FALLBACK_COVERS[index % FALLBACK_COVERS.length];
  const seed = `${track.id || ''}-${track.artist || ''}-${track.title || ''}`;
  return FALLBACK_COVERS[hashString(seed) % FALLBACK_COVERS.length];
}

export function getResolvedTrackCover(track: Track | null | undefined, index = 0): string {
  if (track?.coverUrl) return track.coverUrl;
  return getFallbackCoverArt(track, index);
}

export function getDefaultPaletteForSeed(seed: string): CoverPalette {
  if (!seed) return DEFAULT_COVER_PALETTE;
  return CURATED_AURORA_PALETTES[hashString(seed) % CURATED_AURORA_PALETTES.length];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h / 6, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hue = ((h % 1) + 1) % 1;
  const sat = Math.max(0, Math.min(1, s));
  const lig = Math.max(0, Math.min(1, l));
  if (sat === 0) {
    const v = Math.round(lig * 255);
    return [v, v, v];
  }
  const q = lig < 0.5 ? lig * (1 + sat) : lig + sat - lig * sat;
  const p = 2 * lig - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [
    Math.round(hue2rgb(hue + 1 / 3) * 255),
    Math.round(hue2rgb(hue) * 255),
    Math.round(hue2rgb(hue - 1 / 3) * 255),
  ];
}

function buildPaletteFromRgb(
  primaryRaw: [number, number, number],
  secondaryRaw: [number, number, number]
): CoverPalette {
  const [ph, ps, pl] = rgbToHsl(...primaryRaw);
  const [sh, ss, sl] = rgbToHsl(...secondaryRaw);

  // Boost saturation and clamp lightness so aurora looks rich, warm & luminous (never muddy gray/whiteout)
  const pRgb = hslToRgb(ph, Math.max(0.58, Math.min(0.92, ps * 1.18)), Math.max(0.42, Math.min(0.56, pl)));
  const sRgb = hslToRgb(
    Math.abs(sh - ph) > 0.04 ? sh : ph - 0.07,
    Math.max(0.52, Math.min(0.88, ss * 1.12)),
    Math.max(0.32, Math.min(0.48, sl))
  );
  const aRgb = hslToRgb(ph + 0.04, Math.max(0.68, Math.min(0.96, ps * 1.25)), 0.72);
  const dRgb = hslToRgb(ph, Math.min(0.55, ps * 0.8), 0.08);

  const primaryRgb = `${pRgb[0]}, ${pRgb[1]}, ${pRgb[2]}`;
  const secondaryRgb = `${sRgb[0]}, ${sRgb[1]}, ${sRgb[2]}`;
  const accentRgb = `${aRgb[0]}, ${aRgb[1]}, ${aRgb[2]}`;

  return {
    primary: `rgb(${primaryRgb})`,
    secondary: `rgb(${secondaryRgb})`,
    accent: `rgb(${accentRgb})`,
    glow: `rgba(${primaryRgb}, 0.52)`,
    deep: `rgb(${dRgb[0]}, ${dRgb[1]}, ${dRgb[2]})`,
    primaryRgb,
    secondaryRgb,
    accentRgb,
  };
}

const paletteCache = new Map<string, CoverPalette>();
const inflightMap = new Map<string, Promise<CoverPalette>>();

export function getCachedPalette(src: string | undefined): CoverPalette | null {
  if (!src) return null;
  return paletteCache.get(src) || null;
}

export async function extractCoverPalette(
  src: string | undefined,
  fallbackSeed = ''
): Promise<CoverPalette> {
  if (!src) return getDefaultPaletteForSeed(fallbackSeed);
  const cached = paletteCache.get(src);
  if (cached) return cached;

  const existingPromise = inflightMap.get(src);
  if (existingPromise) return existingPromise;

  const task = new Promise<CoverPalette>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;

    const finish = (palette: CoverPalette) => {
      if (settled) return;
      settled = true;
      paletteCache.set(src, palette);
      inflightMap.delete(src);
      resolve(palette);
    };

    const timeout = window.setTimeout(() => {
      finish(getDefaultPaletteForSeed(fallbackSeed || src));
    }, 1800);

    img.onload = () => {
      window.clearTimeout(timeout);
      try {
        const size = 36;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          finish(getDefaultPaletteForSeed(fallbackSeed || src));
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;

        // Bucket into 12 hue sectors weighted by saturation & mid-luminance
        const buckets: { r: number; g: number; b: number; w: number }[] = Array.from(
          { length: 12 },
          () => ({ r: 0, g: 0, b: 0, w: 0 })
        );
        let fallbackR = 0;
        let fallbackG = 0;
        let fallbackB = 0;
        let fallbackW = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 160) continue;

          const [h, s, l] = rgbToHsl(r, g, b);
          if (l < 0.08 || l > 0.94) continue;

          const lumWeight = 1 - Math.abs(l - 0.52) * 1.45;
          const weight = Math.max(0.05, (s * 2.2 + 0.12) * Math.max(0.2, lumWeight));
          const bucketIdx = Math.min(11, Math.floor(h * 12));
          buckets[bucketIdx].r += r * weight;
          buckets[bucketIdx].g += g * weight;
          buckets[bucketIdx].b += b * weight;
          buckets[bucketIdx].w += weight;

          fallbackR += r;
          fallbackG += g;
          fallbackB += b;
          fallbackW += 1;
        }

        const ranked = buckets
          .map((b, idx) => ({ ...b, idx }))
          .filter((b) => b.w > 0)
          .sort((a, b) => b.w - a.w);

        if (ranked.length === 0) {
          if (fallbackW > 0) {
            const avg: [number, number, number] = [
              fallbackR / fallbackW,
              fallbackG / fallbackW,
              fallbackB / fallbackW,
            ];
            finish(buildPaletteFromRgb(avg, avg));
            return;
          }
          finish(getDefaultPaletteForSeed(fallbackSeed || src));
          return;
        }

        const top = ranked[0];
        const primaryRaw: [number, number, number] = [
          top.r / top.w,
          top.g / top.w,
          top.b / top.w,
        ];

        // Pick a second distinct bucket if available for a rich two-tone aurora
        const second =
          ranked.find((b) => {
            const dist = Math.min(Math.abs(b.idx - top.idx), 12 - Math.abs(b.idx - top.idx));
            return dist >= 2 && b.w > top.w * 0.18;
          }) || ranked[1] || top;

        const secondaryRaw: [number, number, number] = [
          second.r / second.w,
          second.g / second.w,
          second.b / second.w,
        ];

        finish(buildPaletteFromRgb(primaryRaw, secondaryRaw));
      } catch {
        // Canvas tainted by cross-origin image without CORS headers
        finish(getDefaultPaletteForSeed(fallbackSeed || src));
      }
    };

    img.onerror = () => {
      window.clearTimeout(timeout);
      finish(getDefaultPaletteForSeed(fallbackSeed || src));
    };

    img.src = src;
  });

  inflightMap.set(src, task);
  return task;
}
