import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type Hls from 'hls.js';
import {
  Loader2,
  Pause,
  Play,
  Radio,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';

interface WebRadioModuleProps {
  liquidGlass: boolean;
  christmasMode: boolean;
  isOnline: boolean;
  volume: number;
  muted: boolean;
  onChangeVolume: (vol: number) => void;
  onToggleMute: () => void;
  onPauseMainAudio: () => void;
}

interface RadioStation {
  id: string;
  name: string;
  frequency: string;
  country: string;
  streamUrl: string;
  isHls?: boolean;
  requiresProxy?: boolean;
  isBackup?: boolean;
}

const COSTA_RICA_STATIONS: RadioStation[] = [
  {
    id: 'cr-colosal-883',
    name: 'Colosal FM',
    frequency: '88.3 FM',
    country: 'Costa Rica',
    streamUrl: 'https://5eac7b031d945.streamlock.net/canal3/canal3/playlist.m3u8',
    isHls: true,
  },
  {
    id: 'cr-hit-1047',
    name: 'Radio Hit',
    frequency: '104.7 FM',
    country: 'Costa Rica',
    streamUrl: 'https://live.turadio.stream:7004/stream?type=http&nocache=596',
  },
  {
    id: 'cr-103-1031',
    name: '103 FM',
    frequency: '103.1 FM',
    country: 'Costa Rica',
    streamUrl: 'https://playerservices.streamtheworld.com/api/livestream-redirect/CRC_103_1AAC.aac',
  },
  {
    id: 'cr-azul-999',
    name: 'Azul 99.9 FM',
    frequency: '99.9 FM',
    country: 'Costa Rica',
    streamUrl: 'https://playerservices.streamtheworld.com/api/livestream-redirect/CRC_999AAC.aac',
  },
  {
    id: 'cr-amor-939',
    name: 'Amor FM',
    frequency: '93.9 FM',
    country: 'Costa Rica',
    streamUrl: 'https://player.hostingtico.com/proxy/8094',
  },
  {
    id: 'cr-947',
    name: 'Nueve Cuatro Siete',
    frequency: '94.7 FM',
    country: 'Costa Rica',
    streamUrl: 'https://playerservices.streamtheworld.com/api/livestream-redirect/CRC_947AAC.aac',
  },
  {
    id: 'cr-columbia-927',
    name: 'Columbia Estéreo',
    frequency: '92.7 FM',
    country: 'Costa Rica',
    streamUrl: 'https://s5.radio.co/sca838cc60/listen',
  },
  {
    id: 'cr-maria-1007',
    name: 'Radio María Costa Rica',
    frequency: '100.7 FM',
    country: 'Costa Rica',
    streamUrl: 'http://dreamsiteradiocp2.com:8044/stream',
    requiresProxy: true,
  },
  {
    id: 'cr-musical-975',
    name: 'Radio Musical',
    frequency: '97.5 FM',
    country: 'Costa Rica',
    streamUrl: 'https://live.turadio.stream:7005/stream?type=http&nocache=596',
  },
  {
    id: 'cr-planet-1075',
    name: 'Planet',
    frequency: '107.5 FM',
    country: 'Costa Rica',
    streamUrl: 'https://stream20.usastreams.com/8094/stream',
  },
];

const BACKUP_STATIONS: RadioStation[] = [
  {
    id: 'backup-fiesta-latina-891',
    name: 'Fiesta Latina',
    frequency: '89.1 FM',
    country: 'Respaldo · Español',
    streamUrl: 'https://radios.solumedia.com/6596/stream',
    isBackup: true,
  },
  {
    id: 'backup-los40-chile',
    name: 'Fiesta Mexicana',
    frequency: '102.3 FM',
    country: 'Respaldo · Español',
    streamUrl: 'https://stream.zeno.fm/wghs2vb6dkhvv',
    isBackup: true,
  },
];

const ALL_STATIONS: RadioStation[] = [...COSTA_RICA_STATIONS, ...BACKUP_STATIONS];

export const WebRadioModule: React.FC<WebRadioModuleProps> = ({
  liquidGlass,
  christmasMode,
  isOnline,
  volume,
  muted,
  onChangeVolume,
  onToggleMute,
  onPauseMainAudio,
}) => {
  const [activeId, setActiveId] = useState<string>(COSTA_RICA_STATIONS[0].id);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [usingProxy, setUsingProxy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hlsVideoRef = useRef<HTMLVideoElement | null>(null);
  const hlsInstanceRef = useRef<Hls | null>(null);
  const activeAttemptRef = useRef(0);

  const surface = liquidGlass ? 'glass-surface-subtle' : 'flat-surface-subtle';
  const card = liquidGlass ? 'glass-surface' : 'flat-surface';

  const effectiveVolume = muted ? 0 : Math.max(0, Math.min(1, volume));
  const activeStation = useMemo(
    () => ALL_STATIONS.find((s) => s.id === activeId) || COSTA_RICA_STATIONS[0],
    [activeId]
  );

  const stopAllMedia = useCallback(() => {
    if (hlsInstanceRef.current) {
      try {
        hlsInstanceRef.current.stopLoad();
        hlsInstanceRef.current.detachMedia();
        hlsInstanceRef.current.destroy();
      } catch {
        // ignore
      }
      hlsInstanceRef.current = null;
    }
    if (hlsVideoRef.current) {
      try {
        hlsVideoRef.current.pause();
        hlsVideoRef.current.srcObject = null;
        hlsVideoRef.current.removeAttribute('src');
        hlsVideoRef.current.load();
      } catch {
        // ignore
      }
    }
    if (audioRef.current) {
      try {
        audioRef.current.onplaying = null;
        audioRef.current.onerror = null;
        audioRef.current.pause();
        audioRef.current.srcObject = null;
        audioRef.current.removeAttribute('src');
        audioRef.current.load();
      } catch {
        // ignore
      }
    }
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = effectiveVolume;
    }
    if (hlsVideoRef.current) {
      hlsVideoRef.current.volume = effectiveVolume;
    }
  }, [effectiveVolume]);

  useEffect(() => {
    const handleStopExternal = () => {
      activeAttemptRef.current += 1;
      stopAllMedia();
      setIsPlaying(false);
      setIsBuffering(false);
    };
    window.addEventListener('prismatune:stop-external-audio', handleStopExternal);
    window.addEventListener('prismatune:stop-radio', handleStopExternal);
    return () => {
      window.removeEventListener('prismatune:stop-external-audio', handleStopExternal);
      window.removeEventListener('prismatune:stop-radio', handleStopExternal);
      activeAttemptRef.current += 1;
      stopAllMedia();
    };
  }, [stopAllMedia]);

  const startStationStream = useCallback(
    async (station: RadioStation, forceProxy: boolean, attemptId: number) => {
      stopAllMedia();
      if (attemptId !== activeAttemptRef.current) return;

      const isLocalFile = typeof window !== 'undefined' && window.location.protocol === 'file:';
      const useProxy =
        !isLocalFile &&
        (forceProxy || Boolean(station.requiresProxy) || station.streamUrl.startsWith('http://'));
      const streamSrc = useProxy
        ? `/api/radio/stream/${encodeURIComponent(station.id)}`
        : station.streamUrl;

      setUsingProxy(useProxy);
      setIsBuffering(true);
      setIsPlaying(false);
      setError(null);

      // HLS (.m3u8) playback inside hidden <video> so AAC+AVC or AAC-only streams play natively across all browsers
      if (station.isHls) {
        const videoEl = hlsVideoRef.current;
        if (!videoEl) return;
        videoEl.volume = effectiveVolume;

        let HlsLib: typeof Hls;
        try {
          ({ default: HlsLib } = await import('hls.js'));
        } catch {
          if (attemptId !== activeAttemptRef.current) return;
          setIsBuffering(false);
          setIsPlaying(false);
          setError(`No se pudo cargar el reproductor HLS para ${station.name}. Prueba otra emisora.`);
          return;
        }
        if (attemptId !== activeAttemptRef.current) return;

        if (HlsLib.isSupported()) {
          const hls = new HlsLib({
            enableWorker: true,
            lowLatencyMode: true,
            backBufferLength: 15,
          });
          hlsInstanceRef.current = hls;

          hls.on(HlsLib.Events.MANIFEST_PARSED, () => {
            if (attemptId !== activeAttemptRef.current) return;
            videoEl
              .play()
              .then(() => {
                if (attemptId !== activeAttemptRef.current) return;
                setIsBuffering(false);
                setIsPlaying(true);
              })
              .catch(() => {
                if (attemptId !== activeAttemptRef.current) return;
                setIsBuffering(false);
                setIsPlaying(false);
                setError(`Toca Play nuevamente para iniciar ${station.name}.`);
              });
          });

          hls.on(HlsLib.Events.ERROR, (_evt, data) => {
            if (!data.fatal || attemptId !== activeAttemptRef.current) return;
            if (!forceProxy) {
              startStationStream(station, true, attemptId);
            } else {
              hls.destroy();
              hlsInstanceRef.current = null;
              setIsBuffering(false);
              setIsPlaying(false);
              setError(
                `No se pudo sintonizar ${station.name}. Prueba otra emisora o usa una de respaldo.`
              );
            }
          });

          hls.loadSource(streamSrc);
          hls.attachMedia(videoEl);
          return;
        }

        // Safari / iOS native HLS fallback
        if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
          videoEl.src = streamSrc;
          videoEl.load();
          videoEl
            .play()
            .then(() => {
              if (attemptId !== activeAttemptRef.current) return;
              setIsBuffering(false);
              setIsPlaying(true);
            })
            .catch(() => {
              if (attemptId !== activeAttemptRef.current) return;
              if (!forceProxy) {
                startStationStream(station, true, attemptId);
              } else {
                setIsBuffering(false);
                setIsPlaying(false);
                setError(`No se pudo sintonizar ${station.name}. Prueba otra emisora.`);
              }
            });
          return;
        }
      }

      // Standard MP3 / AAC live stream
      const audio = audioRef.current;
      if (!audio) return;

      let retriedViaProxy = false;
      const retryViaProxyOnce = () => {
        if (forceProxy || retriedViaProxy || attemptId !== activeAttemptRef.current) return false;
        retriedViaProxy = true;
        startStationStream(station, true, attemptId);
        return true;
      };

      const handlePlaying = () => {
        if (attemptId !== activeAttemptRef.current) return;
        setIsBuffering(false);
        setIsPlaying(true);
        setError(null);
      };

      const handleError = () => {
        if (attemptId !== activeAttemptRef.current) return;
        if (retryViaProxyOnce()) return;
        setIsBuffering(false);
        setIsPlaying(false);
        setError(
          `No se pudo conectar con ${station.name} (${station.frequency}). Puedes probar otra emisora o una de respaldo.`
        );
      };

      audio.onplaying = handlePlaying;
      audio.onerror = handleError;
      audio.src = streamSrc;
      audio.volume = effectiveVolume;
      audio.load();

      try {
        await audio.play();
        if (attemptId !== activeAttemptRef.current) return;
        setIsBuffering(false);
        setIsPlaying(true);
      } catch (err) {
        if (attemptId !== activeAttemptRef.current) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (retryViaProxyOnce()) return;
        setIsBuffering(false);
        setIsPlaying(false);
        setError(
          `No se pudo reproducir ${station.name}. Intenta con otra emisora o usa una de respaldo.`
        );
      }
    },
    [effectiveVolume, stopAllMedia]
  );

  const selectStation = (station: RadioStation, toggleIfCurrent = true) => {
    if (!isOnline) {
      setError('Se requiere conexión a Internet para sintonizar emisoras en vivo.');
      return;
    }

    if (toggleIfCurrent && activeId === station.id && (isPlaying || isBuffering)) {
      activeAttemptRef.current += 1;
      stopAllMedia();
      setIsPlaying(false);
      setIsBuffering(false);
      return;
    }

    onPauseMainAudio();
    setActiveId(station.id);
    activeAttemptRef.current += 1;
    const attemptId = activeAttemptRef.current;
    startStationStream(station, false, attemptId);
  };

  const stepStation = (dir: -1 | 1) => {
    const idx = ALL_STATIONS.findIndex((s) => s.id === activeId);
    const currentIdx = idx === -1 ? 0 : idx;
    const nextIdx = (currentIdx + dir + ALL_STATIONS.length) % ALL_STATIONS.length;
    selectStation(ALL_STATIONS[nextIdx], false);
  };

  return (
    <div className="flex flex-1 flex-col gap-3 px-4 py-3">
      <audio ref={audioRef} preload="none" />
      <video ref={hlsVideoRef} playsInline className="pointer-events-none fixed h-0 w-0 opacity-0" />

      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">Radio FM Costa Rica</h2>
          <p className="text-xs text-slate-400">
            Emisoras reales en vivo · Reproducción integrada sin salir de la app
          </p>
        </div>
        {usingProxy && (
          <span
            title="Enlace asegurado mediante proxy HTTPS integrado"
            className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-200"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>HTTPS Proxy</span>
          </span>
        )}
      </div>

      {!isOnline && (
        <div
          className={`anim-popover-enter flex items-center gap-2 rounded-2xl p-3 text-xs text-amber-200 ${surface}`}
        >
          <WifiOff className="h-4 w-4 text-amber-400" />
          <span>Conéctate a Internet para sintonizar las emisoras en vivo.</span>
        </div>
      )}

      {/* Now Playing + Internal Radio Controls */}
      <div className={`rounded-3xl p-4 ${card}`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border ${
                christmasMode
                  ? 'border-emerald-400/35 bg-gradient-to-br from-emerald-500/30 to-rose-500/25 text-emerald-200'
                  : 'border-cyan-400/35 bg-gradient-to-br from-cyan-500/30 to-blue-600/25 text-cyan-200'
              }`}
            >
              {isBuffering ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Radio className="h-5 w-5" />
              )}
              {isPlaying && (
                <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono-tabular text-[10px] font-bold text-cyan-200">
                  {activeStation.frequency}
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {isBuffering ? 'Conectando...' : isPlaying ? 'En vivo' : 'Lista'}
                </span>
              </div>
              <div className="mt-0.5 truncate font-display text-base font-bold text-white">
                {activeStation.name}
              </div>
              <div className="truncate text-[11px] text-slate-400">{activeStation.country}</div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              disabled={!isOnline}
              onClick={() => stepStation(-1)}
              aria-label="Emisora anterior"
              className={`press-spring flex h-10 w-10 items-center justify-center rounded-full text-slate-200 hover:text-white disabled:opacity-45 ${surface}`}
            >
              <SkipBack className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={!isOnline}
              onClick={() => selectStation(activeStation, true)}
              aria-label={isPlaying ? 'Pausar radio' : 'Reproducir radio'}
              className="press-spring flex h-11 w-11 items-center justify-center rounded-full bg-rose-600 text-white shadow-[0_6px_18px_rgba(225,29,72,0.45)] hover:bg-rose-500 disabled:opacity-50"
            >
              {isBuffering ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : isPlaying ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="h-4 w-4 translate-x-0.5 fill-current" />
              )}
            </button>
            <button
              type="button"
              disabled={!isOnline}
              onClick={() => stepStation(1)}
              aria-label="Siguiente emisora"
              className={`press-spring flex h-10 w-10 items-center justify-center rounded-full text-slate-200 hover:text-white disabled:opacity-45 ${surface}`}
            >
              <SkipForward className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Internal Volume Control */}
        <div className="mt-3 flex items-center gap-2.5 border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Activar sonido' : 'Silenciar radio'}
            className="press-spring flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-slate-200 hover:text-white"
          >
            {muted || effectiveVolume === 0 ? (
              <VolumeX className="h-4 w-4 text-rose-300" />
            ) : (
              <Volume2 className="h-4 w-4 text-cyan-300" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(effectiveVolume * 100)}
            onChange={(e) => onChangeVolume(Number(e.target.value) / 100)}
            aria-label="Volumen interno de la radio"
            className="h-1.5 w-full cursor-pointer accent-rose-500"
          />
          <span className="w-10 text-right font-mono-tabular text-[11px] font-semibold text-slate-300">
            {Math.round(effectiveVolume * 100)}%
          </span>
        </div>
      </div>

      {error && (
        <div className="anim-popover-enter flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2.5 text-xs text-amber-100">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => selectStation(BACKUP_STATIONS[0], false)}
            className="press-spring rounded-lg bg-amber-500/30 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-500/45"
          >
            Usar respaldo
          </button>
        </div>
      )}

      {/* Costa Rica Stations */}
      <div className="flex flex-col gap-1.5">
        <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Costa Rica en vivo ({COSTA_RICA_STATIONS.length})
        </div>
        <div className="flex flex-col gap-2">
          {COSTA_RICA_STATIONS.map((st, idx) => {
            const active = activeId === st.id;
            return (
              <button
                key={st.id}
                type="button"
                disabled={!isOnline}
                onClick={() => selectStation(st, true)}
                style={{ '--stagger': Math.min(idx, 12) } as React.CSSProperties}
                className={`anim-card-stagger press-spring flex items-center justify-between gap-3 rounded-2xl p-3 text-left transition-all duration-200 disabled:opacity-50 ${
                  active
                    ? 'border border-rose-400/50 bg-rose-500/15 shadow-[0_8px_22px_rgba(225,29,72,0.18)]'
                    : `${surface} hover:bg-white/10`
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={`flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl font-mono-tabular text-[10px] font-bold leading-tight ${
                      active
                        ? 'bg-rose-500/30 text-rose-100'
                        : 'bg-cyan-500/20 text-cyan-200'
                    }`}
                  >
                    <span>{st.frequency.replace(' FM', '')}</span>
                    <span className="text-[8px] opacity-80">FM</span>
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-white">{st.name}</div>
                    <div className="truncate text-xs text-slate-400">
                      {st.frequency} · {st.country}
                    </div>
                  </div>
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white">
                  {active && isBuffering ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : active && isPlaying ? (
                    <Pause className="h-4 w-4 fill-current" />
                  ) : (
                    <Play className="h-4 w-4 translate-x-0.5 fill-current" />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Backup Spanish Stations */}
      <div className="mt-1 flex flex-col gap-1.5">
        <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Emisoras de respaldo en español
        </div>
        <div className="flex flex-col gap-2">
          {BACKUP_STATIONS.map((st, idx) => {
            const active = activeId === st.id;
            return (
              <button
                key={st.id}
                type="button"
                disabled={!isOnline}
                onClick={() => selectStation(st, true)}
                style={{ '--stagger': Math.min(idx + 10, 12) } as React.CSSProperties}
                className={`anim-card-stagger press-spring flex items-center justify-between gap-3 rounded-2xl p-3 text-left transition-all duration-200 disabled:opacity-50 ${
                  active
                    ? 'border border-amber-400/50 bg-amber-500/15'
                    : `${surface} hover:bg-white/10`
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-amber-500/20 font-mono-tabular text-[10px] font-bold leading-tight text-amber-200">
                    <span>{st.frequency.replace(' FM', '')}</span>
                    <span className="text-[8px] opacity-80">FM</span>
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-white">{st.name}</div>
                    <div className="truncate text-xs text-slate-400">
                      {st.frequency} · {st.country}
                    </div>
                  </div>
                </div>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white">
                  {active && isBuffering ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : active && isPlaying ? (
                    <Pause className="h-4 w-4 fill-current" />
                  ) : (
                    <Play className="h-4 w-4 translate-x-0.5 fill-current" />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
