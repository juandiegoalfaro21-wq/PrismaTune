import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Headphones,
  Loader2,
  Pause,
  Play,
  Podcast,
  Rss,
} from 'lucide-react';
import { PodcastEpisode } from '../../types/prismatune';

interface PodcastsModuleProps {
  liquidGlass: boolean;
  internalVolume: number;
  internalMuted: boolean;
  onPauseMainAudio: () => void;
}

const PRESET_FEEDS = [
  { name: 'Radio Ambulante (NPR)', url: 'https://feeds.npr.org/510315/podcast.xml' },
  { name: 'TED en Español', url: 'https://feeds.feedburner.com/TEDEnEspanol' },
  { name: 'Song Exploder (Música)', url: 'https://feeds.songexploder.net/songexploder' },
];

const POD_PROGRESS_KEY = 'prismatune_podcast_positions_v1';

export const PodcastsModule: React.FC<PodcastsModuleProps> = ({
  liquidGlass,
  internalVolume,
  internalMuted,
  onPauseMainAudio,
}) => {
  const [feedUrl, setFeedUrl] = useState(PRESET_FEEDS[0].url);
  const [showTitle, setShowTitle] = useState('');
  const [episodes, setEpisodes] = useState<PodcastEpisode[]>([]);
  const [activeEp, setActiveEp] = useState<PodcastEpisode | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [positions, setPositions] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(localStorage.getItem(POD_PROGRESS_KEY) || '{}');
    } catch {
      return {};
    }
  });
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const positionsRef = useRef<Record<string, number>>(positions);
  const lastSavedRef = useRef<number>(0);

  useEffect(() => {
    positionsRef.current = positions;
  }, [positions]);

  const flushPositions = () => {
    try {
      localStorage.setItem(POD_PROGRESS_KEY, JSON.stringify(positionsRef.current));
    } catch {
      // ignore quota
    }
  };

  useEffect(() => {
    const onStopExternal = (ev: Event) => {
      const detail = (ev as CustomEvent<{ source?: string }>).detail;
      if (detail?.source === 'podcasts') return;
      if (audioRef.current) {
        audioRef.current.pause();
      }
      setPlaying(false);
    };
    window.addEventListener('prismatune:stop-external-audio', onStopExternal);
    return () => {
      window.removeEventListener('prismatune:stop-external-audio', onStopExternal);
      flushPositions();
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = internalMuted ? 0 : Math.min(1, internalVolume);
      audioRef.current.playbackRate = speed;
    }
  }, [internalVolume, internalMuted, speed]);

  const loadFeed = async (urlToLoad: string) => {
    const clean = urlToLoad.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch(`/api/podcasts/feed?url=${encodeURIComponent(clean)}`);
      const data = await resp.json();
      if (!resp.ok) {
        setError(data?.error || 'No se pudo cargar este feed RSS.');
      } else {
        setShowTitle(data.showTitle || 'Podcast');
        setEpisodes(data.episodes || []);
      }
    } catch {
      setError('No se pudo conectar al servidor para leer el feed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadFeed(PRESET_FEEDS[0].url);
  }, []);

  const playEpisode = (ep: PodcastEpisode) => {
    onPauseMainAudio();
    window.dispatchEvent(
      new CustomEvent('prismatune:stop-external-audio', { detail: { source: 'podcasts' } })
    );
    window.dispatchEvent(new Event('prismatune:stop-radio'));
    if (activeEp?.id === ep.id && audioRef.current) {
      if (playing) {
        audioRef.current.pause();
        flushPositions();
        setPlaying(false);
      } else {
        void audioRef.current.play().catch(() => {});
        setPlaying(true);
      }
      return;
    }
    setActiveEp(ep);
    setTimeout(() => {
      if (!audioRef.current) return;
      audioRef.current.src = ep.audioUrl;
      audioRef.current.playbackRate = speed;
      const saved = positionsRef.current[ep.audioUrl] || 0;
      if (saved > 5) audioRef.current.currentTime = saved;
      void audioRef.current.play().then(() => setPlaying(true)).catch(() => {
        setError('Este episodio no permitió reproducción directa en el navegador.');
      });
    }, 30);
  };

  const savePosition = (url: string, sec: number, force = false) => {
    const floored = Math.floor(sec);
    if (!force && positionsRef.current[url] === floored) return;
    positionsRef.current = { ...positionsRef.current, [url]: floored };
    const now = Date.now();
    if (force || now - lastSavedRef.current >= 4000) {
      lastSavedRef.current = now;
      setPositions(positionsRef.current);
      flushPositions();
    }
  };

  const surface = liquidGlass
    ? 'border border-white/18 bg-black/42 backdrop-blur-2xl'
    : 'border border-white/12 bg-[#0d1118]';

  return (
    <div className="flex flex-1 flex-col gap-4 p-4 text-white">
      <div>
        <h2 className="font-display text-xl font-bold">Podcasts & Audiolibros</h2>
        <p className="text-xs text-slate-400">
          Feeds RSS reales con velocidad ajustable, marcadores y continuar donde quedaste
        </p>
      </div>

      {/* RSS Loader */}
      <div className={`flex flex-col gap-2.5 rounded-3xl p-4 ${surface}`}>
        <div className="flex flex-wrap gap-1.5">
          {PRESET_FEEDS.map((f) => (
            <button
              key={f.url}
              type="button"
              onClick={() => {
                setFeedUrl(f.url);
                void loadFeed(f.url);
              }}
              className="rounded-full border border-white/15 bg-white/8 px-3 py-1 text-[11px] font-semibold hover:bg-white/16"
            >
              {f.name}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <div className="flex flex-1 items-center gap-2 rounded-2xl border border-white/15 bg-black/45 px-3">
            <Rss className="h-4 w-4 text-amber-300" />
            <input
              type="url"
              value={feedUrl}
              onChange={(e) => setFeedUrl(e.target.value)}
              placeholder="Pega cualquier enlace RSS de podcast..."
              className="h-10 min-w-0 flex-1 bg-transparent text-xs text-white outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => void loadFeed(feedUrl)}
            className="flex h-10 items-center gap-1.5 rounded-2xl bg-amber-400 px-4 text-xs font-bold text-slate-950"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Podcast className="h-4 w-4" />}
            <span>Cargar</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-400/35 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Active Episode Mini Player */}
      {activeEp && (
        <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3.5 ${surface}`}>
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Headphones className="h-8 w-8 shrink-0 text-amber-300" />
            <div className="min-w-0">
              <div className="truncate text-xs font-bold">{activeEp.title}</div>
              <div className="truncate text-[11px] text-slate-400">{activeEp.showTitle}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {[0.8, 1, 1.25, 1.5, 2].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                className={`rounded-lg px-2 py-1 font-mono-tabular text-[10px] font-bold ${
                  speed === s ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-300'
                }`}
              >
                {s}x
              </button>
            ))}
            <button
              type="button"
              onClick={() => playEpisode(activeEp)}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-950"
            >
              {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 translate-x-0.5" />}
            </button>
          </div>
        </div>
      )}

      <audio
        ref={audioRef}
        onTimeUpdate={(e) => {
          if (activeEp) savePosition(activeEp.audioUrl, e.currentTarget.currentTime);
        }}
        onPause={(e) => {
          if (activeEp) savePosition(activeEp.audioUrl, e.currentTarget.currentTime, true);
          setPlaying(false);
        }}
        onEnded={() => {
          if (activeEp) savePosition(activeEp.audioUrl, 0, true);
          setPlaying(false);
        }}
      />

      {/* Episodes List */}
      <div className="flex flex-col gap-2">
        {showTitle && <div className="text-xs font-bold text-amber-200">{showTitle}</div>}
        {episodes.map((ep) => {
          const isCurrent = activeEp?.id === ep.id;
          const savedSec = positions[ep.audioUrl] || 0;
          return (
            <div
              key={ep.id}
              className={`flex items-center justify-between gap-3 rounded-2xl border p-3 ${
                isCurrent ? 'border-amber-400/50 bg-amber-500/12' : 'border-white/10 bg-white/[0.04]'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="truncate text-xs font-bold text-white">{ep.title}</div>
                <div className="line-clamp-2 text-[11px] text-slate-400">
                  {ep.description || ep.pubDate}
                </div>
                {savedSec > 10 && (
                  <span className="mt-1 inline-flex items-center gap-1 text-[10px] text-emerald-300">
                    <Bookmark className="h-3 w-3" /> Continuar en {Math.floor(savedSec / 60)}m {savedSec % 60}s
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => playEpisode(ep)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
              >
                {isCurrent && playing ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4 translate-x-0.5" />
                )}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};
