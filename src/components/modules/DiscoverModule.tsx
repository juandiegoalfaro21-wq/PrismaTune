import React, { useState } from 'react';
import {
  Compass,
  Disc3,
  Loader2,
  Music2,
  Radio,
  Search,
  Sparkles,
} from 'lucide-react';
import { AppModuleId, Track } from '../../types/prismatune';

interface DiscoverModuleProps {
  liquidGlass: boolean;
  activeTrack: Track | null;
  onNavigate: (mod: AppModuleId) => void;
}

interface AiMusicResponse {
  summary: string;
  bpmEstimate?: string;
  musicalKey?: string;
  mood?: string;
  chords?: string[];
  suggestions: Array<{ title: string; artist: string; reason: string }>;
}

const WORLD_GENRES = [
  'Pop', 'Rock', 'Electrónica', 'Urbana / Reggaetón', 'Latina / Salsa',
  'Tropical / Cumbia', 'Jazz', 'Clásica', 'Metal', 'Alternativa',
  'Folclórica', 'Africana / Afrobeats', 'Asiática / K-Pop', 'Caribeña / Reggae',
  'Religiosa / Gospel', 'Ambiental / Chill', 'Bandas Sonoras', 'Videojuegos',
];

export const DiscoverModule: React.FC<DiscoverModuleProps> = ({
  liquidGlass,
  activeTrack,
  onNavigate,
}) => {
  const [prompt, setPrompt] = useState('');
  const [mode, setMode] = useState<'recommend' | 'analyze' | 'playlist'>('recommend');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiMusicResponse | null>(null);

  const askAi = async (customPrompt?: string, customMode?: 'recommend' | 'analyze' | 'playlist') => {
    const q = (customPrompt ?? prompt).trim();
    const m = customMode ?? mode;
    if (!q && m !== 'analyze') return;
    setLoading(true);
    setError(null);
    try {
      const resp = await fetch('/api/ai/music-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: q,
          mode: m,
          track: activeTrack
            ? { title: activeTrack.title, artist: activeTrack.artist, genre: activeTrack.genre }
            : null,
        }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setError(data?.error || 'No se pudo obtener respuesta de IA.');
        setResult(null);
      } else {
        setResult(data as AiMusicResponse);
      }
    } catch {
      setError('Sin conexión con el servicio de IA musical.');
    } finally {
      setLoading(false);
    }
  };

  const surface = liquidGlass
    ? 'border border-white/18 bg-black/42 backdrop-blur-2xl'
    : 'border border-white/12 bg-[#0d1118]';

  return (
    <div className="flex flex-1 flex-col gap-4 p-4 text-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-bold text-white">
            Descubrimiento & IA Musical
          </h2>
          <p className="text-xs text-slate-400">
            Recomendaciones reales, análisis de BPM/tonalidad/acordes y biblioteca de géneros del mundo
          </p>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => onNavigate('radio')}
            className="flex items-center gap-1 rounded-full bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/30"
          >
            <Radio className="h-3.5 w-3.5" /> Radio CR
          </button>
          <button
            type="button"
            onClick={() => onNavigate('spotify')}
            className="flex items-center gap-1 rounded-full bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/30"
          >
            <Disc3 className="h-3.5 w-3.5" /> Spotify
          </button>
        </div>
      </div>

      {/* AI Music Assistant Card */}
      <div className={`flex flex-col gap-3 rounded-3xl p-4 ${surface}`}>
        <div className="flex flex-wrap items-center gap-2">
          <Sparkles className="h-4 w-4 text-amber-300" />
          <span className="text-sm font-bold">Asistente Musical con IA</span>
          <div className="ml-auto flex gap-1.5">
            {[
              { id: 'recommend' as const, label: 'Recomendar' },
              { id: 'analyze' as const, label: 'BPM / Acordes' },
              { id: 'playlist' as const, label: 'Crear Lista' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setMode(t.id)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  mode === t.id ? 'bg-amber-400 text-slate-950' : 'bg-white/8 text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-2">
          <div className="flex flex-1 items-center gap-2 rounded-2xl border border-white/15 bg-black/45 px-3">
            <Search className="h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void askAi();
              }}
              placeholder={
                mode === 'analyze' && activeTrack
                  ? `Analizar "${activeTrack.title}" de ${activeTrack.artist}...`
                  : 'Ej: Música tranquila para manejar de noche bajo la lluvia...'
              }
              className="h-11 min-w-0 flex-1 bg-transparent text-xs text-white outline-none placeholder:text-slate-400"
            />
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void askAi()}
            className="flex h-11 items-center gap-1.5 rounded-2xl bg-gradient-to-r from-amber-400 to-rose-500 px-4 text-xs font-bold text-slate-950 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>Consultar</span>
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-400/35 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        {result && (
          <div className="flex flex-col gap-3 rounded-2xl border border-white/12 bg-black/35 p-3.5">
            <p className="text-xs leading-relaxed text-slate-100">{result.summary}</p>
            {(result.bpmEstimate || result.musicalKey || result.mood) && (
              <div className="flex flex-wrap gap-2 text-[11px]">
                {result.bpmEstimate && (
                  <span className="rounded-full bg-cyan-500/20 px-2.5 py-1 font-semibold text-cyan-200">
                    BPM: {result.bpmEstimate}
                  </span>
                )}
                {result.musicalKey && (
                  <span className="rounded-full bg-violet-500/20 px-2.5 py-1 font-semibold text-violet-200">
                    Tono: {result.musicalKey}
                  </span>
                )}
                {result.mood && (
                  <span className="rounded-full bg-amber-500/20 px-2.5 py-1 font-semibold text-amber-200">
                    Ambiente: {result.mood}
                  </span>
                )}
              </div>
            )}
            {result.chords && result.chords.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-slate-400">Acordes:</span>
                {result.chords.map((c, i) => (
                  <span
                    key={`${c}-${i}`}
                    className="rounded-lg border border-white/15 bg-white/8 px-2 py-0.5 font-mono-tabular font-bold text-white"
                  >
                    {c}
                  </span>
                ))}
              </div>
            )}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {result.suggestions.map((s, i) => (
                <div
                  key={`${s.title}-${i}`}
                  className="flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.04] p-2.5"
                >
                  <Music2 className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-white">{s.title}</div>
                    <div className="truncate text-[11px] text-amber-200/90">{s.artist}</div>
                    <div className="text-[11px] text-slate-400">{s.reason}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* World Genres & Subgenres Explorer */}
      <div className={`flex flex-col gap-3 rounded-3xl p-4 ${surface}`}>
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 text-cyan-300" />
          <span className="text-sm font-bold">Géneros & Subgéneros del Mundo</span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-6">
          {WORLD_GENRES.map((genre) => (
            <button
              key={genre}
              type="button"
              onClick={() => {
                setMode('recommend');
                setPrompt(`Recomiéndame lo mejor de ${genre} actual y clásico`);
                void askAi(`Recomiéndame lo mejor de ${genre} actual y clásico`, 'recommend');
              }}
              className="press-spring rounded-2xl border border-white/12 bg-gradient-to-br from-white/10 to-white/[0.03] px-3 py-3 text-left text-xs font-semibold text-white hover:border-cyan-400/50 hover:from-cyan-500/20"
            >
              {genre}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
