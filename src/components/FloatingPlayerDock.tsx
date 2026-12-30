import React, { useEffect, useRef, useState } from 'react';
import {
  Disc3,
  Heart,
  ListMusic,
  MessageSquareQuote,
  Moon,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Sliders,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import { getResolvedTrackCover } from '../services/colorExtractor';
import {
  EQConfig,
  ProgressMotionStyle,
  ProgressTipStyle,
  Track,
} from '../types/prismatune';
import { Equalizer3D } from './Equalizer3D';
import { ProgressStyleSelector } from './ProgressStyleSelector';
import { WavyProgressBar } from './WavyProgressBar';

export type FloatingDockTabId = 'lists' | 'library' | 'connect' | 'files' | 'settings';

interface FloatingPlayerDockProps {
  liquidGlass: boolean;
  christmasMode: boolean;
  christmasSeasonActive?: boolean;
  activeTrack: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  internalVolume: number;
  internalMuted: boolean;
  eq: EQConfig;
  progressBarAnimated: boolean;
  progressBarStyle: ProgressMotionStyle;
  progressBarTip: ProgressTipStyle;
  onTogglePlay: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onSeek: (sec: number) => void;
  onChangeInternalVolume: (vol: number) => void;
  onToggleInternalMute: () => void;
  onChangeEq: (eq: EQConfig) => void;
  onToggleProgressBarAnimated: (next: boolean) => void;
  onChangeProgressBarStyle: (style: ProgressMotionStyle) => void;
  onChangeProgressBarTip: (tip: ProgressTipStyle) => void;
  onChristmasLockedAttempt?: () => void;
  onOpenNowPlaying: () => void;
  onOpenLibrary: () => void;
  onOpenFullEq: () => void;
  onToggleFavoriteActive?: () => void;
  onOpenQueue?: () => void;
  onOpenLyrics?: () => void;
  sleepTimerRemainingSec?: number;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const FloatingPlayerDock: React.FC<FloatingPlayerDockProps> = ({
  liquidGlass,
  christmasMode,
  christmasSeasonActive = true,
  activeTrack,
  isPlaying,
  currentTime,
  duration,
  internalVolume,
  internalMuted,
  eq,
  progressBarAnimated,
  progressBarStyle,
  progressBarTip,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
  onSeek,
  onChangeInternalVolume,
  onToggleInternalMute,
  onChangeEq,
  onToggleProgressBarAnimated,
  onChangeProgressBarStyle,
  onChangeProgressBarTip,
  onChristmasLockedAttempt,
  onOpenNowPlaying,
  onOpenLibrary,
  onOpenFullEq,
  onToggleFavoriteActive,
  onOpenQueue,
  onOpenLyrics,
  sleepTimerRemainingSec = 0,
}) => {
  const [activePopover, setActivePopover] = useState<'none' | 'wave' | 'eq' | 'volume'>('none');
  const dockRef = useRef<HTMLDivElement | null>(null);
  const volPercent = internalMuted ? 0 : Math.round(internalVolume * 100);
  const coverSrc = activeTrack ? getResolvedTrackCover(activeTrack) : null;

  useEffect(() => {
    if (activePopover === 'none') return;
    const onPointerDown = (e: PointerEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setActivePopover('none');
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActivePopover('none');
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [activePopover]);

  const togglePopover = (target: 'wave' | 'eq' | 'volume') => {
    setActivePopover((prev) => (prev === target ? 'none' : target));
  };

  return (
    <div
      ref={dockRef}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex flex-col items-center px-3 pb-3 sm:px-5 sm:pb-4"
    >
      {/* Floating Popovers (Progress Wave Style / Quick EQ 3D / Internal Volume) */}
      {activePopover !== 'none' && (
        <div
          className={`anim-popover-enter pointer-events-auto mb-2.5 w-full max-w-[460px] origin-bottom rounded-3xl p-4 ${
            liquidGlass ? 'liquid-glass-bottom-dock' : 'flat-surface'
          }`}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="font-display text-xs font-semibold text-white">
              {activePopover === 'wave'
                ? 'Estilo de barra animada y adornos'
                : activePopover === 'eq'
                ? 'Ecualizador 3D rápido'
                : 'Volumen interno de PrismaTune'}
            </span>
            <div className="flex items-center gap-1.5">
              {activePopover === 'eq' && (
                <button
                  type="button"
                  onClick={() => {
                    setActivePopover('none');
                    onOpenFullEq();
                  }}
                  className="press-spring rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/25"
                >
                  Pantalla completa
                </button>
              )}
              <button
                type="button"
                onClick={() => setActivePopover('none')}
                aria-label="Cerrar panel"
                className="press-spring flex h-7 w-7 items-center justify-center rounded-full bg-white/12 text-white/85 hover:bg-white/22"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {activePopover === 'wave' && (
            <ProgressStyleSelector
              compact
              animated={progressBarAnimated}
              motionStyle={progressBarStyle}
              tipStyle={progressBarTip}
              liquidGlass={liquidGlass}
              christmasSeasonActive={christmasSeasonActive}
              onLockedChristmasTip={onChristmasLockedAttempt}
              onToggleAnimated={onToggleProgressBarAnimated}
              onChangeStyle={onChangeProgressBarStyle}
              onChangeTip={onChangeProgressBarTip}
            />
          )}

          {activePopover === 'eq' && (
            <div className="max-h-[46vh] overflow-y-auto pr-1 prismatune-scroll">
              <Equalizer3D
                compact
                liquidGlass={liquidGlass}
                christmasMode={christmasMode}
                eq={eq}
                isPlaying={isPlaying}
                onChangeEq={onChangeEq}
              />
            </div>
          )}

          {activePopover === 'volume' && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-[11px] text-white/75">
                <span>Independiente del volumen del dispositivo</span>
                <span className="font-mono-tabular text-xs font-bold text-white">
                  {volPercent}%
                </span>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onToggleInternalMute}
                  aria-label={internalMuted ? 'Activar sonido interno' : 'Silenciar'}
                  className="press-spring flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/16 text-white hover:bg-white/25"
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
                  aria-label="Volumen interno"
                  className="w-full accent-white"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Floating Translucent Bottom Pill Capsule (reference-matched layout) */}
      <div
        className={`pointer-events-auto flex w-full max-w-[780px] flex-col gap-1.5 rounded-[28px] px-2.5 py-2 sm:h-[68px] sm:flex-row sm:items-center sm:gap-2.5 sm:rounded-full sm:px-3 sm:py-0 ${
          liquidGlass
            ? 'liquid-glass-bottom-dock'
            : 'border border-white/15 bg-[#151822]/94 shadow-2xl'
        }`}
      >
        {/* Mobile Top Row: Transport + Mini Info + Favorite */}
        <div className="flex items-center justify-between gap-2 sm:contents">
          {/* Left Transport Controls */}
          <div className="flex shrink-0 items-center gap-0.5 sm:order-1">
            <button
              type="button"
              disabled={!activeTrack}
              onClick={onPrevTrack}
              aria-label="Canción anterior"
              className="press-spring flex h-9 w-9 items-center justify-center rounded-full text-white/90 hover:bg-white/18 disabled:opacity-35"
            >
              <SkipBack className="h-[17px] w-[17px] fill-current" />
            </button>
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
              className="press-spring flex h-10 w-10 items-center justify-center rounded-full bg-white/18 text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.45)] hover:bg-white/28"
            >
              {isPlaying ? (
                <Pause className="h-[18px] w-[18px] fill-current" />
              ) : (
                <Play className="h-[18px] w-[18px] translate-x-0.5 fill-current" />
              )}
            </button>
            <button
              type="button"
              disabled={!activeTrack}
              onClick={onNextTrack}
              aria-label="Siguiente canción"
              className="press-spring flex h-9 w-9 items-center justify-center rounded-full text-white/90 hover:bg-white/18 disabled:opacity-35"
            >
              <SkipForward className="h-[17px] w-[17px] fill-current" />
            </button>
          </div>

          {/* Center Embedded Frosted Track + Interactive Wavy Progress Capsule */}
          <div
            className="liquid-glass-embedded-pill relative flex min-w-0 flex-1 items-center gap-2.5 rounded-[22px] px-2 py-1.5 sm:order-2 sm:h-[52px] sm:rounded-[20px] sm:px-2.5"
          >
            <button
              type="button"
              onClick={onOpenNowPlaying}
              aria-label="Abrir reproductor Cover Flow"
              className="press-spring relative h-9 w-9 shrink-0 overflow-hidden rounded-xl ring-1 ring-white/30 sm:h-10 sm:w-10"
            >
              {coverSrc ? (
                <img
                  src={coverSrc}
                  alt={activeTrack?.title || 'PrismaTune'}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center bg-white/12 text-white">
                  <Disc3 className={`h-5 w-5 ${isPlaying ? 'anim-disc-spin' : ''}`} />
                </span>
              )}
            </button>

            <div className="flex min-w-0 flex-1 flex-col justify-center">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={onOpenNowPlaying}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="truncate text-[12px] leading-tight font-semibold text-white">
                    {activeTrack ? activeTrack.title : 'PrismaTune listo'}
                  </div>
                  <div className="truncate text-[10px] leading-tight text-white/70">
                    {activeTrack ? activeTrack.artist : 'Carga tu música real'}
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-1">
                  {activeTrack && onToggleFavoriteActive && (
                    <button
                      type="button"
                      onClick={onToggleFavoriteActive}
                      aria-label={activeTrack.favorite ? 'Quitar favorito' : 'Marcar favorito'}
                      className={`press-spring hidden h-6 w-6 items-center justify-center rounded-full sm:flex ${
                        activeTrack.favorite ? 'text-rose-300' : 'text-white/60 hover:text-white'
                      }`}
                    >
                      <Heart className={`h-3.5 w-3.5 ${activeTrack.favorite ? 'fill-current' : ''}`} />
                    </button>
                  )}
                  <span className="font-mono-tabular text-[10px] font-medium text-white/75">
                    {formatTime(currentTime)} / {formatTime(duration)}
                  </span>
                </div>
              </div>

              {/* Desktop inline wavy progress bar */}
              <div className="-my-1.5 hidden sm:block">
                <WavyProgressBar
                  value={currentTime}
                  max={duration || 1}
                  disabled={!activeTrack}
                  isPlaying={isPlaying}
                  animated={progressBarAnimated}
                  motionStyle={progressBarStyle}
                  tipStyle={progressBarTip}
                  accentTheme={christmasMode ? 'christmas' : 'rose'}
                  ariaLabel="Progreso de reproducción"
                  onChange={onSeek}
                />
              </div>
            </div>
          </div>

          {/* Right Quick Utility Buttons */}
          <div className="flex shrink-0 items-center gap-0.5 sm:order-3">
            {onOpenLyrics && (
              <button
                type="button"
                onClick={onOpenLyrics}
                title="Letras sincronizadas (.LRC)"
                aria-label="Abrir letras sincronizadas"
                className="press-spring flex h-8 w-8 items-center justify-center rounded-full text-white/85 hover:bg-white/16 hover:text-white sm:h-9 sm:w-9"
              >
                <MessageSquareQuote className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => togglePopover('wave')}
              title="Estilo de barra animada y adornos navideños"
              aria-label="Estilo de barra animada"
              className={`press-spring flex h-8 w-8 items-center justify-center rounded-full sm:h-9 sm:w-9 ${
                activePopover === 'wave'
                  ? 'bg-white/28 text-white'
                  : 'text-white/85 hover:bg-white/16 hover:text-white'
              }`}
            >
              <Waves className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => togglePopover('eq')}
              title="Ecualizador 3D rápido"
              aria-label="Ecualizador 3D rápido"
              className={`press-spring flex h-8 w-8 items-center justify-center rounded-full sm:h-9 sm:w-9 ${
                activePopover === 'eq'
                  ? 'bg-white/28 text-white'
                  : 'text-white/85 hover:bg-white/16 hover:text-white'
              }`}
            >
              <Sliders className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => togglePopover('volume')}
              title="Volumen interno propio"
              aria-label="Volumen interno propio"
              className={`press-spring hidden h-9 w-9 items-center justify-center rounded-full md:flex ${
                activePopover === 'volume'
                  ? 'bg-white/28 text-white'
                  : 'text-white/85 hover:bg-white/16 hover:text-white'
              }`}
            >
              {internalMuted || internalVolume === 0 ? (
                <VolumeX className="h-4 w-4 text-rose-300" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onOpenQueue || onOpenLibrary}
              title={
                sleepTimerRemainingSec > 0
                  ? `Cola · Temporizador ${Math.ceil(sleepTimerRemainingSec / 60)} min`
                  : 'Cola de reproducción inteligente'
              }
              aria-label="Abrir Cola de reproducción"
              className={`press-spring relative flex h-8 w-8 items-center justify-center rounded-full sm:h-9 sm:w-9 ${
                sleepTimerRemainingSec > 0
                  ? 'bg-amber-400/22 text-amber-200'
                  : 'text-white/85 hover:bg-white/16 hover:text-white'
              }`}
            >
              {sleepTimerRemainingSec > 0 ? (
                <Moon className="h-4 w-4" />
              ) : (
                <ListMusic className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Full-Width Animated Wavy Progress Bar inside dock */}
        <div className="px-1.5 sm:hidden">
          <WavyProgressBar
            value={currentTime}
            max={duration || 1}
            disabled={!activeTrack}
            isPlaying={isPlaying}
            animated={progressBarAnimated}
            motionStyle={progressBarStyle}
            tipStyle={progressBarTip}
            accentTheme={christmasMode ? 'christmas' : 'rose'}
            ariaLabel="Progreso de reproducción"
            onChange={onSeek}
          />
        </div>
      </div>
    </div>
  );
};
