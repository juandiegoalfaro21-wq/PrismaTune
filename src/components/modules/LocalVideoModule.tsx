import React, { useEffect, useRef, useState } from 'react';
import {
  Film,
  FolderPlus,
  Maximize2,
  Pause,
  Play,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface LocalVideoEntry {
  id: string;
  name: string;
  url: string;
  sizeBytes: number;
}

interface LocalVideoModuleProps {
  liquidGlass: boolean;
  internalVolume: number;
  internalMuted: boolean;
  onChangeInternalVolume: (v: number) => void;
  onToggleInternalMute: () => void;
}

function formatSec(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const LocalVideoModule: React.FC<LocalVideoModuleProps> = ({
  liquidGlass,
  internalVolume,
  internalMuted,
  onChangeInternalVolume,
  onToggleInternalMute,
}) => {
  const [videos, setVideos] = useState<LocalVideoEntry[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState(1);
  const [videoError, setVideoError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const urlsRef = useRef<string[]>([]);

  useEffect(() => {
    const onStopExternal = (ev: Event) => {
      const detail = (ev as CustomEvent<{ source?: string }>).detail;
      if (detail?.source === 'local-video') return;
      videoRef.current?.pause();
    };
    window.addEventListener('prismatune:stop-external-audio', onStopExternal);
    return () => {
      window.removeEventListener('prismatune:stop-external-audio', onStopExternal);
      urlsRef.current.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  useEffect(() => {
    if (!videoRef.current) return;
    videoRef.current.volume = Math.max(0, Math.min(1, internalMuted ? 0 : internalVolume));
  }, [internalVolume, internalMuted, activeId]);

  useEffect(() => {
    if (!videoRef.current) return;
    videoRef.current.playbackRate = rate;
  }, [rate, activeId]);

  const activeVideo = videos.find((v) => v.id === activeId) || null;

  const handleAddFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    const added: LocalVideoEntry[] = files.map((file) => {
      const url = URL.createObjectURL(file);
      urlsRef.current.push(url);
      return {
        id: `vid-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        url,
        sizeBytes: file.size,
      };
    });
    setVideos((prev) => [...prev, ...added]);
    if (!activeId) setActiveId(added[0].id);
  };

  const removeVideo = (id: string) => {
    setVideos((prev) => {
      const target = prev.find((v) => v.id === id);
      if (target) {
        URL.revokeObjectURL(target.url);
        urlsRef.current = urlsRef.current.filter((u) => u !== target.url);
      }
      const next = prev.filter((v) => v.id !== id);
      if (activeId === id) {
        setActiveId(next[0]?.id || null);
        setPlaying(false);
        setCurrentTime(0);
        setDuration(0);
        setVideoError(null);
      }
      return next;
    });
  };

  const togglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      setVideoError(null);
      window.dispatchEvent(
        new CustomEvent('prismatune:stop-external-audio', { detail: { source: 'local-video' } })
      );
      window.dispatchEvent(new Event('prismatune:stop-radio'));
      void el.play().catch(() => {
        setVideoError('No se pudo reproducir este formato de video en el navegador.');
      });
    } else {
      el.pause();
    }
  };

  const toggleFullscreen = () => {
    const box = containerRef.current;
    if (!box) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      void box.requestFullscreen?.().catch(() => {});
    }
  };

  const surface = liquidGlass ? 'glass-surface-subtle' : 'flat-surface-subtle';

  return (
    <div className="flex flex-col gap-3 text-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-indigo-500/25 text-indigo-200">
            <Film className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold">Reproductor de Video Local</h2>
            <p className="text-[11px] text-white/65">
              MP4, WebM, MOV, MKV compatibles · Controles Liquid Glass
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="press-spring flex items-center gap-1.5 rounded-full bg-indigo-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-600"
        >
          <FolderPlus className="h-3.5 w-3.5" />
          <span>Cargar videos</span>
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="video/*"
          multiple
          onChange={handleAddFiles}
          className="hidden"
        />
      </div>

      {/* Player Stage */}
      <div
        ref={containerRef}
        className={`relative overflow-hidden rounded-3xl border border-white/18 bg-black ${surface}`}
      >
        {activeVideo ? (
          <>
            <video
              ref={videoRef}
              src={activeVideo.url}
              playsInline
              onClick={togglePlay}
              onPlay={() => {
                setVideoError(null);
                window.dispatchEvent(
                  new CustomEvent('prismatune:stop-external-audio', { detail: { source: 'local-video' } })
                );
                window.dispatchEvent(new Event('prismatune:stop-radio'));
                setPlaying(true);
              }}
              onPause={() => setPlaying(false)}
              onEnded={() => setPlaying(false)}
              onError={() => {
                setPlaying(false);
                setVideoError(
                  'No se pudo reproducir este archivo de video. Verifica que el formato o códec (MP4 H.264 / WebM) sea compatible con tu dispositivo.'
                );
              }}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => {
                setVideoError(null);
                setDuration(e.currentTarget.duration || 0);
              }}
              className="aspect-video w-full bg-black object-contain"
            />
            {videoError && (
              <div className="border-t border-rose-400/35 bg-rose-950/75 px-3.5 py-2 text-xs text-rose-100">
                {videoError}
              </div>
            )}
            <div className="flex flex-col gap-2 bg-gradient-to-t from-black/90 via-black/65 to-transparent p-3">
              <div className="flex items-center gap-2">
                <span className="font-mono-tabular text-[11px] text-white/75">
                  {formatSec(currentTime)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={duration || 1}
                  step={0.1}
                  value={currentTime}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setCurrentTime(next);
                    if (videoRef.current) videoRef.current.currentTime = next;
                  }}
                  className="w-full accent-indigo-400"
                />
                <span className="font-mono-tabular text-[11px] text-white/75">
                  {formatSec(duration)}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={togglePlay}
                    aria-label={playing ? 'Pausar video' : 'Reproducir video'}
                    className="press-spring flex h-9 w-9 items-center justify-center rounded-full bg-white/18 text-white hover:bg-white/28"
                  >
                    {playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 translate-x-0.5 fill-current" />}
                  </button>
                  <button
                    type="button"
                    onClick={onToggleInternalMute}
                    aria-label="Silenciar"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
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
                    max={100}
                    value={Math.round(Math.min(1, internalVolume) * 100)}
                    onChange={(e) => onChangeInternalVolume(Number(e.target.value) / 100)}
                    className="w-20 accent-white"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  {[0.75, 1, 1.25, 1.5, 2].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRate(r)}
                      className={`rounded-full px-2 py-0.5 font-mono-tabular text-[11px] font-semibold ${
                        rate === r ? 'bg-indigo-500 text-white' : 'bg-white/10 text-white/75'
                      }`}
                    >
                      {r}x
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    aria-label="Pantalla completa"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/24"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="flex aspect-video flex-col items-center justify-center gap-3 p-6 text-center text-white/65">
            <Film className="h-12 w-12 opacity-45" />
            <p className="max-w-xs text-xs">
              Carga videos reales de tu dispositivo para reproducirlos con control de velocidad, pantalla completa y volumen interno.
            </p>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="rounded-full bg-white/15 px-4 py-2 text-xs font-semibold text-white hover:bg-white/25"
            >
              Elegir videos
            </button>
          </div>
        )}
      </div>

      {/* Playlist */}
      {videos.length > 0 && (
        <div className="flex flex-col gap-1.5">
          {videos.map((v) => {
            const active = v.id === activeId;
            return (
              <div
                key={v.id}
                className={`flex items-center justify-between gap-2 rounded-2xl px-3 py-2 ${
                  active ? 'bg-indigo-500/25 border border-indigo-300/40' : 'bg-white/6 border border-white/10'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveId(v.id);
                    setCurrentTime(0);
                    setVideoError(null);
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="truncate text-xs font-semibold text-white">{v.name}</div>
                  <div className="text-[10px] text-white/55">
                    {(v.sizeBytes / (1024 * 1024)).toFixed(1)} MB
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => removeVideo(v.id)}
                  aria-label="Quitar video"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-rose-300 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
