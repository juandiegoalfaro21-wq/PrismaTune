import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Camera,
  Disc3,
  FlaskConical,
  Globe2,
  Headphones,
  Heart,
  History,
  Layers,
  Music,
  Orbit,
  Radio,
  Scissors,
  Search,
  Sparkles,
  Users,
  Video,
  Wand2,
} from 'lucide-react';
import { EQConfig, Track } from '../../types/prismatune';
import {
  AcousticSimulatorTool,
  ArrangementTransformerTool,
  AudioRestorationTool,
  ForensicsLabTool,
  SmartComposerTool,
  StemSurgeryTool,
} from './prismalabs/AudioLabTools';
import {
  EmotionalMusicTool,
  MusicUniverseTool,
  TimeMachineTool,
  WorldMusicAtlasTool,
} from './prismalabs/DiscoveryUniverseTools';
import {
  Albums3DTool,
  ArInstrumentsTool,
  VideoClipGeneratorTool,
  VirtualBandTool,
  VirtualConcert360Tool,
} from './prismalabs/VisualExperienceTools';

export interface PrismaLabsModuleProps {
  liquidGlass: boolean;
  tracks: Track[];
  activeTrack: Track | null;
  isPlaying: boolean;
  eq: EQConfig;
  onChangeEq: (eq: EQConfig) => void;
  onSelectTrack: (track: Track, autoPlay?: boolean) => void;
}

type LabId =
  | 'stems'
  | 'concert360'
  | 'composer'
  | 'forensics'
  | 'ar'
  | 'albums3d'
  | 'emotion'
  | 'acoustic'
  | 'band'
  | 'timemachine'
  | 'videoclip'
  | 'restore'
  | 'atlas'
  | 'arranger'
  | 'universe';

type LabCategory = 'Todas' | 'Audio & IA' | '3D & Visual' | 'Exploración';

interface LabCardDef {
  id: LabId;
  num: number;
  title: string;
  subtitle: string;
  category: Exclude<LabCategory, 'Todas'>;
  gradient: string;
  icon: React.ReactNode;
  badge?: string;
}

const LAB_CARDS: LabCardDef[] = [
  { id: 'stems', num: 1, title: 'Cirugía musical con IA', subtitle: 'Aísla voz, graves, batería e instrumentos estéreo', category: 'Audio & IA', gradient: 'from-rose-500/35 to-fuchsia-600/20', icon: <Scissors className="h-5 w-5 text-rose-200" />, badge: 'DSP real' },
  { id: 'concert360', num: 2, title: 'Concierto virtual 360°', subtitle: 'Escenario, luces y público interactivo al ritmo', category: '3D & Visual', gradient: 'from-fuchsia-500/35 to-indigo-600/20', icon: <Radio className="h-5 w-5 text-fuchsia-200" />, badge: '60 fps' },
  { id: 'composer', num: 3, title: 'Compositor inteligente', subtitle: 'Crea melodías originales y exporta WAV / MIDI', category: 'Audio & IA', gradient: 'from-violet-500/35 to-purple-600/20', icon: <Music className="h-5 w-5 text-violet-200" />, badge: 'WAV/MIDI' },
  { id: 'forensics', num: 4, title: 'Análisis forense de audio', subtitle: 'Espectrograma, onda, clipping, silencios y cortes', category: 'Audio & IA', gradient: 'from-sky-500/35 to-cyan-600/20', icon: <Activity className="h-5 w-5 text-sky-200" />, badge: 'FFT' },
  { id: 'ar', num: 5, title: 'Instrumentos en AR', subtitle: 'Cámara real con piano, batería y guitarra flotantes', category: '3D & Visual', gradient: 'from-emerald-500/35 to-teal-600/20', icon: <Camera className="h-5 w-5 text-emerald-200" />, badge: 'Cámara' },
  { id: 'albums3d', num: 6, title: 'Álbumes tridimensionales', subtitle: 'Carátulas 3D con relieve, tacto y giroscopio', category: '3D & Visual', gradient: 'from-amber-500/35 to-rose-600/20', icon: <Disc3 className="h-5 w-5 text-amber-200" />, badge: 'Giro' },
  { id: 'emotion', num: 7, title: 'Inteligencia emocional', subtitle: 'Filtra y detecta energía por estado de ánimo', category: 'Exploración', gradient: 'from-pink-500/35 to-red-600/20', icon: <Heart className="h-5 w-5 text-pink-200" /> },
  { id: 'acoustic', num: 8, title: 'Simulador acústico', subtitle: 'Sala, estadio, catedral, club, auto y estudio', category: 'Audio & IA', gradient: 'from-cyan-500/35 to-blue-600/20', icon: <Headphones className="h-5 w-5 text-cyan-200" />, badge: 'En vivo' },
  { id: 'band', num: 9, title: 'Banda virtual', subtitle: '4 músicos animados al compás de la música', category: '3D & Visual', gradient: 'from-orange-500/35 to-rose-600/20', icon: <Users className="h-5 w-5 text-orange-200" />, badge: 'Sync' },
  { id: 'timemachine', num: 10, title: 'Máquina del tiempo', subtitle: 'Viaja por décadas (60s–Hoy) y cambia la estética', category: 'Exploración', gradient: 'from-amber-500/35 to-purple-600/20', icon: <History className="h-5 w-5 text-amber-200" />, badge: 'IA' },
  { id: 'videoclip', num: 11, title: 'Generador de videoclips', subtitle: '6 escenas animadas con grabación WebM', category: '3D & Visual', gradient: 'from-indigo-500/35 to-pink-600/20', icon: <Video className="h-5 w-5 text-indigo-200" />, badge: 'WebM' },
  { id: 'restore', num: 12, title: 'Restauración de audio', subtitle: 'Quita ruido, clics y mejora grabaciones antiguas', category: 'Audio & IA', gradient: 'from-teal-500/35 to-emerald-600/20', icon: <Wand2 className="h-5 w-5 text-teal-200" />, badge: 'WAV' },
  { id: 'atlas', num: 13, title: 'Atlas musical mundial', subtitle: 'Mapa global con tradiciones y escalas audibles', category: 'Exploración', gradient: 'from-sky-500/35 to-indigo-600/20', icon: <Globe2 className="h-5 w-5 text-sky-200" /> },
  { id: 'arranger', num: 14, title: 'Transformador de arreglos', subtitle: 'Orquesta, piano, guitarra, rock, synth y cuerdas', category: 'Audio & IA', gradient: 'from-purple-500/35 to-fuchsia-600/20', icon: <Layers className="h-5 w-5 text-purple-200" />, badge: '7 estilos' },
  { id: 'universe', num: 15, title: 'Universo musical', subtitle: 'Galaxia interactiva de canciones, artistas y géneros', category: 'Exploración', gradient: 'from-violet-500/35 to-sky-600/20', icon: <Orbit className="h-5 w-5 text-violet-200" />, badge: 'Zoom' },
];

export const PrismaLabsModule: React.FC<PrismaLabsModuleProps> = ({
  liquidGlass,
  tracks,
  activeTrack,
  isPlaying,
  eq,
  onChangeEq,
  onSelectTrack,
}) => {
  const [activeLab, setActiveLab] = useState<LabId | null>(null);
  const [category, setCategory] = useState<LabCategory>('Todas');
  const [query, setQuery] = useState('');
  const surface = liquidGlass ? 'glass-surface' : 'flat-surface';

  const visibleCards = useMemo(() => {
    const q = query.trim().toLowerCase();
    return LAB_CARDS.filter((c) => {
      if (category !== 'Todas' && c.category !== category) return false;
      if (!q) return true;
      return c.title.toLowerCase().includes(q) || c.subtitle.toLowerCase().includes(q);
    });
  }, [category, query]);

  const activeDef = activeLab ? LAB_CARDS.find((c) => c.id === activeLab) : null;

  const renderTool = () => {
    switch (activeLab) {
      case 'stems':
        return <StemSurgeryTool liquidGlass={liquidGlass} />;
      case 'concert360':
        return <VirtualConcert360Tool liquidGlass={liquidGlass} tracks={tracks} activeTrack={activeTrack} isPlaying={isPlaying} onSelectTrack={onSelectTrack} />;
      case 'composer':
        return <SmartComposerTool liquidGlass={liquidGlass} />;
      case 'forensics':
        return <ForensicsLabTool liquidGlass={liquidGlass} />;
      case 'ar':
        return <ArInstrumentsTool liquidGlass={liquidGlass} />;
      case 'albums3d':
        return <Albums3DTool liquidGlass={liquidGlass} tracks={tracks} activeTrack={activeTrack} isPlaying={isPlaying} onSelectTrack={onSelectTrack} />;
      case 'emotion':
        return <EmotionalMusicTool liquidGlass={liquidGlass} tracks={tracks} activeTrack={activeTrack} isPlaying={isPlaying} eq={eq} onChangeEq={onChangeEq} onSelectTrack={onSelectTrack} />;
      case 'acoustic':
        return <AcousticSimulatorTool liquidGlass={liquidGlass} eq={eq} onChangeEq={onChangeEq} />;
      case 'band':
        return <VirtualBandTool liquidGlass={liquidGlass} tracks={tracks} activeTrack={activeTrack} isPlaying={isPlaying} onSelectTrack={onSelectTrack} />;
      case 'timemachine':
        return <TimeMachineTool liquidGlass={liquidGlass} tracks={tracks} activeTrack={activeTrack} isPlaying={isPlaying} eq={eq} onChangeEq={onChangeEq} onSelectTrack={onSelectTrack} />;
      case 'videoclip':
        return <VideoClipGeneratorTool liquidGlass={liquidGlass} tracks={tracks} activeTrack={activeTrack} isPlaying={isPlaying} onSelectTrack={onSelectTrack} />;
      case 'restore':
        return <AudioRestorationTool liquidGlass={liquidGlass} />;
      case 'atlas':
        return <WorldMusicAtlasTool liquidGlass={liquidGlass} />;
      case 'arranger':
        return <ArrangementTransformerTool liquidGlass={liquidGlass} />;
      case 'universe':
        return <MusicUniverseTool liquidGlass={liquidGlass} tracks={tracks} activeTrack={activeTrack} isPlaying={isPlaying} eq={eq} onChangeEq={onChangeEq} onSelectTrack={onSelectTrack} />;
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-3 px-4 py-3 pb-28">
      {/* Header */}
      <div className={`flex flex-wrap items-center justify-between gap-3 rounded-3xl p-4 ${surface}`}>
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-fuchsia-500/80 via-violet-600/80 to-sky-500/80 shadow-lg">
            <FlaskConical className="h-6 w-6 text-white" />
          </div>
          <div>
            <h2 className="font-display text-lg font-bold text-white sm:text-xl">
              {activeDef ? activeDef.title : 'Prisma Labs'}
            </h2>
            <p className="text-[11px] text-slate-300">
              {activeDef
                ? `Experiencia #${activeDef.num} · ${activeDef.subtitle}`
                : 'Experiencias Musicales Avanzadas · 15 herramientas interactivas'}
            </p>
          </div>
        </div>
        {activeLab ? (
          <button
            type="button"
            onClick={() => setActiveLab(null)}
            className="flex items-center gap-1.5 rounded-full bg-white/15 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/25"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Todas las experiencias
          </button>
        ) : (
          <span className="flex items-center gap-1 rounded-full bg-fuchsia-500/20 px-3 py-1 text-[11px] font-semibold text-fuchsia-200">
            <Sparkles className="h-3.5 w-3.5" /> 15 módulos activos
          </span>
        )}
      </div>

      {activeLab ? (
        <div className="anim-popover-enter">{renderTool()}</div>
      ) : (
        <>
          {/* Filter + Search */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {(['Todas', 'Audio & IA', '3D & Visual', 'Exploración'] as LabCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                    category === cat
                      ? 'bg-gradient-to-r from-fuchsia-500/60 to-sky-500/60 text-white ring-1 ring-white/40'
                      : 'bg-white/10 text-slate-300 hover:bg-white/18'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="relative sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar experiencia..."
                className="w-full rounded-full border border-white/15 bg-black/30 py-1.5 pl-9 pr-3 text-xs text-white placeholder:text-slate-400 focus:border-fuchsia-400/50 focus:outline-none"
              />
            </div>
          </div>

          {/* 15 Interactive Lab Cards */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {visibleCards.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setActiveLab(c.id)}
                className={`press-spring group flex flex-col gap-2 rounded-3xl border border-white/15 bg-gradient-to-br p-4 text-left transition hover:border-white/35 ${c.gradient} ${surface}`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-black/30 ring-1 ring-white/15 transition group-hover:scale-105">
                    {c.icon}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {c.badge && (
                      <span className="rounded-full bg-white/14 px-2 py-0.5 text-[10px] font-semibold text-white">
                        {c.badge}
                      </span>
                    )}
                    <span className="font-mono-tabular text-[10px] text-slate-300">#{String(c.num).padStart(2, '0')}</span>
                  </div>
                </div>
                <div>
                  <div className="font-display text-sm font-bold text-white">{c.title}</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-slate-300">{c.subtitle}</div>
                </div>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
