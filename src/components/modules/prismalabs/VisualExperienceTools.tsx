import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Compass,
  Download,
  Maximize2,
  Play,
  Radio,
  Video,
} from 'lucide-react';
import { audioEngine } from '../../../services/audioEngine';
import { getResolvedTrackCover } from '../../../services/colorExtractor';
import { Track } from '../../../types/prismatune';

interface VisualProps {
  liquidGlass: boolean;
  tracks: Track[];
  activeTrack: Track | null;
  isPlaying: boolean;
  onSelectTrack: (track: Track, autoPlay?: boolean) => void;
}

/* ==================== #2 CONCIERTO VIRTUAL 360° ==================== */
export const VirtualConcert360Tool: React.FC<VisualProps> = ({ liquidGlass, isPlaying, activeTrack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef({ active: false, lastX: 0, lastY: 0, yaw: 0, pitch: 0.08 });
  const card = liquidGlass ? 'glass-surface' : 'flat-surface';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const freqBuf = new Uint8Array(64);
    let t = 0;

    const render = () => {
      raf = requestAnimationFrame(render);
      if (document.hidden) return;
      t += 0.025;
      const w = canvas.width;
      const h = canvas.height;
      audioEngine.getFrequencyData(freqBuf);

      let bass = 0;
      let mid = 0;
      let hi = 0;
      for (let i = 0; i < 8; i++) bass += freqBuf[i];
      for (let i = 8; i < 24; i++) mid += freqBuf[i];
      for (let i = 24; i < 48; i++) hi += freqBuf[i];
      bass = isPlaying ? Math.min(1, bass / (8 * 210)) : 0.28 + Math.sin(t * 1.4) * 0.14;
      mid = isPlaying ? Math.min(1, mid / (16 * 200)) : 0.24 + Math.cos(t * 1.8) * 0.12;
      hi = isPlaying ? Math.min(1, hi / (24 * 170)) : 0.2 + Math.sin(t * 2.5) * 0.12;

      const yaw = dragRef.current.yaw;
      const pitch = dragRef.current.pitch;
      const offsetX = Math.sin(yaw) * w * 0.48;
      const horizonY = h * (0.54 + pitch * 0.5);

      // Sky dome
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#070514');
      sky.addColorStop(0.55, `rgba(${Math.round(52 + bass * 90)}, 18, ${Math.round(88 + hi * 95)}, 1)`);
      sky.addColorStop(1, '#09060d');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // 360 starfield
      for (let i = 0; i < 45; i++) {
        const sx = ((i * 97 + offsetX * 0.4) % w + w) % w;
        const sy = ((i * 53) % Math.max(40, horizonY * 0.85));
        ctx.fillStyle = `rgba(255,255,255,${0.3 + 0.5 * Math.sin(t + i)})`;
        ctx.fillRect(sx, sy, 1.8, 1.8);
      }

      // Main stage wrapped in 360 panorama
      const stageX = w * 0.5 + offsetX;
      const stageW = Math.min(w * 0.72, 420);
      const stageH = h * 0.34;

      // LED Wall behind stage
      const ledGrad = ctx.createLinearGradient(stageX - stageW / 2, horizonY - stageH, stageX + stageW / 2, horizonY);
      ledGrad.addColorStop(0, `hsla(${(t * 28) % 360}, 92%, ${38 + bass * 25}%, 0.88)`);
      ledGrad.addColorStop(0.5, `hsla(${(t * 28 + 110) % 360}, 88%, ${35 + mid * 28}%, 0.88)`);
      ledGrad.addColorStop(1, `hsla(${(t * 28 + 220) % 360}, 92%, ${38 + hi * 25}%, 0.88)`);
      ctx.fillStyle = ledGrad;
      ctx.fillRect(stageX - stageW / 2, horizonY - stageH, stageW, stageH * 0.78);

      // Stage equalizers on LED wall
      for (let b = 0; b < 24; b++) {
        const amp = isPlaying ? freqBuf[b] / 255 : 0.25 + 0.45 * Math.abs(Math.sin(t * 2 + b * 0.45));
        const bw = (stageW * 0.88) / 24;
        const bh = amp * stageH * 0.65;
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.fillRect(stageX - stageW * 0.44 + b * bw, horizonY - stageH * 0.22 - bh, bw - 3, bh);
      }

      // Volumetric laser beams
      for (let i = -3; i <= 3; i++) {
        const beamAngle = Math.sin(t * 1.1 + i * 0.7) * 0.45;
        const bx = stageX + i * (stageW / 7);
        const bg = ctx.createLinearGradient(bx, horizonY - stageH, bx + Math.sin(beamAngle) * 260, 0);
        bg.addColorStop(0, `hsla(${(i * 42 + t * 50) % 360}, 100%, 68%, ${0.22 + bass * 0.28})`);
        bg.addColorStop(1, 'transparent');
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(bx - 4, horizonY - stageH);
        ctx.lineTo(bx + 4, horizonY - stageH);
        ctx.lineTo(bx + Math.sin(beamAngle) * 260 + 36, 0);
        ctx.lineTo(bx + Math.sin(beamAngle) * 260 - 36, 0);
        ctx.closePath();
        ctx.fill();
      }

      // Stage floor perspective
      ctx.fillStyle = 'rgba(18, 16, 30, 0.92)';
      ctx.fillRect(0, horizonY - 6, w, h - horizonY + 12);

      // Animated crowd silhouettes bouncing to bass (360° wrap)
      for (let r = 0; r < 3; r++) {
        const count = 30;
        const baseY = horizonY + 36 + r * 36;
        const size = 10 + r * 5;
        for (let i = 0; i < count; i++) {
          const px = ((i * (w / count) + offsetX * (1 + r * 0.22)) % w + w) % w;
          const jump = Math.abs(Math.sin(t * 4.5 + i * 1.3 + r)) * (6 + bass * 18);
          ctx.fillStyle = r === 2 ? '#05040a' : r === 1 ? '#110b22' : '#1b1133';
          ctx.beginPath();
          ctx.arc(px, baseY - jump, size * 0.55, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(px - size * 0.5, baseY - jump + size * 0.3, size, h - baseY + jump);
          // Raised glow phones / hands
          if ((i + r) % 4 === 0) {
            ctx.fillStyle = `rgba(255, 224, 150, ${0.4 + hi * 0.55})`;
            ctx.fillRect(px + size * 0.3, baseY - jump - size * 0.9, 3, 5);
          }
        }
      }

      // HUD badge
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillText(`360° Yaw: ${Math.round(((yaw * 180) / Math.PI) % 360)}°  ·  Arrastra para girar`, 16, 24);
    };

    render();
    return () => cancelAnimationFrame(raf);
  }, [isPlaying]);

  return (
    <div className={`flex flex-col gap-3 rounded-3xl p-4 ${card}`}>
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-semibold text-white">Concierto Virtual 360°</h3>
          <p className="text-[11px] text-slate-300">
            {activeTrack ? `En escenario: ${activeTrack.title}` : 'Arrastra sobre la escena para mirar alrededor del estadio.'}
          </p>
        </div>
        <span className="flex items-center gap-1 rounded-full bg-fuchsia-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-fuchsia-200">
          <Radio className="h-3 w-3" /> En vivo
        </span>
      </div>

      <canvas
        ref={canvasRef}
        width={680}
        height={360}
        onPointerDown={(e) => {
          dragRef.current.active = true;
          dragRef.current.lastX = e.clientX;
          dragRef.current.lastY = e.clientY;
        }}
        onPointerMove={(e) => {
          if (!dragRef.current.active) return;
          const dx = e.clientX - dragRef.current.lastX;
          const dy = e.clientY - dragRef.current.lastY;
          dragRef.current.yaw += dx * 0.008;
          dragRef.current.pitch = Math.max(-0.35, Math.min(0.35, dragRef.current.pitch + dy * 0.004));
          dragRef.current.lastX = e.clientX;
          dragRef.current.lastY = e.clientY;
        }}
        onPointerUp={() => { dragRef.current.active = false; }}
        onPointerLeave={() => { dragRef.current.active = false; }}
        className="h-72 w-full cursor-grab touch-none rounded-2xl border border-white/15 active:cursor-grabbing sm:h-80"
      />
    </div>
  );
};

/* ==================== #5 INSTRUMENTOS EN REALIDAD AUMENTADA (AR) ==================== */
export const ArInstrumentsTool: React.FC<SharedAudioPropsOnly> = ({ liquidGlass }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const [camActive, setCamActive] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const [mode, setMode] = useState<'piano' | 'bateria' | 'guitarra'>('piano');
  const card = liquidGlass ? 'glass-surface' : 'flat-surface';

  const stopCam = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCamActive(false);
  };

  const startCam = async () => {
    setCamError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCamActive(true);
    } catch {
      setCamError('Cámara no disponible o permiso denegado. Puedes tocar igualmente sobre el fondo virtual.');
    }
  };

  useEffect(() => () => {
    stopCam();
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      void audioCtxRef.current.close().catch(() => {});
    }
    audioCtxRef.current = null;
  }, []);

  const getCtx = () => {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
    if (audioCtxRef.current.state === 'suspended') void audioCtxRef.current.resume().catch(() => {});
    return audioCtxRef.current;
  };

  const playNote = (freq: number, wave: OscillatorType = 'triangle', dur = 0.45) => {
    const ctx = getCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  };

  const playDrum = (kind: 'kick' | 'snare' | 'hihat' | 'tom') => {
    const ctx = getCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    if (kind === 'kick') {
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      g.gain.setValueAtTime(0.55, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    } else if (kind === 'tom') {
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.16);
      g.gain.setValueAtTime(0.4, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    } else {
      osc.type = 'square';
      osc.frequency.setValueAtTime(kind === 'hihat' ? 6200 : 1200, now);
      g.gain.setValueAtTime(kind === 'hihat' ? 0.16 : 0.3, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'hihat' ? 0.06 : 0.14));
    }
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  };

  const pianoKeys = [
    { label: 'Do', f: 261.63 },
    { label: 'Re', f: 293.66 },
    { label: 'Mi', f: 329.63 },
    { label: 'Fa', f: 349.23 },
    { label: 'Sol', f: 392.0 },
    { label: 'La', f: 440.0 },
    { label: 'Si', f: 493.88 },
    { label: 'Do+', f: 523.25 },
  ];

  const strings = [
    { label: 'E2', f: 82.41 },
    { label: 'A2', f: 110.0 },
    { label: 'D3', f: 146.83 },
    { label: 'G3', f: 196.0 },
    { label: 'B3', f: 246.94 },
    { label: 'E4', f: 329.63 },
  ];

  return (
    <div className={`flex flex-col gap-3 rounded-3xl p-4 ${card}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-semibold text-white">Instrumentos en Realidad Aumentada</h3>
          <p className="text-[11px] text-slate-300">Usa la cámara real y toca instrumentos flotantes con sonido sintetizado real.</p>
        </div>
        <button
          type="button"
          onClick={camActive ? stopCam : startCam}
          className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
            camActive ? 'bg-rose-500/30 text-rose-100' : 'bg-emerald-500/30 text-emerald-100'
          }`}
        >
          {camActive ? <CameraOff className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5" />}
          <span>{camActive ? 'Apagar cámara' : 'Activar cámara AR'}</span>
        </button>
      </div>

      {camError && <p className="text-xs text-amber-200">{camError}</p>}

      <div className="flex gap-1.5">
        {(['piano', 'bateria', 'guitarra'] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
              mode === m ? 'bg-sky-500/35 text-white' : 'bg-white/10 text-slate-300'
            }`}
          >
            {m}
          </button>
        ))}
      </div>

      <div className="relative h-72 overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-950">
        <video
          ref={videoRef}
          playsInline
          muted
          className={`absolute inset-0 h-full w-full object-cover ${camActive ? 'opacity-100' : 'opacity-0'}`}
        />
        <div className="absolute inset-0 flex items-end justify-center bg-black/20 p-3">
          {mode === 'piano' && (
            <div className="grid w-full max-w-lg grid-cols-8 gap-1">
              {pianoKeys.map((k) => (
                <button
                  key={k.label}
                  type="button"
                  onPointerDown={() => playNote(k.f, 'triangle', 0.55)}
                  className="flex h-28 items-end justify-center rounded-xl border border-white/35 bg-white/80 pb-2 text-[11px] font-bold text-slate-900 backdrop-blur-md active:scale-95 active:bg-rose-200"
                >
                  {k.label}
                </button>
              ))}
            </div>
          )}
          {mode === 'bateria' && (
            <div className="grid w-full max-w-md grid-cols-2 gap-3 pb-4">
              {([
                ['kick', 'Bombo', 'from-rose-500/80 to-red-700/80'],
                ['snare', 'Redoblante', 'from-sky-500/80 to-blue-700/80'],
                ['hihat', 'Hi-Hat', 'from-amber-400/80 to-orange-600/80'],
                ['tom', 'Tom', 'from-purple-500/80 to-indigo-700/80'],
              ] as const).map(([id, label, grad]) => (
                <button
                  key={id}
                  type="button"
                  onPointerDown={() => playDrum(id)}
                  className={`flex h-20 items-center justify-center rounded-full border-2 border-white/40 bg-gradient-to-br ${grad} text-sm font-bold text-white shadow-lg backdrop-blur-md active:scale-90`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {mode === 'guitarra' && (
            <div className="flex w-full max-w-lg flex-col gap-2 pb-4">
              {strings.map((s, idx) => (
                <button
                  key={s.label}
                  type="button"
                  onPointerDown={() => playNote(s.f, 'sawtooth', 0.85)}
                  className="flex items-center gap-3 rounded-full bg-black/35 px-3 py-1.5 backdrop-blur-md active:bg-amber-500/35"
                >
                  <span className="w-6 text-[11px] font-bold text-amber-200">{s.label}</span>
                  <div
                    className="flex-1 rounded-full bg-gradient-to-r from-amber-200 via-yellow-100 to-amber-300"
                    style={{ height: `${Math.max(1.5, 4 - idx * 0.45)}px` }}
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface SharedAudioPropsOnly {
  liquidGlass: boolean;
}

/* ==================== #6 ÁLBUMES TRIDIMENSIONALES ==================== */
export const Albums3DTool: React.FC<VisualProps> = ({ liquidGlass, tracks, activeTrack, onSelectTrack }) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [gyroActive, setGyroActive] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const card = liquidGlass ? 'glass-surface' : 'flat-surface';

  const items = tracks.slice(0, 12);
  const current = items[selectedIdx] || activeTrack;

  const enableGyro = async () => {
    try {
      const doe = DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof doe.requestPermission === 'function') {
        const res = await doe.requestPermission();
        if (res !== 'granted') return;
      }
      setGyroActive(true);
    } catch {
      setGyroActive(false);
    }
  };

  useEffect(() => {
    if (!gyroActive) return;
    const handler = (ev: DeviceOrientationEvent) => {
      const beta = ev.beta ?? 0;
      const gamma = ev.gamma ?? 0;
      setTilt({
        rx: Math.max(-24, Math.min(24, (beta - 35) * -0.55)),
        ry: Math.max(-24, Math.min(24, gamma * 0.65)),
      });
    };
    window.addEventListener('deviceorientation', handler);
    return () => window.removeEventListener('deviceorientation', handler);
  }, [gyroActive]);

  const coverUrl = current ? getResolvedTrackCover(current) : '';

  return (
    <div className={`flex flex-col gap-3 rounded-3xl p-4 ${card}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-semibold text-white">Álbumes Tridimensionales</h3>
          <p className="text-[11px] text-slate-300">Mueve el dedo o activa el giroscopio para inclinar la carátula con relieve 3D.</p>
        </div>
        <button
          type="button"
          onClick={() => (gyroActive ? setGyroActive(false) : void enableGyro())}
          className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
            gyroActive ? 'bg-emerald-500/30 text-emerald-100' : 'bg-white/12 text-white'
          }`}
        >
          <Compass className="h-3.5 w-3.5" />
          <span>{gyroActive ? 'Giroscopio ON' : 'Usar giroscopio'}</span>
        </button>
      </div>

      <div
        className="flex min-h-[280px] items-center justify-center rounded-2xl bg-black/30 py-6"
        style={{ perspective: '1000px' }}
        onPointerMove={(e) => {
          if (gyroActive) return;
          const r = e.currentTarget.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width - 0.5;
          const y = (e.clientY - r.top) / r.height - 0.5;
          setTilt({ rx: -y * 28, ry: x * 28 });
        }}
        onPointerLeave={() => {
          if (!gyroActive) setTilt({ rx: 0, ry: 0 });
        }}
      >
        <div
          className="relative h-56 w-56 rounded-3xl border border-white/30 shadow-[0_32px_70px_rgba(0,0,0,0.75)] transition-transform duration-150 ease-out"
          style={{
            transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateZ(20px)`,
            transformStyle: 'preserve-3d',
            background: coverUrl
              ? `url(${coverUrl}) center/cover`
              : 'linear-gradient(135deg, #f43f5e, #7c3aed 55%, #0ea5e9)',
          }}
        >
          <div
            className="pointer-events-none absolute inset-0 rounded-3xl"
            style={{
              background: `radial-gradient(circle at ${50 + tilt.ry * 1.5}% ${50 - tilt.rx * 1.5}%, rgba(255,255,255,0.42), transparent 55%)`,
            }}
          />
          <div
            className="absolute inset-x-3 bottom-3 rounded-2xl bg-black/55 p-2.5 backdrop-blur-md"
            style={{ transform: 'translateZ(28px)' }}
          >
            <div className="truncate text-sm font-bold text-white">{current?.title || 'Sin pista cargada'}</div>
            <div className="truncate text-[11px] text-slate-300">{current?.artist || 'Carga música local para ver tus carátulas 3D'}</div>
          </div>
        </div>
      </div>

      {items.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {items.map((tr, i) => (
            <button
              key={tr.id}
              type="button"
              onClick={() => {
                setSelectedIdx(i);
                onSelectTrack(tr, true);
              }}
              className={`shrink-0 rounded-xl border px-3 py-1.5 text-[11px] font-semibold ${
                selectedIdx === i ? 'border-rose-400 bg-rose-500/25 text-white' : 'border-white/10 bg-white/6 text-slate-300'
              }`}
            >
              <Play className="mr-1 inline h-3 w-3" />
              {tr.title.slice(0, 18)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

/* ==================== #9 BANDA VIRTUAL ==================== */
export const VirtualBandTool: React.FC<VisualProps> = ({ liquidGlass, isPlaying, activeTrack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const card = liquidGlass ? 'glass-surface' : 'flat-surface';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    const freq = new Uint8Array(64);
    let t = 0;

    const drawMusician = (
      x: number,
      baseY: number,
      color: string,
      label: string,
      energy: number,
      phase: number,
      prop: 'drums' | 'guitar' | 'piano' | 'mic'
    ) => {
      const bob = Math.abs(Math.sin(t * 4.5 + phase)) * (4 + energy * 16);
      const sway = Math.sin(t * 2.4 + phase) * (2 + energy * 8);

      // Spotlight
      const spot = ctx.createRadialGradient(x, baseY - 120, 6, x, baseY - 40, 110);
      spot.addColorStop(0, `${color}55`);
      spot.addColorStop(1, 'transparent');
      ctx.fillStyle = spot;
      ctx.fillRect(x - 110, 0, 220, baseY + 20);

      // Body
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x - 20 + sway * 0.4, baseY - 72 - bob, 40, 56, 12);
      ctx.fill();
      // Head
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(x + sway * 0.6, baseY - 90 - bob, 16, 0, Math.PI * 2);
      ctx.fill();
      // Glasses / visor
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x - 11 + sway * 0.6, baseY - 94 - bob, 22, 6);

      // Instrument prop
      ctx.fillStyle = '#e2e8f0';
      if (prop === 'drums') {
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.arc(x, baseY - 22, 26 + energy * 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(x - 26, baseY - 46 - bob * 0.6, 52, 4);
      } else if (prop === 'guitar') {
        ctx.save();
        ctx.translate(x + sway * 0.4, baseY - 44 - bob);
        ctx.rotate(-0.35 + Math.sin(t * 5) * 0.12 * energy);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-26, -6, 56, 10);
        ctx.restore();
      } else if (prop === 'piano') {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(x - 38, baseY - 42, 76, 18);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(x - 34, baseY - 40, 68, 8);
      } else {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(x + 12, baseY - 82 - bob * 0.5, 4, 48);
        ctx.beginPath();
        ctx.arc(x + 14, baseY - 86 - bob * 0.5, 6 + energy * 2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x, baseY + 18);
    };

    const draw = () => {
      raf = requestAnimationFrame(draw);
      if (document.hidden) return;
      t += 0.03;
      audioEngine.getFrequencyData(freq);
      const avg = (s: number, e: number) => {
        let sum = 0;
        for (let i = s; i < e; i++) sum += freq[i];
        return isPlaying ? Math.min(1, sum / ((e - s) * 200)) : 0.28 + 0.18 * Math.sin(t * 2 + s);
      };
      const bass = avg(0, 8);
      const mid = avg(8, 24);
      const hi = avg(24, 44);

      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#090714';
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(0, h - 54, w, 54);

      drawMusician(w * 0.16, h - 42, '#f43f5e', 'Baterista', bass, 0, 'drums');
      drawMusician(w * 0.39, h - 42, '#38bdf8', 'Guitarrista', mid, 1.4, 'guitar');
      drawMusician(w * 0.62, h - 42, '#a855f7', 'Pianista', hi, 2.7, 'piano');
      drawMusician(w * 0.84, h - 42, '#fbbf24', 'Cantante', (mid + hi) * 0.5, 4, 'mic');
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [isPlaying]);

  return (
    <div className={`flex flex-col gap-3 rounded-3xl p-4 ${card}`}>
      <div>
        <h3 className="font-display text-base font-semibold text-white">Banda Virtual Sincronizada</h3>
        <p className="text-[11px] text-slate-300">
          {activeTrack ? `Tocando: ${activeTrack.title}` : 'Reacciona a graves (batería), medios (guitarra) y agudos (piano y voz).'}
        </p>
      </div>
      <canvas ref={canvasRef} width={660} height={270} className="h-64 w-full rounded-2xl border border-white/15" />
    </div>
  );
};

/* ==================== #11 GENERADOR DE VIDEOCLIPS ==================== */
type ClipTheme = 'ondas' | 'particulas' | 'paisajes' | 'neon' | 'fuego' | 'lluvia';

export const VideoClipGeneratorTool: React.FC<VisualProps> = ({ liquidGlass, isPlaying, activeTrack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const [theme, setTheme] = useState<ClipTheme>('neon');
  const [recording, setRecording] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const card = liquidGlass ? 'glass-surface' : 'flat-surface';

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    let t = 0;
    const freq = new Uint8Array(64);
    const drops = Array.from({ length: 65 }, (_, i) => ({
      x: (i * 17) % 640,
      y: (i * 29) % 360,
      sp: 3 + (i % 6),
    }));

    const render = () => {
      raf = requestAnimationFrame(render);
      if (document.hidden) return;
      t += 0.03;
      audioEngine.getFrequencyData(freq);
      const energy = isPlaying
        ? freq.slice(0, 16).reduce((a, b) => a + b, 0) / (16 * 220)
        : 0.35 + Math.sin(t * 2) * 0.15;

      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = theme === 'fuego' ? 'rgba(22,6,4,0.28)' : 'rgba(6,8,18,0.25)';
      ctx.fillRect(0, 0, w, h);

      if (theme === 'ondas' || theme === 'neon') {
        for (let k = 0; k < 3; k++) {
          ctx.beginPath();
          ctx.strokeStyle = theme === 'neon'
            ? `hsl(${(t * 40 + k * 90) % 360}, 95%, 62%)`
            : `rgba(56,189,248,${0.4 + k * 0.25})`;
          ctx.lineWidth = 3;
          for (let x = 0; x <= w; x += 12) {
            const idx = Math.floor((x / w) * 40);
            const f = isPlaying ? freq[idx] / 255 : Math.sin(t * 2 + x * 0.02 + k);
            const y = h / 2 + Math.sin(x * 0.015 + t * (2 + k)) * (38 + f * 75);
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      } else if (theme === 'particulas' || theme === 'fuego') {
        for (const d of drops) {
          d.y -= (theme === 'fuego' ? d.sp * 1.4 : d.sp * 0.6) * (0.7 + energy);
          d.x += Math.sin(t + d.y * 0.03) * 1.5;
          if (d.y < 0) d.y = h;
          ctx.fillStyle = theme === 'fuego'
            ? `hsla(${15 + (d.y / h) * 35}, 100%, 58%, 0.82)`
            : `hsla(${(t * 50 + d.x) % 360}, 90%, 68%, 0.8)`;
          ctx.beginPath();
          ctx.arc(d.x, d.y, 2 + energy * 6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (theme === 'lluvia') {
        ctx.strokeStyle = 'rgba(147,197,253,0.75)';
        ctx.lineWidth = 1.6;
        for (const d of drops) {
          d.y += d.sp * (2 + energy * 2);
          if (d.y > h) d.y = 0;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y);
          ctx.lineTo(d.x - 4, d.y + 18);
          ctx.stroke();
        }
      } else {
        // Paisajes aurora synthwave
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#1e1b4b');
        g.addColorStop(0.6, '#be185d');
        g.addColorStop(1, '#090710');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(w / 2, h * 0.56, 56 + energy * 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#090710';
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 64) {
          ctx.lineTo(x, h * 0.68 - Math.abs(Math.sin(x * 0.01 + t * 0.3)) * 65);
        }
        ctx.lineTo(w, h);
        ctx.fill();
      }

      if (activeTrack) {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = '700 18px system-ui, sans-serif';
        ctx.fillText(activeTrack.title, 20, h - 22);
      }
    };
    render();
    return () => cancelAnimationFrame(raf);
  }, [theme, isPlaying, activeTrack]);

  const videoUrlRef = useRef<string | null>(null);
  videoUrlRef.current = videoUrl;

  useEffect(() => {
    return () => {
      try {
        if (recorderRef.current && recorderRef.current.state !== 'inactive') {
          recorderRef.current.stop();
        }
      } catch {
        // ignore
      }
      if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current);
    };
  }, []);

  const toggleRecord = () => {
    if (recording) {
      recorderRef.current?.stop();
      setRecording(false);
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas || typeof MediaRecorder === 'undefined' || !('captureStream' in canvas)) {
      return;
    }
    try {
      chunksRef.current = [];
      const stream = canvas.captureStream(30);
      const preferredTypes = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'];
      const mimeType =
        typeof MediaRecorder.isTypeSupported === 'function'
          ? preferredTypes.find((t) => MediaRecorder.isTypeSupported(t))
          : undefined;
      const rec = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blobType = mimeType?.split(';')[0] || 'video/webm';
        const blob = new Blob(chunksRef.current, { type: blobType });
        setVideoUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });
      };
      rec.start();
      recorderRef.current = rec;
      setRecording(true);
    } catch {
      setRecording(false);
    }
  };

  return (
    <div className={`flex flex-col gap-3 rounded-3xl p-4 ${card}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-semibold text-white">Generador de Videoclips</h3>
          <p className="text-[11px] text-slate-300">Visuales musicales animados a 60 fps con grabación y descarga WebM.</p>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => canvasRef.current?.requestFullscreen?.().catch(() => {})}
            className="rounded-full bg-white/12 p-2 text-white hover:bg-white/20"
            title="Pantalla completa"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={toggleRecord}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
              recording ? 'bg-rose-500 text-white' : 'bg-fuchsia-500/30 text-fuchsia-100'
            }`}
          >
            <Video className="h-3.5 w-3.5" />
            <span>{recording ? 'Detener grabación' : 'Grabar video'}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(['ondas', 'particulas', 'paisajes', 'neon', 'fuego', 'lluvia'] as ClipTheme[]).map((th) => (
          <button
            key={th}
            type="button"
            onClick={() => setTheme(th)}
            className={`rounded-full px-3 py-1 text-[11px] font-semibold capitalize ${
              theme === th ? 'bg-sky-500/35 text-white' : 'bg-white/10 text-slate-300'
            }`}
          >
            {th}
          </button>
        ))}
      </div>

      <canvas ref={canvasRef} width={640} height={340} className="h-64 w-full rounded-2xl border border-white/15 bg-black" />

      {videoUrl && (
        <a
          href={videoUrl}
          download="PrismaLabs-Videoclip.webm"
          className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-500/25 px-4 py-2.5 text-xs font-semibold text-emerald-100"
        >
          <Download className="h-4 w-4" /> Descargar videoclip (.webm)
        </a>
      )}
    </div>
  );
};
