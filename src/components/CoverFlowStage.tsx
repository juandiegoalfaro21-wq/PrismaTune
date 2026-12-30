import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  FolderPlus,
  Library,
  Pause,
  Play,
  Radio,
  Sliders,
} from 'lucide-react';
import { getResolvedTrackCover } from '../services/colorExtractor';
import { triggerHaptic } from '../services/haptics';
import { AppModuleId, Track } from '../types/prismatune';
import { SnowCap } from './ChristmasDecorations';

interface CoverFlowStageProps {
  tracks: Track[];
  activeTrack: Track | null;
  isPlaying: boolean;
  isAudioLoading?: boolean;
  liquidGlass: boolean;
  christmasMode: boolean;
  timeStr: string;
  dateStr: string;
  searchQuery?: string;
  hapticsEnabled?: boolean;
  onSelectTrack: (track: Track, autoPlay?: boolean) => void;
  onPreviewTrack: (track: Track | null) => void;
  onTogglePlay: () => void;
  onNavigate: (module: AppModuleId) => void;
  onOpenQueue?: () => void;
  onOpenEqQuick?: () => void;
  onOpenAmbientClock?: () => void;
}

interface EmptyActionCard {
  id: string;
  title: string;
  subtitle: string;
  module: AppModuleId;
  accent: string;
  icon: React.ReactNode;
}

export const CoverFlowStage: React.FC<CoverFlowStageProps> = ({
  tracks,
  activeTrack,
  isPlaying,
  isAudioLoading = false,
  liquidGlass,
  christmasMode,
  timeStr,
  dateStr,
  searchQuery = '',
  hapticsEnabled = true,
  onSelectTrack,
  onPreviewTrack,
  onTogglePlay,
  onNavigate,
  onOpenQueue,
  onOpenEqQuick,
  onOpenAmbientClock,
}) => {
  const filteredTracks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return tracks;
    return tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q)
    );
  }, [tracks, searchQuery]);

  const emptyCards: EmptyActionCard[] = useMemo(
    () => [
      {
        id: 'radio',
        title: 'Radio FM',
        subtitle: 'Emisoras en vivo',
        module: 'radio',
        accent: 'from-cyan-500/55 via-sky-600/35 to-blue-900/70',
        icon: <Radio className="h-14 w-14 text-cyan-100 drop-shadow-[0_4px_18px_rgba(34,211,238,0.6)]" />,
      },
      {
        id: 'music',
        title: 'Cargar Música Real',
        subtitle: 'Carpetas y archivos · Todos los formatos',
        module: 'music',
        accent: 'from-amber-400/60 via-orange-500/45 to-rose-800/75',
        icon: <FolderPlus className="h-14 w-14 text-amber-50 drop-shadow-[0_4px_18px_rgba(251,191,36,0.65)]" />,
      },
      {
        id: 'eq3d',
        title: 'Ecualizador 3D',
        subtitle: '5 bandas · Audio espacial',
        module: 'eq3d',
        accent: 'from-fuchsia-500/55 via-rose-500/40 to-purple-900/75',
        icon: <Sliders className="h-14 w-14 text-fuchsia-100 drop-shadow-[0_4px_18px_rgba(232,121,249,0.6)]" />,
      },
    ],
    []
  );

  const hasTracks = filteredTracks.length > 0;
  const itemCount = hasTracks ? filteredTracks.length : emptyCards.length;

  const initialIndex = useMemo(() => {
    if (!hasTracks) return 1; // Center "Cargar Música Real" card
    if (!activeTrack) return 0;
    const found = filteredTracks.findIndex((t) => t.id === activeTrack.id);
    return found >= 0 ? found : 0;
  }, [hasTracks, filteredTracks, activeTrack]);

  const [focusedIndex, setFocusedIndex] = useState(initialIndex);
  const [dragPx, setDragPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [stageWidth, setStageWidth] = useState(900);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number; pointerId: number; moved: boolean } | null>(null);
  const lastTapRef = useRef<{ id: string; at: number } | null>(null);
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef<number | null>(null);
  const wheelLockRef = useRef(0);
  const prevActiveIdRef = useRef<string | null>(activeTrack?.id || null);

  useEffect(() => {
    return () => {
      if (suppressTimerRef.current !== null) {
        window.clearTimeout(suppressTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setStageWidth(Math.max(320, el.clientWidth));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const stepPx = Math.min(238, Math.max(142, stageWidth * 0.24));

  // Clamp index when track list changes (e.g., search filter)
  useEffect(() => {
    if (itemCount === 0) {
      setFocusedIndex(0);
      return;
    }
    setFocusedIndex((prev) => Math.max(0, Math.min(itemCount - 1, prev)));
  }, [itemCount]);

  // Sync Cover Flow automatically when the active song changes externally (Next/Prev/Auto-end/Library)
  useEffect(() => {
    if (!hasTracks) {
      prevActiveIdRef.current = null;
      return;
    }
    const nextId = activeTrack?.id || null;
    if (nextId && nextId !== prevActiveIdRef.current) {
      prevActiveIdRef.current = nextId;
      const idx = filteredTracks.findIndex((t) => t.id === nextId);
      if (idx >= 0) {
        setFocusedIndex(idx);
      }
    }
  }, [activeTrack?.id, filteredTracks, hasTracks]);

  // Live preview color extraction while sliding OR settling on a centered cover
  const fractionalIndex = useMemo(() => {
    return focusedIndex - dragPx / Math.max(120, stepPx);
  }, [focusedIndex, dragPx, stepPx]);

  const liveCenterIndex = useMemo(() => {
    if (itemCount === 0) return 0;
    return Math.max(0, Math.min(itemCount - 1, Math.round(fractionalIndex)));
  }, [fractionalIndex, itemCount]);

  const previewedTrack = hasTracks ? filteredTracks[liveCenterIndex] || null : null;
  useEffect(() => {
    onPreviewTrack(previewedTrack);
  }, [previewedTrack, onPreviewTrack]);

  const commitIndex = useCallback(
    (nextIdx: number, selectForPlayback = false) => {
      const clamped = Math.max(0, Math.min(itemCount - 1, nextIdx));
      if (clamped !== focusedIndex) {
        triggerHaptic('selection', hapticsEnabled);
      }
      setFocusedIndex(clamped);
      if (selectForPlayback && hasTracks) {
        const target = filteredTracks[clamped];
        if (target) {
          prevActiveIdRef.current = target.id;
          onSelectTrack(target, isPlaying);
        }
      }
    },
    [itemCount, focusedIndex, hapticsEnabled, hasTracks, filteredTracks, isPlaying, onSelectTrack]
  );

  // Pointer drag handlers for buttery 60fps swipe + vertical gestures (Up=Queue, Down=EQ)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragStartRef.current = { x: e.clientX, y: e.clientY, pointerId: e.pointerId, moved: false };
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture unsupported
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.abs(dx) > 6 || Math.abs(dy) > 10) start.moved = true;
    // Slight elastic resistance past edges only when dragging horizontally
    if (Math.abs(dx) >= Math.abs(dy) * 0.85) {
      const maxRight = focusedIndex === 0 && dx > 0 ? dx * 0.3 : dx;
      const damped = focusedIndex === itemCount - 1 && dx < 0 ? dx * 0.3 : maxRight;
      setDragPx(damped);
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    const didMove = start.moved;
    dragStartRef.current = null;
    setIsDragging(false);
    setDragPx(0);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }

    if (didMove) {
      suppressClickRef.current = true;
      if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
      suppressTimerRef.current = window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 120);
    }

    // Vertical gestures when user clearly swipes up/down
    if (didMove && Math.abs(dy) > 68 && Math.abs(dy) > Math.abs(dx) * 1.45) {
      if (dy < 0 && onOpenQueue) {
        triggerHaptic('light', hapticsEnabled);
        onOpenQueue();
        return;
      }
      if (dy > 0 && onOpenEqQuick) {
        triggerHaptic('light', hapticsEnabled);
        onOpenEqQuick();
        return;
      }
    }

    if (didMove && Math.abs(dx) > 38) {
      const steps = Math.max(1, Math.round(Math.abs(dx) / Math.max(130, stepPx * 0.92)));
      const delta = dx < 0 ? steps : -steps;
      commitIndex(focusedIndex + delta, true);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) < 12) return;
    const now = performance.now();
    if (now - wheelLockRef.current < 160) return;
    wheelLockRef.current = now;
    if (delta > 0 && focusedIndex < itemCount - 1) {
      commitIndex(focusedIndex + 1, true);
    } else if (delta < 0 && focusedIndex > 0) {
      commitIndex(focusedIndex - 1, true);
    }
  };

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'ArrowRight') {
        commitIndex(focusedIndex + 1, true);
      } else if (e.key === 'ArrowLeft') {
        commitIndex(focusedIndex - 1, true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commitIndex, focusedIndex]);

  const formattedDate = dateStr.replace('.', '').toUpperCase();

  return (
    <div className="relative flex flex-1 flex-col items-center justify-center px-3 pt-1 pb-24 select-none sm:px-6 sm:pb-28">
      {/* Discreet Centered Date & Outlined Translucent Clock (tap opens Ambient Clock Visualizer) */}
      <button
        type="button"
        onClick={() => {
          triggerHaptic('light', hapticsEnabled);
          onOpenAmbientClock?.();
        }}
        title="Abrir reloj ambiental y visualizador"
        className="press-spring relative z-10 mb-3 flex flex-col items-center text-center sm:mb-4 focus-visible:outline-white"
      >
        <span className="text-[11px] font-semibold tracking-[0.22em] text-white/82 drop-shadow-[0_1px_6px_rgba(0,0,0,0.45)] sm:text-xs">
          {formattedDate}
        </span>
        <div
          className="clock-outlined-glass -mt-1 text-[52px] leading-none sm:text-[68px]"
          aria-label={`Hora actual ${timeStr}. Toca para abrir reloj ambiental`}
        >
          {timeStr}
        </div>
      </button>

      {/* 3D Floating Cover Flow Stage */}
      <div
        ref={stageRef}
        role="region"
        aria-roledescription="carrusel"
        aria-label="Carrusel de carátulas Cover Flow"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onWheel={handleWheel}
        className="coverflow-stage-perspective relative flex h-[310px] w-full max-w-[1160px] touch-pan-y items-center justify-center overflow-visible sm:h-[370px] lg:h-[400px] [@media(orientation:landscape)_and_(max-height:540px)]:h-[205px]"
      >
        {/* Subtle Desktop Side Arrows */}
        {itemCount > 1 && focusedIndex > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              commitIndex(focusedIndex - 1, true);
            }}
            aria-label="Carátula anterior"
            className="press-spring hidden md:flex absolute left-2 lg:left-6 z-40 h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/25 text-white/90 backdrop-blur-xl hover:bg-white/20"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}

        {itemCount > 1 && focusedIndex < itemCount - 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              commitIndex(focusedIndex + 1, true);
            }}
            aria-label="Siguiente carátula"
            className="press-spring hidden md:flex absolute right-2 lg:right-6 z-40 h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/25 text-white/90 backdrop-blur-xl hover:bg-white/20"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}

        {/* Cards */}
        {hasTracks
          ? filteredTracks.map((track, idx) => {
              const offset = idx - fractionalIndex;
              const absOffset = Math.abs(offset);
              if (absOffset > 3.2) return null;

              const isCenter = absOffset < 0.45;
              const isCurrentSong = activeTrack?.id === track.id;
              const coverSrc = getResolvedTrackCover(track, idx);

              // Fluid 3D Cover Flow math (responsive spread based on viewport width)
              const translateXSafe =
                absOffset <= 1
                  ? offset * stepPx
                  : Math.sign(offset) * (stepPx + (absOffset - 1) * (stepPx * 0.62));
              const translateZ = -Math.min(absOffset, 3) * 110;
              const rotateY = Math.max(-34, Math.min(34, -offset * 22));
              const scale = Math.max(0.62, 1 - Math.min(absOffset, 3) * 0.145);
              const opacity = Math.max(0.22, 1 - absOffset * 0.28);
              const blurPx = absOffset < 0.35 ? 0 : Math.min(6, (absOffset - 0.25) * 2.2);
              const zIndex = Math.round(30 - absOffset * 6);

              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isDragging || suppressClickRef.current) return;
                    if (idx === focusedIndex) {
                      const now = Date.now();
                      if (
                        lastTapRef.current &&
                        lastTapRef.current.id === track.id &&
                        now - lastTapRef.current.at < 290 &&
                        onOpenAmbientClock
                      ) {
                        lastTapRef.current = null;
                        triggerHaptic('medium', hapticsEnabled);
                        onOpenAmbientClock();
                        return;
                      }
                      lastTapRef.current = { id: track.id, at: now };
                      triggerHaptic('light', hapticsEnabled);
                      if (isCurrentSong) {
                        onTogglePlay();
                      } else {
                        prevActiveIdRef.current = track.id;
                        onSelectTrack(track, true);
                      }
                    } else {
                      commitIndex(idx, true);
                    }
                  }}
                  aria-label={
                    idx === focusedIndex
                      ? `${track.title} de ${track.artist}. Toca para ${isCurrentSong && isPlaying ? 'pausar' : 'reproducir'}`
                      : `Cambiar a ${track.title}`
                  }
                  style={{
                    transform: `translate3d(${translateXSafe.toFixed(1)}px, 0, ${translateZ.toFixed(1)}px) rotateY(${rotateY.toFixed(1)}deg) scale(${scale.toFixed(3)})`,
                    opacity,
                    filter: blurPx > 0.1 ? `blur(${blurPx.toFixed(1)}px)` : 'none',
                    zIndex,
                    transition: isDragging
                      ? 'filter 180ms ease, opacity 180ms ease'
                      : 'transform 560ms cubic-bezier(0.22, 1.12, 0.36, 1), opacity 420ms ease, filter 420ms ease, box-shadow 500ms ease',
                  }}
                  className={`group absolute flex h-[288px] w-[216px] flex-col overflow-hidden rounded-[26px] text-left focus-visible:outline-2 focus-visible:outline-white sm:h-[346px] sm:w-[258px] lg:h-[372px] lg:w-[278px] [@media(orientation:landscape)_and_(max-height:540px)]:h-[192px] [@media(orientation:landscape)_and_(max-height:540px)]:w-[144px] ${
                    isCenter
                      ? 'coverflow-card-active cursor-pointer'
                      : 'coverflow-card-side cursor-pointer'
                  }`}
                >
                  <img
                    src={coverSrc}
                    alt={`${track.title} - ${track.artist}`}
                    draggable={false}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />

                  {/* Optical glass sheen across top edge */}
                  {liquidGlass && (
                    <span
                      aria-hidden="true"
                      className="glass-specular-sheen pointer-events-none absolute inset-0 opacity-60"
                    />
                  )}

                  {christmasMode && isCenter && <SnowCap className="h-3.5 opacity-95" />}

                  {/* Bottom contrast scrim with Song Title & Artist */}
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/88 via-black/48 to-transparent px-4 pt-16 pb-4"
                  >
                    <div className="truncate font-display text-[17px] leading-tight font-bold tracking-tight text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)] sm:text-[19px]">
                      {track.title}
                    </div>
                    <div className="mt-0.5 truncate text-xs font-medium text-white/82 drop-shadow-[0_1px_4px_rgba(0,0,0,0.7)] sm:text-[13px]">
                      {track.artist}
                    </div>
                  </div>

                  {/* Subtle playback affordance centered on hover or when paused on center */}
                  {isCenter && (
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute top-1/2 left-1/2 flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/40 bg-black/32 text-white backdrop-blur-xl transition-all duration-200 ${
                        isCurrentSong && isPlaying
                          ? 'opacity-0 scale-90 group-hover:opacity-100 group-hover:scale-100'
                          : 'opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100'
                      }`}
                    >
                      {isAudioLoading && isCurrentSong ? (
                        <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      ) : isCurrentSong && isPlaying ? (
                        <Pause className="h-6 w-6 fill-current" />
                      ) : (
                        <Play className="h-6 w-6 translate-x-0.5 fill-current" />
                      )}
                    </span>
                  )}
                </button>
              );
            })
          : emptyCards.map((card, idx) => {
              const offset = idx - fractionalIndex;
              const absOffset = Math.abs(offset);
              const isCenter = absOffset < 0.45;
              const translateX = offset * stepPx;
              const translateZ = -absOffset * 105;
              const rotateY = Math.max(-32, Math.min(32, -offset * 22));
              const scale = Math.max(0.68, 1 - absOffset * 0.15);
              const opacity = Math.max(0.32, 1 - absOffset * 0.3);
              const blurPx = absOffset < 0.35 ? 0 : Math.min(5, absOffset * 2.1);
              const zIndex = Math.round(30 - absOffset * 6);

              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isDragging || suppressClickRef.current) return;
                    if (idx === focusedIndex) {
                      onNavigate(card.module);
                    } else {
                      commitIndex(idx, false);
                    }
                  }}
                  style={{
                    transform: `translate3d(${translateX.toFixed(1)}px, 0, ${translateZ.toFixed(1)}px) rotateY(${rotateY.toFixed(1)}deg) scale(${scale.toFixed(3)})`,
                    opacity,
                    filter: blurPx > 0.1 ? `blur(${blurPx.toFixed(1)}px)` : 'none',
                    zIndex,
                    transition: isDragging
                      ? 'filter 180ms ease, opacity 180ms ease'
                      : 'transform 560ms cubic-bezier(0.22, 1.12, 0.36, 1), opacity 420ms ease, filter 420ms ease',
                  }}
                  className={`group absolute flex h-[288px] w-[216px] flex-col items-center justify-between overflow-hidden rounded-[26px] bg-gradient-to-br ${card.accent} p-6 text-center backdrop-blur-2xl sm:h-[346px] sm:w-[258px] lg:h-[372px] lg:w-[278px] [@media(orientation:landscape)_and_(max-height:540px)]:h-[192px] [@media(orientation:landscape)_and_(max-height:540px)]:w-[144px] [@media(orientation:landscape)_and_(max-height:540px)]:p-3 ${
                    isCenter ? 'coverflow-card-active' : 'coverflow-card-side'
                  }`}
                >
                  {liquidGlass && (
                    <span
                      aria-hidden="true"
                      className="glass-specular-sheen pointer-events-none absolute inset-0 opacity-65"
                    />
                  )}
                  {christmasMode && isCenter && <SnowCap className="h-3.5 opacity-95" />}
                  <div className="mt-10 flex h-24 w-24 items-center justify-center rounded-[28px] border border-white/30 bg-white/14 shadow-[inset_0_1.5px_1px_rgba(255,255,255,0.5),0_14px_30px_rgba(0,0,0,0.35)] backdrop-blur-xl transition-transform duration-300 group-hover:scale-105">
                    {card.icon}
                  </div>
                  <div className="relative z-10 w-full">
                    <div className="font-display text-lg font-bold text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.5)]">
                      {card.title}
                    </div>
                    <div className="mt-1 text-xs font-medium text-white/82">
                      {card.subtitle}
                    </div>
                  </div>
                </button>
              );
            })}
      </div>

      {/* Subtle Bottom Track Counter & Quick Library / Add Trigger */}
      <div className="relative z-10 mt-3 flex items-center gap-3 text-xs text-white/78">
        {hasTracks ? (
          <>
            <span className="font-mono-tabular">
              {focusedIndex + 1} / {filteredTracks.length}
            </span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate('library')}
              className="press-spring inline-flex items-center gap-1.5 font-medium text-white/88 hover:text-white"
            >
              <Library className="h-3.5 w-3.5" />
              <span>Biblioteca</span>
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate('music')}
              className="press-spring inline-flex items-center gap-1.5 font-medium text-white/88 hover:text-white"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span>Añadir</span>
            </button>
          </>
        ) : searchQuery.trim() ? (
          <span>Sin coincidencias para «{searchQuery}»</span>
        ) : (
          <button
            type="button"
            onClick={() => onNavigate('music')}
            className="press-spring inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/12 px-4 py-2 text-xs font-semibold text-white backdrop-blur-xl hover:bg-white/20"
          >
            <FolderPlus className="h-3.5 w-3.5" />
            <span>Importar canciones o carpeta real</span>
          </button>
        )}
      </div>
    </div>
  );
};
