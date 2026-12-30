import React, { useMemo } from 'react';
import {
  BarChart3,
  Clock,
  Disc3,
  Download,
  Flame,
  Heart,
  Info,
  Star,
} from 'lucide-react';
import { Playlist, Track } from '../../types/prismatune';

interface StatsSocialModuleProps {
  liquidGlass: boolean;
  tracks: Track[];
  playlists: Playlist[];
  activeTrack: Track | null;
}

function formatTotalTime(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m} min`;
}

export const StatsSocialModule: React.FC<StatsSocialModuleProps> = ({
  liquidGlass,
  tracks,
  playlists,
  activeTrack,
}) => {
  const stats = useMemo(() => {
    const totalPlays = tracks.reduce((s, t) => s + (t.playCount ?? 0), 0);
    const totalDurationSec = tracks.reduce((s, t) => s + (t.duration || 0), 0);
    const listenedSec = tracks.reduce((s, t) => s + (t.duration || 0) * (t.playCount ?? 0), 0);
    const favCount = tracks.filter((t) => t.favorite).length;
    const totalSizeMb =
      tracks.reduce((s, t) => s + (t.fileSize || 0), 0) / (1024 * 1024);

    const artistMap = new Map<string, number>();
    const genreMap = new Map<string, number>();
    for (const t of tracks) {
      const weight = Math.max(1, t.playCount ?? 0);
      artistMap.set(t.artist || 'Desconocido', (artistMap.get(t.artist || 'Desconocido') || 0) + weight);
      const g = t.genre || 'Sin género';
      genreMap.set(g, (genreMap.get(g) || 0) + weight);
    }

    const topArtists = Array.from(artistMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    const topGenres = Array.from(genreMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    const topSongs = [...tracks]
      .sort((a, b) => (b.playCount ?? 0) - (a.playCount ?? 0))
      .slice(0, 6);

    return {
      totalPlays,
      totalDurationSec,
      listenedSec,
      favCount,
      totalSizeMb,
      topArtists,
      topGenres,
      topSongs,
    };
  }, [tracks]);

  const exportM3U = () => {
    const lines = ['#EXTM3U'];
    for (const t of tracks) {
      lines.push(`#EXTINF:${Math.round(t.duration || 0)},${t.artist} - ${t.title}`);
      lines.push(t.fileName || `${t.artist} - ${t.title}.mp3`);
    }
    const blob = new Blob([lines.join('\n')], { type: 'audio/x-mpegurl;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'PrismaTune-Biblioteca.m3u8';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const surface = liquidGlass
    ? 'border border-white/18 bg-black/42 backdrop-blur-2xl'
    : 'border border-white/12 bg-[#0d1118]';

  const maxArtist = stats.topArtists[0]?.[1] || 1;

  return (
    <div className="flex flex-1 flex-col gap-4 p-4 text-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-bold">
            Estadísticas, Resumen & Ficha Técnica
          </h2>
          <p className="text-xs text-slate-400">
            Métricas reales de tu biblioteca local y exportación estándar M3U8
          </p>
        </div>
        <button
          type="button"
          onClick={exportM3U}
          className="flex items-center gap-1.5 rounded-full bg-cyan-400 px-3.5 py-1.5 text-xs font-bold text-slate-950"
        >
          <Download className="h-3.5 w-3.5" /> Exportar M3U8
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Canciones', val: tracks.length, icon: Disc3, color: 'text-cyan-300' },
          { label: 'Reproducciones', val: stats.totalPlays, icon: Flame, color: 'text-amber-300' },
          { label: 'Tiempo Escuchado', val: formatTotalTime(stats.listenedSec || stats.totalDurationSec), icon: Clock, color: 'text-emerald-300' },
          { label: 'Favoritas / Listas', val: `${stats.favCount} / ${playlists.length}`, icon: Heart, color: 'text-rose-300' },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div key={kpi.label} className={`flex flex-col gap-1 rounded-2xl p-3.5 ${surface}`}>
              <Icon className={`h-4 w-4 ${kpi.color}`} />
              <div className="font-display text-xl font-bold">{kpi.val}</div>
              <div className="text-[11px] text-slate-400">{kpi.label}</div>
            </div>
          );
        })}
      </div>

      {/* Top Artists & Top Songs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className={`flex flex-col gap-2.5 rounded-3xl p-4 ${surface}`}>
          <div className="flex items-center gap-2 text-xs font-bold text-cyan-300">
            <BarChart3 className="h-4 w-4" /> Top Artistas
          </div>
          {stats.topArtists.length === 0 ? (
            <p className="text-xs text-slate-400">Importa música local para ver tus estadísticas.</p>
          ) : (
            stats.topArtists.map(([artist, count]) => (
              <div key={artist} className="flex flex-col gap-1">
                <div className="flex justify-between text-[11px]">
                  <span className="truncate font-medium">{artist}</span>
                  <span className="font-mono-tabular text-slate-400">{count}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-fuchsia-400"
                    style={{ width: `${(count / maxArtist) * 100}%` }}
                  />
                </div>
              </div>
            ))
          )}
        </div>

        <div className={`flex flex-col gap-2.5 rounded-3xl p-4 ${surface}`}>
          <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
            <Star className="h-4 w-4" /> Top Canciones & Géneros
          </div>
          {stats.topSongs.slice(0, 5).map((song, i) => (
            <div key={song.id} className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate">
                <strong className="mr-1.5 text-amber-300">#{i + 1}</strong>
                {song.title}
              </span>
              <span className="font-mono-tabular text-[11px] text-slate-400">
                {song.playCount ?? 0} rep.
              </span>
            </div>
          ))}
          <div className="mt-1 flex flex-wrap gap-1.5 border-t border-white/10 pt-2">
            {stats.topGenres.map(([g, c]) => (
              <span key={g} className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px]">
                {g} ({c})
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Full Active Track Technical Metadata Sheet */}
      {activeTrack && (
        <div className={`flex flex-col gap-2 rounded-3xl p-4 ${surface}`}>
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
            <Info className="h-4 w-4" /> Ficha Técnica de la Canción Actual
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
            <div><span className="text-slate-400">Título:</span> <strong>{activeTrack.title}</strong></div>
            <div><span className="text-slate-400">Artista:</span> <strong>{activeTrack.artist}</strong></div>
            <div><span className="text-slate-400">Álbum:</span> <strong>{activeTrack.album}</strong></div>
            <div><span className="text-slate-400">Género:</span> <strong>{activeTrack.genre || 'N/D'}</strong></div>
            <div><span className="text-slate-400">Formato:</span> <strong>{activeTrack.mimeType || activeTrack.fileName?.split('.').pop()?.toUpperCase() || 'Audio'}</strong></div>
            <div><span className="text-slate-400">Tamaño:</span> <strong>{activeTrack.fileSize ? `${(activeTrack.fileSize / 1048576).toFixed(2)} MB` : 'N/D'}</strong></div>
            <div><span className="text-slate-400">Reproducciones:</span> <strong>{activeTrack.playCount ?? 0}</strong></div>
            <div><span className="text-slate-400">Total biblioteca:</span> <strong>{stats.totalSizeMb.toFixed(1)} MB</strong></div>
          </div>
        </div>
      )}
    </div>
  );
};
