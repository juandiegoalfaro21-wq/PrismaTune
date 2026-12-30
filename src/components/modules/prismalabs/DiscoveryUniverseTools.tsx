import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Globe2,
  Heart,
  History,
  Loader2,
  Orbit,
  Play,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { audioEngine } from '../../../services/audioEngine';
import { EQConfig, Track } from '../../../types/prismatune';

interface DiscoveryProps {
  liquidGlass: boolean;
  tracks: Track[];
  activeTrack: Track | null;
  isPlaying: boolean;
  eq: EQConfig;
  onChangeEq: (eq: EQConfig) => void;
  onSelectTrack: (track: Track, autoPlay?: boolean) => void;
}

/* ==================== #7 INTELIGENCIA EMOCIONAL MUSICAL ==================== */
type MoodId = 'feliz' | 'relajado' | 'fiesta' | 'concentracion' | 'triste' | 'energia';

const MOODS: Array<{ id: MoodId; label: string; color: string; keywords: string[] }> = [
  { id: 'feliz', label: 'Feliz', color: 'from-amber-400/35 to-yellow-500/20', keywords: ['pop', 'alegre', 'sol', 'verano', 'happy', 'love', 'dance'] },
  { id: 'relajado', label: 'Relajado', color: 'from-teal-400/35 to-cyan-500/20', keywords: ['chill', 'lofi', 'lo-fi', 'jazz', 'acoustic', 'soft', 'relax', 'ambient'] },
  { id: 'fiesta', label: 'Fiesta', color: 'from-fuchsia-500/35 to-rose-500/20', keywords: ['reggaeton', 'salsa', 'cumbia', 'club', 'dj', 'party', 'edm', 'remix'] },
  { id: 'concentracion', label: 'Concentración', color: 'from-sky-500/35 to-indigo-500/20', keywords: ['classic', 'clasica', 'piano', 'focus', 'instrumental', 'study', 'soundtrack'] },
  { id: 'triste', label: 'Triste', color: 'from-slate-500/35 to-blue-900/30', keywords: ['sad', 'balada', 'blues', 'rain', 'lluvia', 'noche', 'triste', 'soul'] },
  { id: 'energia', label: 'Energía alta', color: 'from-orange-500/35 to-red-600/25', keywords: ['rock', 'metal', 'trap', 'gym', 'workout', 'hip', 'punk', 'power'] },
];

export const EmotionalMusicTool: React.FC<DiscoveryProps> = ({
  liquidGlass,
  tracks,
  activeTrack,
  isPlaying,
  onSelectTrack,
}) => {
  const [mood, setMood] = useState<MoodId>('feliz');
  const [liveEnergy, setLiveEnergy] = useState(0);
  const card = liquidGlass ? 'glass-surface' : 'flat-surface';

  useEffect(() => {
    const freq = new Uint8Array(64);
    const id = window.setInterval(() => {
      if (document.hidden) return;
      if (!isPlaying) {
        setLiveEnergy(0);
        return;
      }
      audioEngine.getFrequencyData(freq);
      const avg = freq.slice(0, 32).reduce((a, b) => a + b, 0) / (32 * 255);
      setLiveEnergy(Math.min(100, Math.round(avg * 145)));
    }, 260);
    return () => clearInterval(id);
  }, [isPlaying]);

  const activeMood = MOODS.find((m) => m.id === mood)!;

  const matchedTracks = useMemo(() => {
    const kw = activeMood.keywords;
    const exact = tracks.filter((t) => {
      const hay = `${t.title} ${t.artist} ${t.album} ${t.genre || ''} ${t.subgenre || ''}`.toLowerCase();
      return kw.some((k) => hay.includes(k));
    });
    return exact.length > 0 ? exact : tracks;
  }, [tracks, activeMood]);

  const detectedMoodLabel =
    liveEnergy >= 65
      ? 'Energía alta / Fiesta'
      : liveEnergy >= 38
      ? 'Feliz / Dinámico'
      : liveEnergy >= 12
      ? 'Relajado / Concentración'
      : 'En reposo';

  return (
    <div className={`flex flex-col gap-3 rounded-3xl p-4 ${card}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-semibold text-white">Inteligencia Emocional Musical</h3>
          <p className="text-[11px] text-slate-300">
            Detecta energía en vivo y filtra tu biblioteca por estado de ánimo.
          </p>
        </div>
        <span className="flex items-center gap-1 rounded-full bg-rose-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-rose-200">
          <Heart className="h-3 w-3" /> {detectedMoodLabel} ({liveEnergy}%)
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {MOODS.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => setMood(m.id)}
            className={`rounded-2xl border bg-gradient-to-br p-3 text-left text-sm font-semibold text-white transition ${m.color} ${
              mood === m.id ? 'border-white/70 ring-1 ring-white/40' : 'border-white/10 opacity-85 hover:opacity-100'
            }`}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
        <div className="mb-2 flex items-center justify-between text-xs text-slate-300">
          <span>{activeTrack ? `Sonando: ${activeTrack.title}` : 'Pistas sugeridas para este ambiente'}</span>
          <span className="font-mono-tabular">{matchedTracks.length} pistas</span>
        </div>
        {matchedTracks.length === 0 ? (
          <p className="py-3 text-center text-xs text-slate-400">
            Aún no hay música local cargada. Importa canciones para filtrarlas por emoción.
          </p>
        ) : (
          <div className="flex max-h-48 flex-col gap-1 overflow-y-auto">
            {matchedTracks.slice(0, 14).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTrack(t, true)}
                className="flex items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs hover:bg-white/10"
              >
                <div className="min-w-0">
                  <div className="truncate font-semibold text-white">{t.title}</div>
                  <div className="truncate text-[10px] text-slate-400">{t.artist}</div>
                </div>
                <Play className="h-3.5 w-3.5 shrink-0 text-rose-300" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/* ==================== #10 MÁQUINA DEL TIEMPO MUSICAL ==================== */
const DECADES = [
  { id: '1960s', label: '60s', theme: 'from-amber-700/50 via-orange-900/50 to-stone-950', desc: 'Rock clásico, soul, vinilo cálido y mono.', bands: [2, 2.5, 1.5, -1, -2.5] as [number, number, number, number, number] },
  { id: '1970s', label: '70s', theme: 'from-orange-600/45 via-amber-800/45 to-slate-950', desc: 'Disco, funk, rock progresivo y salsa brava.', bands: [3, 1.5, 0, 1, -0.5] as [number, number, number, number, number] },
  { id: '1980s', label: '80s', theme: 'from-fuchsia-600/50 via-indigo-800/55 to-slate-950', desc: 'Synth-pop, neón, rock en español y cajas de ritmo.', bands: [3.5, 0, -1.5, 2.5, 3.5] as [number, number, number, number, number] },
  { id: '1990s', label: '90s', theme: 'from-emerald-700/45 via-slate-800/60 to-zinc-950', desc: 'Grunge, hip-hop dorado, pop latino y eurodance.', bands: [4, 2, -1, 1.5, 2] as [number, number, number, number, number] },
  { id: '2000s', label: '2000s', theme: 'from-sky-600/45 via-blue-900/55 to-slate-950', desc: 'R&B, reggaetón clásico, emo-rock y electrónica.', bands: [4.5, 2, -1.5, 1.5, 2.5] as [number, number, number, number, number] },
  { id: 'actualidad', label: 'Hoy', theme: 'from-rose-600/45 via-purple-900/50 to-slate-950', desc: 'Hi-Res espacial, pop urbano, synthwave y afrobeat.', bands: [2, 0.5, 0, 1.5, 2] as [number, number, number, number, number] },
];

export const TimeMachineTool: React.FC<DiscoveryProps> = ({ liquidGlass, eq, onChangeEq }) => {
  const [decade, setDecade] = useState(DECADES[2]);
  const [region, setRegion] = useState('Latinoamérica');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ summary: string; suggestions: Array<{ title: string; artist: string; reason: string }> } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const card = liquidGlass ? 'glass-surface' : 'flat-surface';

  const travelTo = (d: (typeof DECADES)[number]) => {
    setDecade(d);
    onChangeEq({ ...eq, preset: 'custom', bands: d.bands });
  };

  const askAiEra = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/music-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'recommend',
          prompt: `Música icónica de los ${decade.label} en ${region}. Incluye clásicos representativos.`,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || 'Recomendaciones IA no disponibles (requiere motor/API).');
        return;
      }
      setResult({ summary: data.summary || '', suggestions: data.suggestions || [] });
    } catch {
      setError('Sin conexión con el servidor IA.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`flex flex-col gap-3 rounded-3xl bg-gradient-to-br p-4 transition-all duration-500 ${decade.theme} ${card}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display flex items-center gap-2 text-base font-semibold text-white">
            <History className="h-4 w-4 text-amber-300" /> Máquina del Tiempo Musical ({decade.label})
          </h3>
          <p className="text-[11px] text-slate-200">{decade.desc}</p>
        </div>
        <select
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          className="rounded-xl bg-black/45 px-2.5 py-1.5 text-xs text-white"
        >
          {['Latinoamérica', 'Costa Rica', 'EE. UU. / UK', 'España', 'Asia', 'Global'].map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {DECADES.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => travelTo(d)}
            className={`rounded-2xl border py-2.5 text-xs font-bold transition ${
              decade.id === d.id
                ? 'border-white/75 bg-white/25 text-white shadow-lg'
                : 'border-white/15 bg-black/25 text-slate-300 hover:bg-white/10'
            }`}
          >
            {d.label}
          </button>
        ))}
      </div>

      <button
        type="button"
        disabled={busy}
        onClick={askAiEra}
        className="flex items-center justify-center gap-2 rounded-2xl bg-white/18 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/26 disabled:opacity-50"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4 text-amber-300" />}
        <span>Explorar joyas de {decade.label} en {region} (IA)</span>
      </button>

      {error && <p className="text-xs text-amber-200">{error}</p>}
      {result && (
        <div className="flex flex-col gap-2 rounded-2xl bg-black/35 p-3 text-xs text-slate-200">
          <p>{result.summary}</p>
          {result.suggestions.slice(0, 6).map((s, i) => (
            <div key={i} className="rounded-xl bg-white/6 px-2.5 py-1.5">
              <b className="text-white">{s.title}</b> — {s.artist}
              <div className="text-[10px] text-slate-400">{s.reason}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/* ==================== #13 ATLAS MUSICAL MUNDIAL ==================== */
interface AtlasPlace {
  country: string;
  continent: string;
  x: number; // 0..1 map coord
  y: number;
  genres: string;
  instruments: string;
  artists: string;
  scaleHz: number[];
}

const ATLAS_PLACES: AtlasPlace[] = [
  { country: 'Costa Rica', continent: 'América', x: 0.25, y: 0.56, genres: 'Calypso limonense, Punta, Swing Criollo, Rock Tico', instruments: 'Marimba, quijongo, ocarina, guitarra', artists: 'Walter Ferguson, Debi Nova, Malpaís', scaleHz: [261.6, 329.6, 392.0, 440.0, 523.3] },
  { country: 'México', continent: 'América', x: 0.20, y: 0.45, genres: 'Mariachi, Bolero, Banda, Huapango', instruments: 'Guitarrón, vihuela, trompeta, arpa jarocha', artists: 'Juan Gabriel, Vicente Fernández, Natalia Lafourcade', scaleHz: [293.7, 370.0, 440.0, 493.9, 587.3] },
  { country: 'Brasil', continent: 'América', x: 0.34, y: 0.69, genres: 'Bossa Nova, Samba, MPB, Choro', instruments: 'Cavaquinho, pandeiro, berimbau, violão', artists: 'Tom Jobim, Elis Regina, Caetano Veloso', scaleHz: [261.6, 311.1, 392.0, 466.2, 523.3] },
  { country: 'Jamaica', continent: 'América', x: 0.27, y: 0.50, genres: 'Reggae, Ska, Dub, Dancehall', instruments: 'Bajo profundo, batería nyabinghi, órgano', artists: 'Bob Marley, Peter Tosh, Lee Perry', scaleHz: [220.0, 261.6, 329.6, 392.0, 440.0] },
  { country: 'Argentina', continent: 'América', x: 0.31, y: 0.82, genres: 'Tango, Folklore, Rock Nacional', instruments: 'Bandoneón, charango, bombo legüero', artists: 'Astor Piazzolla, Gustavo Cerati, Mercedes Sosa', scaleHz: [246.9, 293.7, 349.2, 415.3, 493.9] },
  { country: 'EE. UU.', continent: 'América', x: 0.19, y: 0.35, genres: 'Jazz, Blues, Hip-Hop, Soul, Country', instruments: 'Saxofón, guitarra eléctrica, contrabajo, MPC', artists: 'Miles Davis, Aretha Franklin, Kendrick Lamar', scaleHz: [233.1, 277.2, 311.1, 349.2, 415.3] },
  { country: 'España', continent: 'Europa', x: 0.47, y: 0.36, genres: 'Flamenco, Rumba, Indie, Pop Español', instruments: 'Guitarra flamenca, cajón, palmas, castañuelas', artists: 'Paco de Lucía, Camarón, Rosalía', scaleHz: [220.0, 233.1, 277.2, 293.7, 329.6] },
  { country: 'Irlanda', continent: 'Europa', x: 0.46, y: 0.27, genres: 'Música Celta, Folk Tradicional', instruments: 'Violín (fiddle), flauta tin whistle, bodhrán, arpa', artists: 'The Chieftains, Enya, U2', scaleHz: [293.7, 329.6, 392.0, 440.0, 493.9] },
  { country: 'Nigeria', continent: 'África', x: 0.51, y: 0.54, genres: 'Afrobeat, Afropop, Jùjú, Highlife', instruments: 'Talking drum, shekere, saxofón, metales', artists: 'Fela Kuti, Burna Boy, Wizkid', scaleHz: [261.6, 293.7, 329.6, 392.0, 440.0] },
  { country: 'Egipto', continent: 'África', x: 0.57, y: 0.43, genres: 'Maqam Árabe, Tarab, Shaabi', instruments: 'Oud, qanun, ney, darbuka', artists: 'Umm Kulthum, Amr Diab', scaleHz: [261.6, 277.2, 329.6, 349.2, 415.3] },
  { country: 'India', continent: 'Asia', x: 0.70, y: 0.48, genres: 'Raga Clásico, Bollywood, Tabla Fusion', instruments: 'Sitar, tabla, bansuri, tanpura', artists: 'Ravi Shankar, A.R. Rahman, Lata Mangeshkar', scaleHz: [261.6, 277.2, 329.6, 370.0, 392.0] },
  { country: 'Japón', continent: 'Asia', x: 0.85, y: 0.36, genres: 'Gagaku, City Pop, J-Pop, Electrónica', instruments: 'Koto, shamisen, shakuhachi, taiko', artists: 'Ryuichi Sakamoto, Joe Hisaishi, Mariya Takeuchi', scaleHz: [261.6, 293.7, 311.1, 392.0, 415.3] },
  { country: 'Corea del Sur', continent: 'Asia', x: 0.81, y: 0.37, genres: 'K-Pop, Pansori, K-Indie, Ballad', instruments: 'Gayageum, janggu, sintetizadores', artists: 'BTS, IU, BLACKPINK', scaleHz: [261.6, 293.7, 329.6, 392.0, 440.0] },
];

export const WorldMusicAtlasTool: React.FC<{ liquidGlass: boolean }> = ({ liquidGlass }) => {
  const [selected, setSelected] = useState<AtlasPlace>(ATLAS_PLACES[0]);
  const [continent, setContinent] = useState<string>('Todos');
  const ctxRef = useRef<AudioContext | null>(null);
  const card = liquidGlass ? 'glass-surface' : 'flat-surface';

  useEffect(() => {
    return () => {
      if (ctxRef.current && ctxRef.current.state !== 'closed') {
        void ctxRef.current.close().catch(() => {});
      }
      ctxRef.current = null;
    };
  }, []);

  const playScaleSample = (place: AtlasPlace) => {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!ctxRef.current || ctxRef.current.state === 'closed') {
      ctxRef.current = new AudioCtx();
    }
    const ctx = ctxRef.current;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    place.scaleHz.forEach((hz, i) => {
      const t = ctx.currentTime + i * 0.2;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(hz, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.24, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  };

  const visible = ATLAS_PLACES.filter((p) => continent === 'Todos' || p.continent === continent);

  return (
    <div className={`flex flex-col gap-3 rounded-3xl p-4 ${card}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display flex items-center gap-2 text-base font-semibold text-white">
            <Globe2 className="h-4 w-4 text-sky-300" /> Atlas Musical Mundial
          </h3>
          <p className="text-[11px] text-slate-300">Toca un punto del mapa para explorar géneros, instrumentos y escuchar su escala.</p>
        </div>
        <div className="flex flex-wrap gap-1">
          {['Todos', 'América', 'Europa', 'África', 'Asia'].map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setContinent(c)}
              className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                continent === c ? 'bg-sky-500/35 text-white' : 'bg-white/10 text-slate-300'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Stylized World Globe Map */}
      <div className="relative h-56 overflow-hidden rounded-2xl border border-sky-400/20 bg-[radial-gradient(ellipse_at_center,_rgba(14,165,233,0.22),_rgba(8,12,28,0.95))]">
        <svg viewBox="0 0 100 60" className="absolute inset-0 h-full w-full opacity-25">
          {/* Latitude / Longitude grid */}
          {[12, 24, 36, 48].map((y) => <line key={y} x1="0" y1={y} x2="100" y2={y} stroke="#7dd3fc" strokeWidth="0.2" />)}
          {[15, 30, 45, 60, 75, 90].map((x) => <line key={x} x1={x} y1="0" x2={x} y2="60" stroke="#7dd3fc" strokeWidth="0.2" />)}
          {/* Stylized continent silhouettes */}
          <path d="M10,15 Q22,12 29,24 Q24,33 36,44 Q33,55 27,54 Q23,40 16,30 Z" fill="#38bdf8" />
          <path d="M43,14 Q57,12 60,24 Q55,34 56,47 Q48,47 44,31 Z" fill="#38bdf8" />
          <path d="M60,15 Q82,12 90,26 Q84,36 70,35 Q62,30 60,15 Z" fill="#38bdf8" />
        </svg>

        {visible.map((p) => {
          const isSel = selected.country === p.country;
          return (
            <button
              key={p.country}
              type="button"
              onClick={() => {
                setSelected(p);
                playScaleSample(p);
              }}
              style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border transition ${
                isSel
                  ? 'z-10 h-5 w-5 border-white bg-rose-500 shadow-[0_0_20px_rgba(244,63,94,0.9)]'
                  : 'h-3.5 w-3.5 border-sky-200/80 bg-sky-400/85 hover:scale-125'
              }`}
              title={p.country}
            />
          );
        })}
      </div>

      <div className="flex flex-col gap-1.5 rounded-2xl border border-white/10 bg-black/30 p-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="text-sm font-bold text-white">
            {selected.country} <span className="text-xs font-normal text-sky-300">· {selected.continent}</span>
          </div>
          <button
            type="button"
            onClick={() => playScaleSample(selected)}
            className="flex items-center gap-1 rounded-full bg-sky-500/25 px-3 py-1 text-[11px] font-semibold text-sky-100"
          >
            <Volume2 className="h-3.5 w-3.5" /> Escuchar escala
          </button>
        </div>
        <div className="text-slate-200"><b>Géneros:</b> {selected.genres}</div>
        <div className="text-slate-300"><b>Instrumentos:</b> {selected.instruments}</div>
        <div className="text-slate-300"><b>Referentes:</b> {selected.artists}</div>
      </div>
    </div>
  );
};

/* ==================== #15 UNIVERSO MUSICAL (GALAXIA INTERACTIVA) ==================== */
interface StarNode {
  id: string;
  label: string;
  kind: 'genre' | 'artist' | 'track';
  x: number;
  y: number;
  color: string;
  track?: Track;
}

export const MusicUniverseTool: React.FC<DiscoveryProps> = ({ liquidGlass, tracks, onSelectTrack }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedNode, setSelectedNode] = useState<StarNode | null>(null);
  const [zoom, setZoom] = useState(1);
  const panRef = useRef({ x: 0, y: 0, dragging: false, lastX: 0, lastY: 0 });
  const card = liquidGlass ? 'glass-surface' : 'flat-surface';

  const { nodes, edges } = useMemo(() => {
    const outNodes: StarNode[] = [];
    const outEdges: Array<[number, number]> = [];
    const sample = tracks.slice(0, 28);

    if (sample.length === 0) {
      const genres = ['Pop', 'Rock', 'Latina', 'Electrónica', 'Jazz', 'Clásica'];
      genres.forEach((g, i) => {
        const ang = (i / genres.length) * Math.PI * 2;
        outNodes.push({
          id: `g-${g}`,
          label: g,
          kind: 'genre',
          x: Math.cos(ang) * 120,
          y: Math.sin(ang) * 90,
          color: `hsl(${i * 55}, 90%, 66%)`,
        });
        outEdges.push([i, (i + 1) % genres.length]);
      });
      return { nodes: outNodes, edges: outEdges };
    }

    const artistMap = new Map<string, number>();
    sample.forEach((tr, i) => {
      const aName = tr.artist || 'Artista local';
      let aIdx = artistMap.get(aName);
      if (aIdx === undefined) {
        const ang = artistMap.size * 1.45;
        const dist = 55 + artistMap.size * 14;
        aIdx = outNodes.length;
        artistMap.set(aName, aIdx);
        outNodes.push({
          id: `a-${aName}`,
          label: aName,
          kind: 'artist',
          x: Math.cos(ang) * dist,
          y: Math.sin(ang) * dist * 0.72,
          color: '#38bdf8',
        });
      }
      const tAng = i * 2.1;
      const tDist = 36 + (i % 3) * 18;
      const tIdx = outNodes.length;
      outNodes.push({
        id: tr.id,
        label: tr.title,
        kind: 'track',
        x: outNodes[aIdx].x + Math.cos(tAng) * tDist,
        y: outNodes[aIdx].y + Math.sin(tAng) * tDist,
        color: '#f43f5e',
        track: tr,
      });
      outEdges.push([aIdx, tIdx]);
    });
    return { nodes: outNodes, edges: outEdges };
  }, [tracks]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let raf = 0;
    let t = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      if (document.hidden) return;
      t += 0.015;
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#05040d';
      ctx.fillRect(0, 0, w, h);

      // Nebula background
      const neb = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * 0.6);
      neb.addColorStop(0, 'rgba(139,92,246,0.22)');
      neb.addColorStop(0.6, 'rgba(14,165,233,0.08)');
      neb.addColorStop(1, 'transparent');
      ctx.fillStyle = neb;
      ctx.fillRect(0, 0, w, h);

      const cx = w / 2 + panRef.current.x;
      const cy = h / 2 + panRef.current.y;

      // Edges
      ctx.strokeStyle = 'rgba(148,163,184,0.28)';
      ctx.lineWidth = 1;
      for (const [a, b] of edges) {
        const na = nodes[a];
        const nb = nodes[b];
        if (!na || !nb) continue;
        ctx.beginPath();
        ctx.moveTo(cx + na.x * zoom, cy + na.y * zoom);
        ctx.lineTo(cx + nb.x * zoom, cy + nb.y * zoom);
        ctx.stroke();
      }

      // Stars
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        const px = cx + n.x * zoom;
        const py = cy + n.y * zoom;
        const r = (n.kind === 'artist' ? 7 : n.kind === 'genre' ? 8 : 5) * zoom + Math.sin(t * 2 + i) * 0.6;
        ctx.fillStyle = n.color;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(3, r), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(248,250,252,0.85)';
        ctx.font = `${n.kind === 'track' ? 10 : 11}px system-ui, sans-serif`;
        ctx.fillText(n.label.slice(0, 18), px + r + 4, py + 3);
      }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [nodes, edges, zoom]);

  const handleTap = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const sy = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const cx = canvas.width / 2 + panRef.current.x;
    const cy = canvas.height / 2 + panRef.current.y;
    let best: StarNode | null = null;
    let bestDist = 28;
    for (const n of nodes) {
      const px = cx + n.x * zoom;
      const py = cy + n.y * zoom;
      const d = Math.hypot(sx - px, sy - py);
      if (d < bestDist) {
        bestDist = d;
        best = n;
      }
    }
    setSelectedNode(best);
    if (best?.track) onSelectTrack(best.track, true);
  };

  return (
    <div className={`flex flex-col gap-3 rounded-3xl p-4 ${card}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display flex items-center gap-2 text-base font-semibold text-white">
            <Orbit className="h-4 w-4 text-violet-300" /> Universo Musical
          </h3>
          <p className="text-[11px] text-slate-300">Galaxia interactiva de tus canciones, artistas y géneros. Arrastra, haz zoom o toca una estrella.</p>
        </div>
        <div className="flex items-center gap-1.5 text-xs">
          <button type="button" onClick={() => setZoom((z) => Math.max(0.6, z - 0.2))} className="rounded-lg bg-white/12 px-2.5 py-1 text-white">−</button>
          <span className="font-mono-tabular text-slate-300">{Math.round(zoom * 100)}%</span>
          <button type="button" onClick={() => setZoom((z) => Math.min(2.2, z + 0.2))} className="rounded-lg bg-white/12 px-2.5 py-1 text-white">+</button>
        </div>
      </div>

      <canvas
        ref={canvasRef}
        width={680}
        height={320}
        onClick={handleTap}
        onPointerDown={(e) => { panRef.current.dragging = true; panRef.current.lastX = e.clientX; panRef.current.lastY = e.clientY; }}
        onPointerMove={(e) => {
          if (!panRef.current.dragging) return;
          panRef.current.x += e.clientX - panRef.current.lastX;
          panRef.current.y += e.clientY - panRef.current.lastY;
          panRef.current.lastX = e.clientX;
          panRef.current.lastY = e.clientY;
        }}
        onPointerUp={() => { panRef.current.dragging = false; }}
        onPointerCancel={() => { panRef.current.dragging = false; }}
        onPointerLeave={() => { panRef.current.dragging = false; }}
        className="h-72 w-full cursor-grab touch-none rounded-2xl border border-white/15 active:cursor-grabbing"
      />

      {selectedNode && (
        <div className="flex items-center justify-between rounded-xl bg-black/35 px-3 py-2 text-xs text-slate-200">
          <span><b>{selectedNode.label}</b> · {selectedNode.kind === 'track' ? 'Canción (reproduciendo)' : selectedNode.kind === 'artist' ? 'Artista' : 'Género'}</span>
          {selectedNode.track && (
            <button type="button" onClick={() => onSelectTrack(selectedNode.track!, true)} className="rounded-full bg-rose-500/30 px-2.5 py-1 font-semibold text-rose-100">
              Reproducir
            </button>
          )}
        </div>
      )}
    </div>
  );
};
