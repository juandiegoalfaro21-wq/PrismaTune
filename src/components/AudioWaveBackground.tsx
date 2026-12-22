import React, { useEffect, useRef } from 'react';
import { audioEngine } from '../services/audioEngine';

interface AudioWaveBackgroundProps {
  liquidGlass: boolean;
  christmasMode?: boolean;
  isPlaying: boolean;
}

export const AudioWaveBackground: React.FC<AudioWaveBackgroundProps> = ({
  liquidGlass,
  christmasMode = false,
  isPlaying,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!liquidGlass) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const freqBuffer = new Uint8Array(new ArrayBuffer(32));
    let rafId = 0;
    let phase = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      const hasAudio = audioEngine.getFrequencyData(freqBuffer);
      let energy = 0.08;
      if (hasAudio) {
        let sum = 0;
        for (let i = 0; i < 16; i++) sum += freqBuffer[i];
        energy = 0.14 + (sum / (16 * 255)) * 0.88;
      } else if (isPlaying) {
        energy = 0.36;
      }

      const waves = christmasMode
        ? [
            {
              amp: 26 * energy,
              freq: 0.008,
              yRatio: 0.4,
              glow: 'rgba(253, 224, 138, 0.14)',
              core: 'rgba(254, 243, 199, 0.34)',
            },
            {
              amp: 34 * energy,
              freq: 0.0058,
              yRatio: 0.5,
              glow: 'rgba(186, 230, 253, 0.14)',
              core: 'rgba(224, 242, 254, 0.3)',
            },
            {
              amp: 20 * energy,
              freq: 0.0105,
              yRatio: 0.6,
              glow: 'rgba(244, 63, 94, 0.12)',
              core: 'rgba(253, 164, 175, 0.25)',
            },
          ]
        : [
            {
              amp: 26 * energy,
              freq: 0.008,
              yRatio: 0.4,
              glow: 'rgba(225, 29, 72, 0.18)',
              core: 'rgba(251, 113, 133, 0.36)',
            },
            {
              amp: 34 * energy,
              freq: 0.0058,
              yRatio: 0.5,
              glow: 'rgba(244, 63, 94, 0.12)',
              core: 'rgba(254, 205, 211, 0.24)',
            },
            {
              amp: 20 * energy,
              freq: 0.0105,
              yRatio: 0.6,
              glow: 'rgba(56, 189, 248, 0.1)',
              core: 'rgba(186, 230, 253, 0.2)',
            },
          ];

      waves.forEach((wave, idx) => {
        const buildPath = () => {
          ctx.beginPath();
          const baseY = h * wave.yRatio;
          for (let x = 0; x <= w; x += 4) {
            const bin = hasAudio ? freqBuffer[Math.floor((x / Math.max(1, w)) * 20)] / 255 : 0;
            const mod = 1 + bin * 0.92;
            const y =
              baseY +
              Math.sin(x * wave.freq + phase * (1 + idx * 0.25)) * wave.amp * mod +
              Math.cos(x * wave.freq * 0.5 - phase * 0.7) * (wave.amp * 0.35);
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
        };

        // Soft 4K volumetric halo pass
        buildPath();
        ctx.strokeStyle = wave.glow;
        ctx.lineWidth = 6.5;
        ctx.stroke();

        // Razor-crisp optical filament core pass
        buildPath();
        ctx.strokeStyle = wave.core;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      });

      if (!prefersReducedMotion) {
        phase += isPlaying ? 0.045 : 0.014;
        rafId = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [liquidGlass, christmasMode, isPlaying]);

  if (!liquidGlass) {
    return (
      <div
        className={`pointer-events-none fixed inset-0 ${
          christmasMode ? 'bg-transparent' : 'bg-[#0b0d12]'
        }`}
        aria-hidden="true"
      />
    );
  }

  return (
    <div
      className={`pointer-events-none fixed inset-0 overflow-hidden ${
        christmasMode ? 'z-[1] bg-transparent' : 'bg-[#05070c]'
      }`}
      aria-hidden="true"
    >
      {/* Subtle 4K acoustic studio depth vignette & volumetric lightfield */}
      {!christmasMode && (
        <div
          className="absolute inset-0 opacity-95"
          style={{
            background:
              'radial-gradient(110% 80% at 50% 0%, rgba(30, 18, 32, 0.55) 0%, rgba(7, 9, 15, 0.92) 55%, #040509 100%)',
          }}
        />
      )}

      <div
        className="absolute -top-36 -left-24 h-[28rem] w-[28rem] rounded-full opacity-45 blur-3xl"
        style={{
          background: christmasMode
            ? 'radial-gradient(circle, rgba(251,191,36,0.26) 0%, rgba(15,23,42,0) 72%)'
            : 'radial-gradient(circle, rgba(225,29,72,0.38) 0%, rgba(15,23,42,0) 72%)',
        }}
      />
      <div
        className="absolute top-1/3 -right-24 h-[32rem] w-[32rem] rounded-full opacity-35 blur-3xl"
        style={{
          background: christmasMode
            ? 'radial-gradient(circle, rgba(186,230,253,0.24) 0%, rgba(15,23,42,0) 70%)'
            : 'radial-gradient(circle, rgba(56,189,248,0.22) 0%, rgba(15,23,42,0) 70%)',
        }}
      />
      <div
        className="absolute -bottom-36 left-1/4 h-[28rem] w-[28rem] rounded-full opacity-38 blur-3xl"
        style={{
          background: christmasMode
            ? 'radial-gradient(circle, rgba(225,29,72,0.28) 0%, rgba(15,23,42,0) 72%)'
            : 'radial-gradient(circle, rgba(244,63,94,0.3) 0%, rgba(15,23,42,0) 72%)',
        }}
      />
      <canvas ref={canvasRef} className="relative h-full w-full opacity-95" />
    </div>
  );
};
