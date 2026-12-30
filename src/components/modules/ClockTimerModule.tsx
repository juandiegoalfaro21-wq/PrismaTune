import React, { useEffect, useRef, useState } from 'react';
import { BellRing, Clock, Flag, Pause, Play, RotateCcw, Timer } from 'lucide-react';

interface ClockTimerModuleProps {
  liquidGlass: boolean;
}

function formatSwMs(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const centis = Math.floor((ms % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

function formatCdSec(total: number): string {
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function playChimeTone() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const notes = [880, 1174.66, 1318.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = ctx.currentTime + idx * 0.14;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1500);
  } catch {
    // ignore
  }
}

export const ClockTimerModule: React.FC<ClockTimerModuleProps> = ({ liquidGlass }) => {
  const [tab, setTab] = useState<'clock' | 'stopwatch' | 'timer'>('clock');
  const [now, setNow] = useState(() => new Date());

  // Stopwatch
  const [swRunning, setSwRunning] = useState(false);
  const [swMs, setSwMs] = useState(0);
  const [laps, setLaps] = useState<number[]>([]);
  const swStartRef = useRef<number>(0);

  // Countdown timer
  const [cdTotalSec, setCdTotalSec] = useState(300);
  const [cdRemaining, setCdRemaining] = useState(300);
  const [cdRunning, setCdRunning] = useState(false);
  const [cdFinished, setCdFinished] = useState(false);

  const surface = liquidGlass ? 'glass-surface-subtle' : 'flat-surface-subtle';
  const card = liquidGlass ? 'glass-surface' : 'flat-surface';

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!swRunning) return;
    swStartRef.current = performance.now() - swMs;
    let raf = 0;
    const tick = () => {
      if (!document.hidden) {
        setSwMs(performance.now() - swStartRef.current);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [swRunning]);

  useEffect(() => {
    if (!cdRunning) return;
    const timer = window.setInterval(() => {
      setCdRemaining((prev) => {
        if (prev <= 1) {
          setCdRunning(false);
          setCdFinished(true);
          playChimeTone();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cdRunning]);

  const setTimerPreset = (sec: number) => {
    setCdRunning(false);
    setCdFinished(false);
    setCdTotalSec(sec);
    setCdRemaining(sec);
  };

  return (
    <div className="flex flex-1 flex-col gap-3 px-4 py-3">
      <div>
        <h2 className="font-display text-xl font-semibold text-white">Reloj y Temporizador</h2>
        <p className="text-xs text-slate-400">
          Hora local, cronómetro con vueltas y temporizador con alarma sonora
        </p>
      </div>

      <div className={`grid grid-cols-3 gap-1 rounded-xl p-1 ${surface}`}>
        {(
          [
            { id: 'clock', label: 'Reloj' },
            { id: 'stopwatch', label: 'Cronómetro' },
            { id: 'timer', label: 'Temporizador' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`press-spring min-h-[38px] rounded-lg text-xs font-semibold transition-all duration-200 ${
              tab === item.id ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'clock' && (
        <div key="clock" className="anim-tab-enter flex flex-col gap-3">
          <div className={`flex flex-col items-center justify-center rounded-3xl p-6 text-center ${card}`}>
            <Clock className="mb-2 h-6 w-6 text-rose-300" />
            <div className="font-mono-tabular text-4xl font-bold tracking-tight text-white sm:text-5xl">
              {now.toLocaleTimeString('es-ES', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
              })}
            </div>
            <div className="mt-2 text-xs capitalize text-slate-300">
              {now.toLocaleDateString('es-ES', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {[
              { city: 'UTC Global', tz: 'UTC' },
              { city: 'Nueva York', tz: 'America/New_York' },
              { city: 'Madrid', tz: 'Europe/Madrid' },
              { city: 'Tokio', tz: 'Asia/Tokyo' },
            ].map((zone) => (
              <div key={zone.city} className={`rounded-2xl p-3.5 ${surface}`}>
                <div className="text-xs text-slate-400">{zone.city}</div>
                <div className="mt-1 font-mono-tabular text-lg font-semibold text-white">
                  {now.toLocaleTimeString('es-ES', {
                    timeZone: zone.tz,
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'stopwatch' && (
        <div key="stopwatch" className="anim-tab-enter flex flex-1 flex-col gap-3">
          <div className={`flex flex-col items-center rounded-3xl p-6 ${card}`}>
            <div className="font-mono-tabular text-4xl font-bold text-white sm:text-5xl">
              {formatSwMs(swMs)}
            </div>
            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  if (swRunning) setLaps((l) => [swMs, ...l]);
                  else {
                    setSwMs(0);
                    setLaps([]);
                  }
                }}
                className={`press-spring flex min-h-[42px] items-center gap-1.5 rounded-2xl px-4 text-xs font-semibold text-slate-200 ${surface}`}
              >
                {swRunning ? <Flag className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />}
                <span>{swRunning ? 'Vuelta' : 'Reiniciar'}</span>
              </button>
              <button
                type="button"
                onClick={() => setSwRunning((r) => !r)}
                className="press-spring flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-rose-600 px-6 text-xs font-semibold text-white hover:bg-rose-500"
              >
                {swRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span>{swRunning ? 'Pausar' : 'Iniciar'}</span>
              </button>
            </div>
          </div>

          {laps.length > 0 && (
            <div className={`anim-popover-enter flex flex-col gap-1.5 rounded-2xl p-3 ${surface}`}>
              <div className="text-xs font-semibold text-slate-300">Vueltas ({laps.length})</div>
              {laps.map((lapMs, idx) => (
                <div
                  key={`${lapMs}-${idx}`}
                  className="flex items-center justify-between rounded-xl bg-white/5 px-3 py-2 font-mono-tabular text-xs"
                >
                  <span className="text-slate-400">Vuelta #{laps.length - idx}</span>
                  <span className="font-semibold text-white">{formatSwMs(lapMs)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'timer' && (
        <div key="timer" className="anim-tab-enter flex flex-1 flex-col gap-3">
          <div className={`flex flex-col items-center rounded-3xl p-6 text-center ${card}`}>
            <Timer className="mb-2 h-6 w-6 text-sky-300" />
            <div className="font-mono-tabular text-4xl font-bold text-white sm:text-5xl">
              {formatCdSec(cdRemaining)}
            </div>
            {cdFinished && (
              <div className="anim-popover-enter mt-2 flex items-center gap-1.5 rounded-xl bg-rose-600/30 px-3 py-1 text-xs font-semibold text-rose-200">
                <BellRing className="h-4 w-4" />
                <span>Tiempo completado</span>
              </div>
            )}

            <div className="mt-4 flex flex-wrap justify-center gap-1.5">
              {[
                { label: '1 min', sec: 60 },
                { label: '5 min', sec: 300 },
                { label: '15 min', sec: 900 },
                { label: '25 min', sec: 1500 },
              ].map((p) => (
                <button
                  key={p.sec}
                  type="button"
                  onClick={() => setTimerPreset(p.sec)}
                  className={`press-spring min-h-[34px] rounded-xl px-3 text-xs font-medium transition-colors duration-200 ${
                    cdTotalSec === p.sec ? 'bg-sky-600 text-white' : `${surface} text-slate-300`
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="mt-4 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setTimerPreset(cdTotalSec)}
                className={`press-spring flex min-h-[42px] items-center gap-1.5 rounded-2xl px-4 text-xs font-semibold text-slate-200 ${surface}`}
              >
                <RotateCcw className="h-4 w-4" />
                <span>Reiniciar</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setCdFinished(false);
                  if (cdRemaining === 0) setCdRemaining(cdTotalSec);
                  setCdRunning((r) => !r);
                }}
                className="press-spring flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-rose-600 px-6 text-xs font-semibold text-white hover:bg-rose-500"
              >
                {cdRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                <span>{cdRunning ? 'Pausar' : 'Iniciar'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
