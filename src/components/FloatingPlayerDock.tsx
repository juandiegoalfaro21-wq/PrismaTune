import React from 'react';
import {
  Disc3,
  Folder,
  Globe,
  Heart,
  Library,
  ListMusic,
  Pause,
  Play,
  Settings,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { Track } from '../types/prismatune';
import { SnowCap } from './ChristmasDecorations';

export type FloatingDockTabId = 'lists' | 'library' | 'connect' | 'files' | 'settings';

interface FloatingPlayerDockProps {
  liquidGlass: boolean;
  christmasMode: boolean;
  activeDockTab: FloatingDockTabId;
  activeTrack: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  onSelectDockTab: (tab: FloatingDockTabId) => void;
  onOpenNowPlaying: () => void;
  onTogglePlay: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onToggleFavoriteActive?: () => void;
}

export const FloatingPlayerDock: React.FC<FloatingPlayerDockProps> = ({
  liquidGlass,
  christmasMode,
  activeDockTab,
  activeTrack,
  isPlaying,
  currentTime,
  duration,
  onSelectDockTab,
  onOpenNowPlaying,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
  onToggleFavoriteActive,
}) => {
  const progressPct =
    activeTrack && duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  const tabs: { id: FloatingDockTabId; label: string; icon: React.ReactNode }[] = [
    {
      id: 'lists',
      label: 'Listas',
      icon: <ListMusic className="h-[20px] w-[20px]" />,
    },
    {
      id: 'library',
      label: 'Biblioteca',
      icon: <Library className="h-[20px] w-[20px]" />,
    },
    {
      id: 'connect',
      label: 'Conectar',
      icon: <Globe className="h-[20px] w-[20px]" />,
    },
    {
      id: 'files',
      label: 'Archivos',
      icon: <Folder className="h-[20px] w-[20px] fill-current" />,
    },
    {
      id: 'settings',
      label: 'Ajustes',
      icon: <Settings className="h-[20px] w-[20px]" />,
    },
  ];

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center gap-2 px-3 pb-3 lg:static lg:px-4 lg:pt-2 lg:pb-3">
      <div className="pointer-events-auto flex w-full max-w-xl flex-col gap-2 lg:max-w-none">
        {/* FLOATING MINI-PLAYER PILL */}
        <div
          onClick={onOpenNowPlaying}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onOpenNowPlaying();
            }
          }}
          aria-label="Abrir reproductor completo"
          className={`relative flex h-[54px] w-full cursor-pointer items-center justify-between gap-2 overflow-hidden rounded-full px-2.5 transition-all ${
            liquidGlass
              ? 'ios-glass-miniplayer'
              : 'border border-slate-700 bg-[#181b23]/95 shadow-2xl'
          } ${christmasMode ? 'christmas-shell-frost' : ''}`}
        >
          {christmasMode && <SnowCap className="h-3 opacity-85" />}
          {/* Subtle micro progress shimmer at bottom edge */}
          {activeTrack && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-4 bottom-0 h-[2px] overflow-hidden rounded-full bg-white/10"
            >
              <div
                className={`h-full rounded-full transition-[width] duration-200 ${
                  christmasMode
                    ? 'bg-gradient-to-r from-rose-400 via-amber-300 to-emerald-400'
                    : 'bg-[#ff2d55]'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}

          {/* Left cover art / icon + Track info */}
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/10 ring-1 ring-white/20">
              {activeTrack?.coverUrl ? (
                <img
                  src={activeTrack.coverUrl}
                  alt={activeTrack.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Disc3
                  className={`h-5 w-5 text-slate-300 ${
                    isPlaying && activeTrack ? 'anim-disc-spin' : ''
                  }`}
                />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold text-white">
                {activeTrack ? activeTrack.title : 'PrismaTune · Listo para sonar'}
              </div>
              <div className="truncate text-[11px] text-slate-400">
                {activeTrack
                  ? `${activeTrack.artist} · ${activeTrack.album}`
                  : 'Toca aquí o carga música en Archivos'}
              </div>
            </div>
          </div>

          {/* Right isolated transport buttons */}
          <div className="flex shrink-0 items-center gap-0.5">
            {activeTrack && onToggleFavoriteActive && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavoriteActive();
                }}
                aria-label={activeTrack.favorite ? 'Quitar de favoritos' : 'Marcar favorito'}
                className={`press-spring hidden h-9 w-9 items-center justify-center rounded-full sm:flex ${
                  activeTrack.favorite ? 'text-rose-400' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Heart className={`h-4 w-4 ${activeTrack.favorite ? 'fill-current' : ''}`} />
              </button>
            )}
            <button
              type="button"
              disabled={!activeTrack}
              onClick={(e) => {
                e.stopPropagation();
                onPrevTrack();
              }}
              aria-label="Canción anterior"
              className="press-spring flex h-9 w-9 items-center justify-center rounded-full text-white hover:bg-white/10 disabled:opacity-40"
            >
              <SkipBack className="h-[17px] w-[17px] fill-current" />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onTogglePlay();
              }}
              aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
              className="press-spring flex h-9 w-9 items-center justify-center rounded-full text-white hover:bg-white/12"
            >
              {isPlaying ? (
                <Pause className="h-[19px] w-[19px] fill-current" />
              ) : (
                <Play className="h-[19px] w-[19px] fill-current translate-x-0.5" />
              )}
            </button>

            <button
              type="button"
              disabled={!activeTrack}
              onClick={(e) => {
                e.stopPropagation();
                onNextTrack();
              }}
              aria-label="Siguiente canción"
              className="press-spring flex h-9 w-9 items-center justify-center rounded-full text-white hover:bg-white/10 disabled:opacity-40"
            >
              <SkipForward className="h-[17px] w-[17px] fill-current" />
            </button>
          </div>
        </div>

        {/* FLOATING 5-TAB LIQUID GLASS DOCK */}
        <nav
          aria-label="Navegación principal PrismaTune"
          className={`grid h-[58px] w-full grid-cols-5 items-center rounded-full p-1 ${
            liquidGlass
              ? 'ios-glass-capsule'
              : 'border border-slate-700 bg-[#14171f]/95 shadow-2xl'
          } ${christmasMode ? 'christmas-shell-frost' : ''}`}
        >
          {tabs.map((tab) => {
            const isActive = activeDockTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectDockTab(tab.id)}
                className={`press-spring flex h-full flex-col items-center justify-center gap-0.5 rounded-full transition-all ${
                  isActive
                    ? 'ios-glass-tab-active text-[#ff2d55]'
                    : 'text-slate-100/90 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                {tab.icon}
                <span className="text-[10px] font-semibold tracking-tight">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
