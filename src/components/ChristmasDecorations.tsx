import React, { useEffect, useId, useRef } from 'react';
import christmasVillageStage from '../assets/images/christmas_village_stage_1797435644590.jpg';
import christmasBackdropPanorama from '../assets/images/christmas_backdrop_panorama_1797435644489.jpg';

/**
 * Nieve fotográfica 4K con 3 planos de profundidad óptica:
 * partículas lejanas con neblina alpina, cristales intermedios nítidos y bokeh cercano cálido/frío.
 */
export const ChristmasSnowCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    interface Flake {
      x: number;
      y: number;
      r: number;
      speedY: number;
      speedX: number;
      alpha: number;
      phase: number;
      rot: number;
      rotSpeed: number;
      depth: number; // 0 = far, 1 = mid, 2 = close bokeh
      warmTint: boolean;
      crystal: boolean;
    }

    let width = window.innerWidth;
    let height = window.innerHeight;
    let flakes: Flake[] = [];
    let rafId = 0;
    let windPhase = 0;

    const initFlakes = () => {
      const count = Math.min(150, Math.max(75, Math.floor((width * height) / 11500)));
      flakes = Array.from({ length: count }, (_, idx) => {
        const roll = Math.random();
        const depth = roll < 0.48 ? 0 : roll < 0.85 ? 1 : 2;
        const r =
          depth === 0
            ? 0.9 + Math.random() * 1.1
            : depth === 1
            ? 1.9 + Math.random() * 2.0
            : 4.5 + Math.random() * 5.2;
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          r,
          speedY:
            depth === 0
              ? 0.36 + Math.random() * 0.45
              : depth === 1
              ? 0.85 + Math.random() * 0.85
              : 1.45 + Math.random() * 1.25,
          speedX: (Math.random() - 0.35) * (depth === 2 ? 0.65 : 0.3),
          alpha:
            depth === 0
              ? 0.34 + Math.random() * 0.26
              : depth === 1
              ? 0.62 + Math.random() * 0.32
              : 0.14 + Math.random() * 0.2,
          phase: Math.random() * Math.PI * 2,
          rot: Math.random() * Math.PI,
          rotSpeed: (Math.random() - 0.5) * 0.015,
          depth,
          warmTint: idx % 5 === 0,
          crystal: depth === 1 && idx % 4 === 0,
        };
      });
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (flakes.length === 0) initFlakes();
    };

    resize();
    window.addEventListener('resize', resize);

    const drawFrame = () => {
      if (document.hidden) {
        if (!prefersReducedMotion) rafId = requestAnimationFrame(drawFrame);
        return;
      }
      ctx.clearRect(0, 0, width, height);
      windPhase += 0.0055;
      const globalWind = Math.sin(windPhase) * 0.26;

      for (const f of flakes) {
        f.phase += 0.016;
        f.rot += f.rotSpeed;
        if (!prefersReducedMotion) {
          f.y += f.speedY;
          f.x +=
            f.speedX +
            globalWind * (f.depth + 0.6) +
            Math.sin(f.phase) * (f.depth === 2 ? 0.55 : 0.28);
        }

        if (f.y > height + 14) {
          f.y = -14;
          f.x = Math.random() * width;
        }
        if (f.x > width + 16) f.x = -16;
        if (f.x < -16) f.x = width + 16;

        ctx.save();
        ctx.globalAlpha = f.alpha;

        const nearWarm = f.y < 160 && f.warmTint;
        const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);

        if (f.depth === 2) {
          grad.addColorStop(
            0,
            nearWarm ? 'rgba(255, 248, 226, 0.94)' : 'rgba(241, 248, 255, 0.9)'
          );
          grad.addColorStop(
            0.48,
            nearWarm ? 'rgba(254, 240, 199, 0.42)' : 'rgba(219, 234, 254, 0.36)'
          );
          grad.addColorStop(1, 'rgba(219, 234, 254, 0)');
        } else {
          grad.addColorStop(0, '#ffffff');
          grad.addColorStop(
            0.55,
            nearWarm ? 'rgba(254, 243, 199, 0.78)' : 'rgba(224, 242, 254, 0.72)'
          );
          grad.addColorStop(1, 'rgba(224, 242, 254, 0)');
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();

        if (f.crystal) {
          ctx.translate(f.x, f.y);
          ctx.rotate(f.rot);
          ctx.strokeStyle = nearWarm ? 'rgba(255,248,220,0.75)' : 'rgba(240,249,255,0.75)';
          ctx.lineWidth = 0.65;
          for (let a = 0; a < 3; a++) {
            ctx.beginPath();
            ctx.moveTo(-f.r * 0.9, 0);
            ctx.lineTo(f.r * 0.9, 0);
            ctx.stroke();
            ctx.rotate(Math.PI / 3);
          }
        }
        ctx.restore();
      }

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();
    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-40 h-full w-full"
    />
  );
};

/**
 * Guirnalda 4K de luces cálidas incandescentes con cable trenzado, casquillo metálico,
 * filamento luminoso y halo volumétrico suave.
 */
export const ChristmasGarlandLights: React.FC = () => {
  const bulbs = [
    { x: 4, y: 11, core: '#fffbeb', glow: '#f59e0b', delay: '0s' },
    { x: 10, y: 18, core: '#fef3c7', glow: '#fbbf24', delay: '0.4s' },
    { x: 16, y: 15, core: '#ffe4e6', glow: '#e11d48', delay: '0.85s' },
    { x: 22, y: 10, core: '#fffbeb', glow: '#f59e0b', delay: '0.2s' },
    { x: 28, y: 18, core: '#ecfdf5', glow: '#10b981', delay: '1.1s' },
    { x: 34, y: 20, core: '#fffbeb', glow: '#fbbf24', delay: '0.55s' },
    { x: 40, y: 12, core: '#fef3c7', glow: '#f59e0b', delay: '0.15s' },
    { x: 46, y: 17, core: '#ffe4e6', glow: '#f43f5e', delay: '0.95s' },
    { x: 52, y: 20, core: '#fffbeb', glow: '#fbbf24', delay: '0.35s' },
    { x: 58, y: 13, core: '#fef3c7', glow: '#f59e0b', delay: '0.7s' },
    { x: 64, y: 17, core: '#ecfdf5', glow: '#10b981', delay: '1.25s' },
    { x: 70, y: 20, core: '#fffbeb', glow: '#fbbf24', delay: '0.5s' },
    { x: 76, y: 12, core: '#ffe4e6', glow: '#e11d48', delay: '0.25s' },
    { x: 82, y: 18, core: '#fffbeb', glow: '#f59e0b', delay: '1.0s' },
    { x: 88, y: 19, core: '#fef3c7', glow: '#fbbf24', delay: '0.45s' },
    { x: 94, y: 13, core: '#fffbeb', glow: '#f59e0b', delay: '0.8s' },
  ];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-10 z-30 h-10 overflow-hidden sm:top-11"
    >
      <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="h-full w-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]">
        <path
          d="M0,4 Q12,24 25,6 Q38,24 50,7 Q62,24 75,6 Q88,24 100,4"
          fill="none"
          stroke="rgba(10, 16, 28, 0.85)"
          strokeWidth="0.75"
        />
        <path
          d="M0,3.8 Q12,23.8 25,5.8 Q38,23.8 50,6.8 Q62,23.8 75,5.8 Q88,23.8 100,3.8"
          fill="none"
          stroke="rgba(226, 232, 240, 0.3)"
          strokeWidth="0.22"
        />
      </svg>
      <div className="absolute inset-0">
        {bulbs.map((b, idx) => (
          <div
            key={idx}
            className="christmas-bulb absolute -translate-x-1/2"
            style={{
              left: `${b.x}%`,
              top: `${b.y - 3}px`,
              animationDelay: b.delay,
            }}
          >
            {/* Metallic dark green/brass socket */}
            <span className="mx-auto block h-1.5 w-1.5 rounded-t-[2px] bg-gradient-to-b from-slate-700 to-slate-950 ring-1 ring-white/20" />
            {/* High-gloss glass incandescent bulb */}
            <span
              className="relative block h-3 w-2.5 rounded-b-full rounded-t-sm"
              style={{
                background: `radial-gradient(circle at 42% 38%, #ffffff 0%, ${b.core} 28%, ${b.glow} 82%)`,
                boxShadow: `0 0 10px 2px ${b.glow}, 0 0 24px 6px rgba(251, 191, 36, 0.32)`,
              }}
            >
              <span className="absolute top-0.5 left-0.5 h-1 w-0.5 rounded-full bg-white/85" />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

/**
 * Nieve volumétrica 4K con sombreado natural, textura cristalina y reflejo de luz lunar/cálida
 * posándose sobre los bordes superiores de tarjetas Liquid Glass y el ecualizador 3D.
 */
export const SnowCap: React.FC<{ className?: string }> = ({ className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const topGrad = `${uid}-snow-top`;
  const rimGrad = `${uid}-snow-rim`;
  const shadowGrad = `${uid}-snow-shadow`;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute -top-0.5 left-0 right-0 z-20 h-5 overflow-hidden ${className}`}
    >
      <svg
        viewBox="0 0 400 28"
        preserveAspectRatio="none"
        className="h-full w-full drop-shadow-[0_4px_8px_rgba(2,6,23,0.62)]"
      >
        <defs>
          <linearGradient id={topGrad} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
            <stop offset="46%" stopColor="#e5f1fc" stopOpacity="0.94" />
            <stop offset="100%" stopColor="#94b8d8" stopOpacity="0.76" />
          </linearGradient>
          <linearGradient id={rimGrad} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="rgba(255,255,255,0.7)" />
            <stop offset="35%" stopColor="rgba(254,243,199,0.9)" />
            <stop offset="70%" stopColor="rgba(255,255,255,0.95)" />
            <stop offset="100%" stopColor="rgba(186,230,253,0.7)" />
          </linearGradient>
          <linearGradient id={shadowGrad} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#475569" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
          </linearGradient>
        </defs>

        <path
          d="M0,12 Q32,23 68,14 T138,18 T212,13 T284,19 T352,13 T400,15 L400,25 Q350,24 284,26 T138,25 T0,22 Z"
          fill={`url(#${shadowGrad})`}
        />

        <path
          d="M0,0 L400,0 L400,12 Q376,17 354,10 Q328,18 296,12 Q264,19 234,11 Q198,18 168,10 Q134,19 102,11 Q68,17 38,11 Q18,15 0,10 Z"
          fill={`url(#${topGrad})`}
        />

        <path
          d="M0,1.2 L400,1.2 L400,5 Q352,8 296,4.5 Q234,7.5 168,4 Q102,7.5 38,4.5 Q18,6 0,4.5 Z"
          fill={`url(#${rimGrad})`}
          opacity="0.82"
        />

        <circle cx="52" cy="6" r="1.05" fill="#ffffff" opacity="0.92" />
        <circle cx="148" cy="7.5" r="0.95" fill="#fef3c7" opacity="0.88" />
        <circle cx="238" cy="5.5" r="1.15" fill="#ffffff" opacity="0.96" />
        <circle cx="326" cy="7" r="0.95" fill="#fef3c7" opacity="0.88" />
        <circle cx="378" cy="6.2" r="0.85" fill="#ffffff" opacity="0.9" />
      </svg>
    </div>
  );
};

/**
 * Escena invernal fotorrealista 4K: aldea alpina navideña para el escenario superior
 * y paisaje panorámico de bosque nevado y cabañas iluminadas para el fondo general.
 */
export const ChristmasVillageScene: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  if (compact) {
    return (
      <div className="relative h-full w-full overflow-hidden bg-[#07111e]">
        <img
          src={christmasVillageStage}
          alt="Aldea navideña realista con árboles iluminados, casitas nevadas y muñeco de nieve"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center contrast-[1.06] saturate-[1.08]"
        />
        <div
          aria-hidden="true"
          className="glass-specular-sheen pointer-events-none absolute inset-0 opacity-45"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070b12]/90 via-transparent to-[#040812]/55"
        />
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#040812]"
    >
      <img
        src={christmasBackdropPanorama}
        alt=""
        referrerPolicy="no-referrer"
        className="h-full w-full object-cover object-center opacity-88 brightness-[0.82] contrast-[1.08] saturate-[1.06]"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#040914]/70 via-[#071120]/42 to-[#050912]/86" />
    </div>
  );
};
