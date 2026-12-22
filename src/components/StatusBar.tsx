import React, { useState } from 'react';
import {
  Battery,
  Bluetooth,
  Headphones,
  Home,
  Lock,
  Maximize2,
  Minimize2,
  Snowflake,
  TreePine,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import { AppModuleId, BluetoothDevice } from '../types/prismatune';

interface StatusBarProps {
  timeStr: string;
  isOnline: boolean;
  batteryLevel: number | null;
  isCharging: boolean;
  connectedBt: BluetoothDevice | null;
  activeModule: AppModuleId;
  liquidGlass: boolean;
  christmasMode: boolean;
  christmasSeasonActive?: boolean;
  isFullscreen: boolean;
  internalVolume: number;
  internalMuted: boolean;
  onChangeInternalVolume: (next: number) => void;
  onToggleInternalMute: () => void;
  onToggleChristmas: () => void;
  onGoHome: () => void;
  onOpenBluetooth: () => void;
  onToggleFullscreen: () => void;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  timeStr,
  isOnline,
  batteryLevel,
  isCharging,
  connectedBt,
  activeModule,
  liquidGlass,
  christmasMode,
  christmasSeasonActive = true,
  isFullscreen,
  internalVolume,
  internalMuted,
  onChangeInternalVolume,
  onToggleInternalMute,
  onToggleChristmas,
  onGoHome,
  onOpenBluetooth,
  onToggleFullscreen,
}) => {
  const [showVolPopover, setShowVolPopover] = useState(false);
  const volPercent = internalMuted ? 0 : Math.round(internalVolume * 100);

  return (
    <header
      className={`relative z-30 flex h-10 shrink-0 items-center justify-between px-4 transition-colors sm:h-11 ${
        christmasMode
          ? liquidGlass
            ? 'border-b border-sky-200/35 bg-[#071322]/78 shadow-[0_8px_24px_-8px_rgba(2,6,23,0.75)] backdrop-blur-2xl'
            : 'border-b border-emerald-700/50 bg-[#0d1920]'
          : liquidGlass
          ? 'border-b border-white/15 bg-black/45 shadow-[inset_0_-1px_0_rgba(255,255,255,0.06),0_8px_24px_-8px_rgba(0,0,0,0.65)] backdrop-blur-2xl'
          : 'border-b border-slate-800 bg-[#111319]'
      }`}
    >
      {/* Left: Time + Quick Home Return */}
      <div className="flex items-center gap-2">
        <span className="font-mono-tabular text-sm font-semibold tracking-tight text-white">
          {timeStr}
        </span>
        {activeModule !== 'home' && (
          <button
            type="button"
            onClick={onGoHome}
            aria-label="Volver al inicio de PrismaTune"
            className="press-spring flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-rose-300 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-rose-400"
          >
            <Home className="h-3.5 w-3.5" />
            <span className="whitespace-nowrap">PrismaTune</span>
          </button>
        )}
      </div>

      {/* Right: Christmas Mode + Internal App Volume + Bluetooth + WiFi + Fullscreen + Battery */}
      <div className="flex items-center gap-1.5 text-xs text-slate-200 sm:gap-2">
        <button
          type="button"
          onClick={onToggleChristmas}
          aria-pressed={christmasMode}
          aria-disabled={!christmasSeasonActive || undefined}
          title={
            !christmasSeasonActive
              ? 'Modo Navideño bloqueado: solo disponible del 1 al 25 de diciembre'
              : christmasMode
              ? 'Desactivar Modo Navideño'
              : 'Activar Modo Navideño'
          }
          className={`press-spring flex min-h-[34px] items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-semibold ${
            !christmasSeasonActive
              ? 'cursor-not-allowed border border-white/10 bg-white/[0.04] text-slate-400 hover:border-amber-300/30 hover:text-amber-200'
              : christmasMode
              ? 'border border-sky-200/45 bg-gradient-to-r from-emerald-600/80 via-rose-600/75 to-sky-600/70 text-white shadow-[0_0_12px_rgba(125,211,252,0.35)]'
              : 'bg-white/5 text-slate-300 hover:bg-white/12 hover:text-white'
          }`}
        >
          {!christmasSeasonActive ? (
            <Lock className="h-3.5 w-3.5 text-amber-300/85" />
          ) : christmasMode ? (
            <TreePine className="h-3.5 w-3.5 text-amber-200" />
          ) : (
            <Snowflake className="h-3.5 w-3.5 text-sky-300" />
          )}
          <span className="hidden sm:inline">
            {!christmasSeasonActive ? 'Navidad' : christmasMode ? 'Navidad ON' : 'Navidad'}
          </span>
        </button>

        {/* Internal Volume Trigger */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowVolPopover((v) => !v)}
            title="Volumen interno de PrismaTune (independiente del teléfono)"
            aria-label="Control de volumen interno"
            className={`press-spring flex min-h-[36px] items-center gap-1 rounded-lg px-2 py-1 font-mono-tabular hover:bg-white/10 ${
              showVolPopover ? 'bg-white/15 text-rose-300' : 'text-slate-100'
            }`}
          >
            {internalMuted || internalVolume === 0 ? (
              <VolumeX className="h-3.5 w-3.5 text-rose-400" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-rose-300" />
            )}
            <span>{volPercent}%</span>
          </button>

          {showVolPopover && (
            <div
              className={`anim-popover-enter origin-top-right absolute right-0 top-11 z-40 w-64 rounded-2xl p-3.5 ${
                liquidGlass ? 'glass-surface' : 'flat-surface'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-white">Volumen interno</div>
                  <div className="text-[10px] text-slate-400">
                    Independiente del volumen del teléfono
                  </div>
                </div>
                <span className="font-mono-tabular text-xs font-semibold text-rose-300">
                  {volPercent}%
                </span>
              </div>

              <div className="mt-2.5 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onToggleInternalMute}
                  aria-label={internalMuted ? 'Activar sonido interno' : 'Silenciar app'}
                  className="press-spring flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
                >
                  {internalMuted || internalVolume === 0 ? (
                    <VolumeX className="h-4 w-4 text-rose-300" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={125}
                  value={Math.round(internalVolume * 100)}
                  onChange={(e) => onChangeInternalVolume(Number(e.target.value) / 100)}
                  aria-label="Deslizador de volumen interno"
                  className="w-full accent-rose-500"
                />
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenBluetooth}
          title={
            connectedBt
              ? `${connectedBt.name}${
                  connectedBt.battery !== null ? ` (${connectedBt.battery}% batería)` : ' (Conectado)'
                }`
              : 'Sin audífonos Bluetooth conectados'
          }
          className="press-spring flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 py-1 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-rose-400"
        >
          {connectedBt ? (
            <>
              <Headphones className="h-3.5 w-3.5 text-rose-300" />
              <span className="max-w-[84px] truncate font-medium text-slate-100">
                {connectedBt.name}
              </span>
              {connectedBt.battery !== null && (
                <>
                  <span className="hidden text-slate-400 sm:inline" aria-hidden="true">
                    ·
                  </span>
                  <span className="hidden font-mono-tabular text-slate-300 sm:inline">
                    {connectedBt.battery}%
                  </span>
                </>
              )}
            </>
          ) : (
            <>
              <Bluetooth className="h-3.5 w-3.5 text-slate-400" />
              <span className="hidden text-slate-400 sm:inline">BT Off</span>
            </>
          )}
        </button>

        <span
          className="flex items-center gap-1 text-slate-200"
          title={isOnline ? 'Wi-Fi conectado' : 'Sin conexión (Modo local)'}
        >
          {isOnline ? (
            <Wifi className="h-3.5 w-3.5 text-slate-100" />
          ) : (
            <WifiOff className="h-3.5 w-3.5 text-amber-400" />
          )}
        </span>

        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Modo pantalla completa'}
          className="press-spring hidden min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 sm:flex"
        >
          {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
        </button>

        {batteryLevel === null ? (
          <div
            className="flex items-center gap-1 font-mono-tabular text-slate-400"
            title="Batería real no disponible en este dispositivo o navegador"
            aria-label="Batería no disponible"
          >
            <Battery className="h-4 w-4 text-slate-500" />
            <span className="text-[11px]">N/D</span>
          </div>
        ) : (
          (() => {
            const isLow = batteryLevel <= 20;
            const isMedium = batteryLevel > 20 && batteryLevel < 50;
            const isFull = batteryLevel === 100;
            const fillColor = isCharging
              ? 'bg-emerald-400'
              : isLow
              ? 'bg-rose-500'
              : isMedium
              ? 'bg-amber-400'
              : 'bg-emerald-400';
            const textColor = isCharging
              ? 'text-emerald-300'
              : isLow
              ? 'text-rose-400'
              : isMedium
              ? 'text-amber-300'
              : 'text-emerald-300';
            const borderColor = isCharging
              ? 'border-emerald-300/75'
              : isLow
              ? 'border-rose-400/80'
              : isMedium
              ? 'border-amber-300/75'
              : 'border-emerald-300/70';
            const statusText = isCharging
              ? isFull
                ? 'Carga completa'
                : 'Cargando'
              : isFull
              ? 'Llena'
              : isLow
              ? 'Batería baja'
              : 'En uso';
            const fillWidth = Math.max(6, Math.min(100, batteryLevel));

            return (
              <div
                className={`flex items-center gap-1.5 font-mono-tabular ${textColor}`}
                title={`Batería: ${batteryLevel}% (${statusText})`}
                aria-label={`Batería ${batteryLevel}% ${statusText}`}
              >
                <div className="relative flex items-center" aria-hidden="true">
                  <div
                    className={`relative flex h-3.5 w-6 items-center rounded-[4px] border p-[1.5px] ${borderColor}`}
                  >
                    <div
                      className={`h-full rounded-[2px] transition-[width,background-color] duration-300 ${fillColor}`}
                      style={{ width: `${fillWidth}%` }}
                    />
                    {isCharging && (
                      <Zap
                        className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 fill-white text-slate-950 drop-shadow-[0_0_2px_rgba(0,0,0,0.9)]"
                      />
                    )}
                  </div>
                  <div
                    className={`ml-[1px] h-1.5 w-[2px] rounded-r-full ${
                      isCharging
                        ? 'bg-emerald-300/80'
                        : isLow
                        ? 'bg-rose-400/80'
                        : isMedium
                        ? 'bg-amber-300/80'
                        : 'bg-emerald-300/75'
                    }`}
                  />
                </div>
                <span className="text-xs font-semibold text-slate-100">{batteryLevel}%</span>
              </div>
            );
          })()
        )}
      </div>
    </header>
  );
};
