import React from 'react';
import {
  Battery,
  Disc3,
  Minus,
  Pause,
  Play,
  Plus,
  SkipBack,
  SkipForward,
  Volume2,
  X,
  Zap,
} from 'lucide-react';
import { getResolvedTrackCover } from '../../services/colorExtractor';
import { Track } from '../../types/prismatune';

interface CarModeModuleProps {
  track: Track | null;
  isPlaying: boolean;
  timeStr: string;
  batteryLevel: number | null;
  isCharging: boolean;
  internalVolume: number;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onChangeInternalVolume: (v: number) => void;
  onExit: () => void;
}

export const CarModeModule: React.FC<CarModeModuleProps> = ({
  track,
  isPlaying,
  timeStr,
  batteryLevel,
  isCharging,
  internalVolume,
  onTogglePlay,
  onPrev,
  onNext,
  onChangeInternalVolume,
  onExit,
}) => {
  const volPct = Math.round(internalVolume * 100);

  return (
    <div className="flex min-h-[72vh] flex-col justify-between gap-6 rounded-[36px] border border-white/20 bg-black/75 p-5 text-white shadow-2xl backdrop-blur-2xl sm:p-7">
      {/* Top huge readable clock & battery */}
      <div className="flex items-center justify-between gap-3">
        <div className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
          {timeStr}
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 rounded-full bg-white/12 px-3.5 py-1.5 font-mono-tabular text-sm font-bold">
            {isCharging ? (
              <Zap className="h-4 w-4 fill-emerald-300 text-emerald-300" />
            ) : (
              <Battery className="h-4 w-4 text-white/85" />
            )}
            {batteryLevel !== null ? `${batteryLevel}%` : 'N/D'}
          </span>
          <button
            type="button"
            onClick={onExit}
            aria-label="Salir de Modo Coche"
            className="press-spring flex h-12 items-center gap-1.5 rounded-full bg-rose-500/85 px-4 text-sm font-bold text-white hover:bg-rose-500"
          >
            <X className="h-5 w-5" />
            <span>Salir</span>
          </button>
        </div>
      </div>

      {/* Big Cover & High-Contrast Track Text */}
      <div className="flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
        {track ? (
          <img
            src={getResolvedTrackCover(track)}
            alt={track.title}
            className="h-40 w-40 shrink-0 rounded-[28px] border-2 border-white/30 bg-white/10 object-cover shadow-2xl sm:h-48 sm:w-48"
          />
        ) : (
          <div
            aria-label="Sin canción"
            className="flex h-40 w-40 shrink-0 items-center justify-center rounded-[28px] border-2 border-white/30 bg-white/10 shadow-2xl sm:h-48 sm:w-48"
          >
            <Disc3 className="h-16 w-16 text-emerald-300/80" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold uppercase tracking-[0.22em] text-emerald-300">
            Modo Coche · Alta Visibilidad
          </div>
          <h2 className="mt-1 truncate font-display text-3xl font-extrabold leading-tight sm:text-4xl">
            {track ? track.title : 'Sin pista activa'}
          </h2>
          <p className="mt-1 truncate text-lg font-medium text-white/80 sm:text-xl">
            {track ? track.artist : 'Carga tu música local'}
          </p>
        </div>
      </div>

      {/* Giant Touch Buttons */}
      <div className="grid grid-cols-3 gap-3">
        <button
          type="button"
          onClick={onPrev}
          aria-label="Anterior"
          className="press-spring flex h-24 items-center justify-center rounded-[28px] border border-white/25 bg-white/14 text-white active:bg-white/25 sm:h-28"
        >
          <SkipBack className="h-11 w-11 fill-current" />
        </button>
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
          className="press-spring flex h-24 items-center justify-center rounded-[28px] bg-emerald-500 text-slate-950 shadow-[0_0_32px_rgba(16,185,129,0.5)] sm:h-28"
        >
          {isPlaying ? (
            <Pause className="h-12 w-12 fill-current" />
          ) : (
            <Play className="h-12 w-12 translate-x-1 fill-current" />
          )}
        </button>
        <button
          type="button"
          onClick={onNext}
          aria-label="Siguiente"
          className="press-spring flex h-24 items-center justify-center rounded-[28px] border border-white/25 bg-white/14 text-white active:bg-white/25 sm:h-28"
        >
          <SkipForward className="h-11 w-11 fill-current" />
        </button>
      </div>

      {/* Giant Internal Volume Controls */}
      <div className="flex items-center justify-between gap-3 rounded-[28px] border border-white/18 bg-white/8 p-3">
        <button
          type="button"
          onClick={() => onChangeInternalVolume(Math.max(0, internalVolume - 0.1))}
          aria-label="Bajar volumen"
          className="press-spring flex h-16 w-20 items-center justify-center rounded-2xl bg-white/15 text-white hover:bg-white/25"
        >
          <Minus className="h-7 w-7" />
        </button>
        <div className="flex items-center gap-2 font-mono-tabular text-2xl font-bold">
          <Volume2 className="h-6 w-6 text-emerald-300" />
          <span>{volPct}%</span>
        </div>
        <button
          type="button"
          onClick={() => onChangeInternalVolume(Math.min(1.25, internalVolume + 0.1))}
          aria-label="Subir volumen"
          className="press-spring flex h-16 w-20 items-center justify-center rounded-2xl bg-white/15 text-white hover:bg-white/25"
        >
          <Plus className="h-7 w-7" />
        </button>
      </div>
    </div>
  );
};
