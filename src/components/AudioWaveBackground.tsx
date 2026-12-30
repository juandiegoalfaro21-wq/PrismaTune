import React, { useEffect, useRef } from 'react';
import { audioEngine } from '../services/audioEngine';
import { CoverPalette, DEFAULT_COVER_PALETTE } from '../services/colorExtractor';

interface AudioWaveBackgroundProps {
  liquidGlass: boolean;
  christmasMode?: boolean;
  isPlaying: boolean;
  palette?: CoverPalette;
  powerSaver?: boolean;
}

interface DustParticle {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
}

export const AudioWaveBackground: React.FC<AudioWaveBackgroundProps> = ({
  liquidGlass,
  christmasMode = false,
  isPlaying,
  palette = DEFAULT_COVER_PALETTE,
  powerSaver = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paletteRef = useRef<CoverPalette>(palette);
  paletteRef.current = palette;

  useEffect(() => {
    if (!liquidGlass || powerSaver) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const freqBuffer = new Uint8Array(new ArrayBuffer(64));
    let rafId = 0;
    let phase = 0;

    // Luminous drifting ambient particles / bokeh dust
    const particles: DustParticle[] = Array.from({ length: 34 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.9 + Math.random() * 2.6,
      vx: (Math.random() - 0.5) * 0.00018,
      vy: -0.00008 - Math.random() * 0.00022,
      alpha: 0.16 + Math.random() * 0.44,
      phase: Math.random() * Math.PI * 2,
    }));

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
        if (!prefersReducedMotion) rafId = requestAnimationFrame(draw);
        return;
      }
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      const cur = paletteRef.current;
      const hasAudio = audioEngine.getFrequencyData(freqBuffer);
      let energy = 0.08;
      if (hasAudio) {
        let sum = 0;
        for (let i = 0; i < 20; i++) sum += freqBuffer[i];
        energy = 0.14 + (sum / (20 * 255)) * 0.92;
      } else if (isPlaying) {
        energy = 0.34;
      }

      // Soft luminous floating bokeh particles synced to cover color
      for (const p of particles) {
        if (!prefersReducedMotion) {
          p.x += p.vx * (isPlaying ? 1.5 : 0.8);
          p.y += p.vy * (isPlaying ? 1.45 : 0.75);
          if (p.y < -0.04) {
            p.y = 1.04;
            p.x = Math.random();
          }
          if (p.x < -0.04) p.x = 1.04;
          if (p.x > 1.04) p.x = -0.04;
        }
        const twinkle = 0.55 + 0.45 * Math.sin(phase * 1.4 + p.phase);
        const px = p.x * w;
        const py = p.y * h;
        const radius = p.r * (1 + energy * 0.28);
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fillStyle = christmasMode
          ? `rgba(255, 244, 214, ${(p.alpha * twinkle * 0.75).toFixed(3)})`
          : `rgba(${cur.accentRgb}, ${(p.alpha * twinkle * 0.82).toFixed(3)})`;
        ctx.fill();
      }

      // Delicate bottom ambient audio-reactive spectrum bars (subtle aurora pulse)
      const barCount = Math.min(48, Math.max(24, Math.floor(w / 28)));
      const barGap = 4;
      const barWidth = Math.max(2, (w - barGap * (barCount - 1)) / barCount);
      for (let i = 0; i < barCount; i++) {
        const binIdx = Math.floor((i / barCount) * 44);
        const raw = hasAudio
          ? freqBuffer[binIdx] / 255
          : isPlaying
          ? 0.08 + 0.09 * Math.abs(Math.sin(phase * 1.15 + i * 0.42))
          : 0.025 + 0.02 * Math.sin(phase * 0.6 + i * 0.35);
        const barH = Math.max(4, raw * h * 0.14);
        const bx = i * (barWidth + barGap);
        const by = h - barH;
        const grad = ctx.createLinearGradient(0, by, 0, h);
        if (christmasMode) {
          grad.addColorStop(0, `rgba(254, 240, 138, ${(0.08 + raw * 0.24).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(186, 230, 253, 0.02)');
        } else {
          grad.addColorStop(0, `rgba(${cur.accentRgb}, ${(0.07 + raw * 0.24).toFixed(3)})`);
          grad.addColorStop(1, `rgba(${cur.primaryRgb}, 0.015)`);
        }
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(bx, by, barWidth, barH, [barWidth / 2, barWidth / 2, 0, 0]);
        ctx.fill();
      }

      // Delicate acoustic horizon wave filaments reacting to audio
      const waves = christmasMode
        ? [
            {
              amp: 20 * energy,
              freq: 0.0072,
              yRatio: 0.58,
              glow: 'rgba(253, 224, 138, 0.12)',
              core: 'rgba(254, 243, 199, 0.22)',
            },
            {
              amp: 26 * energy,
              freq: 0.0054,
              yRatio: 0.68,
              glow: 'rgba(186, 230, 253, 0.1)',
              core: 'rgba(224, 242, 254, 0.18)',
            },
          ]
        : [
            {
              amp: 22 * energy,
              freq: 0.0074,
              yRatio: 0.56,
              glow: `rgba(${cur.primaryRgb}, 0.14)`,
              core: `rgba(${cur.accentRgb}, 0.24)`,
            },
            {
              amp: 28 * energy,
              freq: 0.0052,
              yRatio: 0.66,
              glow: `rgba(${cur.secondaryRgb}, 0.12)`,
              core: `rgba(${cur.primaryRgb}, 0.2)`,
            },
          ];

      waves.forEach((wave, idx) => {
        const buildPath = () => {
          ctx.beginPath();
          const baseY = h * wave.yRatio;
          for (let x = 0; x <= w; x += 6) {
            const bin = hasAudio ? freqBuffer[Math.floor((x / Math.max(1, w)) * 32)] / 255 : 0;
            const mod = 1 + bin * 0.85;
            const y =
              baseY +
              Math.sin(x * wave.freq + phase * (1 + idx * 0.22)) * wave.amp * mod +
              Math.cos(x * wave.freq * 0.5 - phase * 0.6) * (wave.amp * 0.3);
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
        };

        buildPath();
        ctx.strokeStyle = wave.glow;
        ctx.lineWidth = 7;
        ctx.stroke();

        buildPath();
        ctx.strokeStyle = wave.core;
        ctx.lineWidth = 1.15;
        ctx.stroke();
      });

      if (!prefersReducedMotion) {
        phase += isPlaying ? 0.036 : 0.012;
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [liquidGlass, christmasMode, isPlaying, powerSaver]);

  if (!liquidGlass) {
    return (
      <div
        className={`pointer-events-none fixed inset-0 transition-colors duration-700 ${
          christmasMode ? 'bg-transparent' : ''
        }`}
        style={
          christmasMode
            ? undefined
            : {
                background: `radial-gradient(110% 80% at 50% 15%, rgba(${palette.primaryRgb}, 0.22) 0%, #0b0d12 72%)`,
              }
        }
        aria-hidden="true"
      />
    );
  }

  return (
    <div
      className={`pointer-events-none fixed inset-0 overflow-hidden transition-colors duration-700 ${
        christmasMode ? 'z-[1] bg-transparent' : 'bg-[#090609]'
      }`}
      aria-hidden="true"
    >
      {/* Base tinted atmospheric wash that smoothly transitions per album cover */}
      <div
        className="absolute inset-0 transition-[background,opacity] duration-700 ease-out"
        style={{
          opacity: christmasMode ? 0.42 : 1,
          background: `
            radial-gradient(130% 95% at 50% 24%, rgba(${palette.primaryRgb}, 0.56) 0%, rgba(${palette.secondaryRgb}, 0.4) 44%, ${palette.deep} 92%),
            linear-gradient(160deg, rgba(${palette.secondaryRgb}, 0.5) 0%, rgba(${palette.primaryRgb}, 0.26) 45%, #070509 100%)
          `,
        }}
      />

      {/* Luminous Aurora Mesh Orbs — slow compositor-only drift */}
      <div
        className="aurora-blob-a absolute -top-28 -left-24 h-[34rem] w-[34rem] rounded-full blur-[90px] transition-[background-color,opacity] duration-700 ease-out"
        style={{
          backgroundColor: `rgba(${palette.primaryRgb}, ${christmasMode ? 0.34 : 0.62})`,
        }}
      />
      <div
        className="aurora-blob-b absolute top-1/4 -right-28 h-[36rem] w-[36rem] rounded-full blur-[100px] transition-[background-color,opacity] duration-700 ease-out"
        style={{
          backgroundColor: `rgba(${palette.accentRgb}, ${christmasMode ? 0.24 : 0.46})`,
        }}
      />
      <div
        className="aurora-blob-c absolute -bottom-32 left-1/4 h-[34rem] w-[34rem] rounded-full blur-[95px] transition-[background-color,opacity] duration-700 ease-out"
        style={{
          backgroundColor: `rgba(${palette.secondaryRgb}, ${christmasMode ? 0.34 : 0.6})`,
        }}
      />

      {/* Soft optical vignette for crisp typography & glass contrast */}
      <div
        className="absolute inset-0"
        style={{
          background: christmasMode
            ? 'radial-gradient(110% 85% at 50% 45%, transparent 35%, rgba(4, 10, 20, 0.52) 100%)'
            : 'radial-gradient(110% 85% at 50% 42%, transparent 22%, rgba(5, 3, 8, 0.56) 100%)',
        }}
      />

      <canvas ref={canvasRef} className="relative h-full w-full opacity-95" />
    </div>
  );
};
