import React, { useEffect, useState } from 'react';
import { Compass, Flashlight, Sun } from 'lucide-react';

interface CompassTorchModuleProps {
  liquidGlass: boolean;
}

function getCardinal(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  return dirs[Math.round(deg / 45) % 8];
}

export const CompassTorchModule: React.FC<CompassTorchModuleProps> = ({ liquidGlass }) => {
  const [heading, setHeading] = useState<number>(0);
  const [sensorActive, setSensorActive] = useState(false);
  const [torchMode, setTorchMode] = useState<'off' | 'white' | 'warm' | 'sos'>('off');
  const [sosBlink, setSosBlink] = useState(true);

  const surface = liquidGlass ? 'glass-surface-subtle' : 'flat-surface-subtle';
  const card = liquidGlass ? 'glass-surface' : 'flat-surface';

  useEffect(() => {
    const onOrient = (e: DeviceOrientationEvent) => {
      const webkitHeading = (e as DeviceOrientationEvent & { webkitCompassHeading?: number })
        .webkitCompassHeading;
      if (typeof webkitHeading === 'number') {
        setHeading(Math.round(webkitHeading));
        setSensorActive(true);
      } else if (typeof e.alpha === 'number') {
        setHeading(Math.round((360 - e.alpha) % 360));
        setSensorActive(true);
      }
    };
    window.addEventListener('deviceorientation', onOrient);
    return () => window.removeEventListener('deviceorientation', onOrient);
  }, []);

  useEffect(() => {
    if (torchMode !== 'sos') {
      setSosBlink(true);
      return;
    }
    const timer = window.setInterval(() => setSosBlink((b) => !b), 280);
    return () => window.clearInterval(timer);
  }, [torchMode]);

  const requestSensorPermission = async () => {
    const DevOrient = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (DevOrient.requestPermission) {
      try {
        await DevOrient.requestPermission();
      } catch {
        // ignore
      }
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-3 px-4 py-3">
      <div>
        <h2 className="font-display text-xl font-semibold text-white">Brújula y Linterna</h2>
        <p className="text-xs text-slate-400">
          Orientación magnética del dispositivo y luz de pantalla multifunción
        </p>
      </div>

      {/* Compass Card */}
      <div className={`flex flex-col items-center gap-3 rounded-3xl p-5 ${card}`}>
        <div className="relative flex h-44 w-44 items-center justify-center rounded-full border border-white/20 bg-black/35">
          <span className="absolute top-2 text-[11px] font-bold text-rose-400">N</span>
          <span className="absolute bottom-2 text-[11px] font-bold text-slate-400">S</span>
          <span className="absolute left-3 text-[11px] font-bold text-slate-400">O</span>
          <span className="absolute right-3 text-[11px] font-bold text-slate-400">E</span>

          <div
            className="transition-transform duration-200"
            style={{ transform: `rotate(${-heading}deg)` }}
          >
            <Compass className="h-16 w-16 text-rose-300" />
          </div>
        </div>

        <div className="text-center">
          <div className="font-mono-tabular text-2xl font-bold text-white">
            {heading}° {getCardinal(heading)}
          </div>
          <div className="text-xs text-slate-400">
            {sensorActive ? 'Sensor activo en tiempo real' : 'Ajuste manual o calibra el sensor'}
          </div>
        </div>

        {!sensorActive && (
          <div className="flex w-full flex-col gap-2">
            <input
              type="range"
              min={0}
              max={359}
              value={heading}
              onChange={(e) => setHeading(Number(e.target.value))}
              aria-label="Simular ángulo de brújula"
              className="w-full accent-rose-500"
            />
            <button
              type="button"
              onClick={requestSensorPermission}
              className={`min-h-[36px] rounded-xl px-3 text-xs font-medium text-slate-200 ${surface}`}
            >
              Activar sensor de orientación
            </button>
          </div>
        )}
      </div>

      {/* Screen Torch Panel */}
      <div className={`flex flex-col gap-3 rounded-3xl p-4 ${surface}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Flashlight className="h-4 w-4 text-amber-300" />
            <span>Linterna de Pantalla</span>
          </div>
          {torchMode !== 'off' && (
            <button
              type="button"
              onClick={() => setTorchMode('off')}
              className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white"
            >
              Apagar
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { id: 'white', label: 'Luz Blanca' },
              { id: 'warm', label: 'Luz Cálida' },
              { id: 'sos', label: 'S.O.S' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setTorchMode((prev) => (prev === m.id ? 'off' : m.id))}
              className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition ${
                torchMode === m.id
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>{m.label}</span>
            </button>
          ))}
        </div>

        {torchMode !== 'off' && (
          <div
            onClick={() => setTorchMode('off')}
            className={`fixed inset-0 z-50 flex flex-col items-center justify-end p-8 transition-colors ${
              torchMode === 'white'
                ? 'bg-white text-slate-900'
                : torchMode === 'warm'
                ? 'bg-amber-200 text-amber-950'
                : sosBlink
                ? 'bg-rose-500 text-white'
                : 'bg-black text-white'
            }`}
          >
            <button
              type="button"
              onClick={() => setTorchMode('off')}
              className="rounded-2xl bg-black/80 px-6 py-3 text-sm font-semibold text-white shadow-xl"
            >
              Toca para apagar linterna
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
