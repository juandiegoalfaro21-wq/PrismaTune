import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ListPlus,
  Moon,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  Trash2,
  X,
} from 'lucide-react';
import { getResolvedTrackCover } from '../services/colorExtractor';
import { SleepTimerState, Track } from '../types/prismatune';

interface SmartQueueSheetProps {
  open: boolean;
  liquidGlass: boolean;
  queueTracks: Track[];
  activeTrackId: string | null;
  isPlaying: boolean;
  shuffle: boolean;
  repeatMode: 'off' | 'all' | 'one';
  sleepTimer: SleepTimerState;
  onClose: () => void;
  onSelectTrack: (track: Track, autoPlay?: boolean) => void;
  onMoveTrack: (fromIdx: number, toIdx: number) => void;
  onRemoveTrack: (trackId: string) => void;
  onClearQueue: () => void;
  onSaveAsPlaylist: (name: string) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onStartSleepTimer: (minutes: number) => void;
  onCancelSleepTimer: () => void;
}

const SLEEP_PRESETS = [5, 10, 15, 30, 45, 60];

export const SmartQueueSheet: React.FC<SmartQueueSheetProps> = ({
  open,
  liquidGlass,
  queueTracks,
  activeTrackId,
  isPlaying,
  shuffle,
  repeatMode,
  sleepTimer,
  onClose,
  onSelectTrack,
  onMoveTrack,
  onRemoveTrack,
  onClearQueue,
  onSaveAsPlaylist,
  onToggleShuffle,
  onCycleRepeat,
  onStartSleepTimer,
  onCancelSleepTimer,
}) => {
  const [playlistName, setPlaylistName] = useState('');
  const [savingList, setSavingList] = useState(false);
  const [customMin, setCustomMin] = useState('');

  if (!open) return null;

  const formatRemaining = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div
      className="anim-backdrop-enter fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-2 backdrop-blur-md sm:items-center sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Cola de reproducción inteligente"
        onClick={(e) => e.stopPropagation()}
        className={`anim-sheet-enter flex max-h-[86vh] w-full max-w-xl flex-col overflow-hidden rounded-[32px] p-4 sm:p-5 ${
          liquidGlass ? 'glass-surface' : 'flat-surface'
        }`}
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/12">
          <div>
            <h2 className="font-display text-base font-bold text-white">
              Cola de Reproducción
            </h2>
            <p className="text-[11px] text-white/65">
              {queueTracks.length} {queueTracks.length === 1 ? 'canción' : 'canciones'} en orden
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleShuffle}
              aria-label="Aleatorio inteligente"
              className={`press-spring flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold ${
                shuffle ? 'bg-rose-500 text-white' : 'bg-white/12 text-white/80 hover:bg-white/20'
              }`}
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Aleatorio</span>
            </button>
            <button
              type="button"
              onClick={onCycleRepeat}
              aria-label="Modo de repetición"
              className={`press-spring flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold ${
                repeatMode !== 'off'
                  ? 'bg-sky-500/80 text-white'
                  : 'bg-white/12 text-white/80 hover:bg-white/20'
              }`}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="h-3.5 w-3.5" />
              ) : (
                <Repeat className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {repeatMode === 'one' ? 'Una' : repeatMode === 'all' ? 'Todo' : 'No'}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar cola"
              className="press-spring flex h-9 w-9 items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/22"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Sleep Timer Section */}
        <div className="my-3 rounded-2xl border border-white/12 bg-white/6 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
              <Moon className="h-3.5 w-3.5" />
              <span>Temporizador de apagado</span>
            </span>
            {sleepTimer.active ? (
              <div className="flex items-center gap-2">
                <span className="font-mono-tabular text-xs font-bold text-amber-200">
                  {sleepTimer.fadingOut ? 'Bajando volumen · ' : ''}
                  {formatRemaining(sleepTimer.remainingSec)}
                </span>
                <button
                  type="button"
                  onClick={onCancelSleepTimer}
                  className="rounded-full bg-rose-500/25 px-2.5 py-0.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/40"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <span className="text-[11px] text-white/55">Con fade-out suave</span>
            )}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {SLEEP_PRESETS.map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => onStartSleepTimer(mins)}
                className="press-spring rounded-full bg-white/12 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-400/30"
              >
                {mins} min
              </button>
            ))}
            <div className="flex items-center gap-1">
              <input
                type="number"
                min={1}
                max={240}
                value={customMin}
                onChange={(e) => setCustomMin(e.target.value)}
                placeholder="Min"
                className="w-14 rounded-full border border-white/18 bg-black/30 px-2.5 py-1 text-[11px] text-white placeholder:text-white/45 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  const n = Number(customMin);
                  if (Number.isFinite(n) && n >= 1) {
                    onStartSleepTimer(n);
                    setCustomMin('');
                  }
                }}
                className="rounded-full bg-amber-400/25 px-2.5 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-400/40"
              >
                Iniciar
              </button>
            </div>
          </div>
        </div>

        {/* Queue List */}
        <div className="prismatune-scroll flex-1 overflow-y-auto pr-1">
          {queueTracks.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center text-xs text-white/60">
              No hay canciones en la cola actual.
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              {queueTracks.map((track, idx) => {
                const isActive = track.id === activeTrackId;
                return (
                  <div
                    key={`${track.id}-${idx}`}
                    className={`flex items-center gap-2.5 rounded-2xl p-2 transition ${
                      isActive
                        ? 'border border-white/28 bg-white/16'
                        : 'border border-transparent bg-white/5 hover:bg-white/10'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectTrack(track, true)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl ring-1 ring-white/20">
                        <img
                          src={getResolvedTrackCover(track, idx)}
                          alt={track.title}
                          className="h-full w-full object-cover"
                        />
                        {isActive && (
                          <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white">
                            <Play className={`h-3.5 w-3.5 fill-current ${isPlaying ? 'animate-pulse' : ''}`} />
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-white">
                          {track.title}
                        </div>
                        <div className="truncate text-[11px] text-white/65">
                          {track.artist}
                        </div>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-0.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onMoveTrack(idx, idx - 1)}
                        aria-label="Subir en cola"
                        className="flex h-7 w-7 items-center justify-center rounded-full text-white/75 hover:bg-white/15 disabled:opacity-25"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === queueTracks.length - 1}
                        onClick={() => onMoveTrack(idx, idx + 1)}
                        aria-label="Bajar en cola"
                        className="flex h-7 w-7 items-center justify-center rounded-full text-white/75 hover:bg-white/15 disabled:opacity-25"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveTrack(track.id)}
                        aria-label="Quitar de la cola"
                        className="flex h-7 w-7 items-center justify-center rounded-full text-rose-300/80 hover:bg-rose-500/20 hover:text-rose-200"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom Actions: Save as Playlist + Clear Queue */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/12 pt-3">
          {savingList ? (
            <div className="flex flex-1 items-center gap-2">
              <input
                type="text"
                autoFocus
                value={playlistName}
                onChange={(e) => setPlaylistName(e.target.value)}
                placeholder="Nombre de la nueva playlist..."
                className="flex-1 rounded-full border border-white/20 bg-black/35 px-3 py-1.5 text-xs text-white placeholder:text-white/45 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  const clean = playlistName.trim();
                  if (clean && queueTracks.length > 0) {
                    onSaveAsPlaylist(clean);
                    setPlaylistName('');
                    setSavingList(false);
                  }
                }}
                className="rounded-full bg-rose-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-600"
              >
                Guardar
              </button>
              <button
                type="button"
                onClick={() => setSavingList(false)}
                className="rounded-full bg-white/12 px-2.5 py-1.5 text-xs text-white/80"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                disabled={queueTracks.length === 0}
                onClick={() => setSavingList(true)}
                className="press-spring flex items-center gap-1.5 rounded-full bg-white/14 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/24 disabled:opacity-35"
              >
                <ListPlus className="h-3.5 w-3.5" />
                <span>Guardar como playlist</span>
              </button>
              <button
                type="button"
                disabled={queueTracks.length === 0}
                onClick={onClearQueue}
                className="press-spring flex items-center gap-1.5 rounded-full bg-rose-500/20 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/35 disabled:opacity-35"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Limpiar cola</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
