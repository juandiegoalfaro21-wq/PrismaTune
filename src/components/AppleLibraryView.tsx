import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Clock,
  Disc3,
  Edit3,
  Feather,
  Folder,
  Globe,
  Heart,
  Library,
  ListMusic,
  Music2,
  Music4,
  Pause,
  Play,
  Plus,
  Radio,
  Search,
  Shuffle,
  Snowflake,
  Sparkles,
  StepForward,
  Trash2,
  TreePine,
  User,
  Users,
} from 'lucide-react';
import { AppModuleId, MusicFolder, Playlist, Track } from '../types/prismatune';
import { SnowCap } from './ChristmasDecorations';

export type LibraryCategoryId =
  | 'continue'
  | 'favorites'
  | 'recents'
  | 'bookmarks'
  | 'songs'
  | 'unplayed'
  | 'albums'
  | 'albumArtists'
  | 'artists'
  | 'genres'
  | 'composers'
  | 'playlists'
  | 'localFiles'
  | 'onlineFiles';

export type LibrarySortOption = 'title' | 'artist' | 'recent' | 'duration' | 'plays';

interface AppleLibraryViewProps {
  liquidGlass: boolean;
  christmasMode: boolean;
  tracks: Track[];
  folders: MusicFolder[];
  playlists: Playlist[];
  activeTrack: Track | null;
  isPlaying: boolean;
  currentTime: number;
  selectedCategory: LibraryCategoryId | null;
  globalQuery?: string;
  onSelectCategory: (cat: LibraryCategoryId | null) => void;
  onSelectTrack: (track: Track, seekToSec?: number) => void;
  onTogglePlay: () => void;
  onToggleFavoriteTrack: (trackId: string) => void;
  onToggleBookmarkTrack: (trackId: string, timeSec: number) => void;
  onSavePlaylists: (next: Playlist[]) => void;
  onOpenModule: (module: AppModuleId) => void;
  onShufflePlayTracks: (list: Track[]) => void;
  onEditTrack?: (track: Track) => void;
}

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

interface GroupedCollection {
  key: string;
  label: string;
  subtitle: string;
  coverUrl?: string;
  tracks: Track[];
}

export const AppleLibraryView: React.FC<AppleLibraryViewProps> = ({
  liquidGlass,
  christmasMode,
  tracks,
  folders,
  playlists,
  activeTrack,
  isPlaying,
  currentTime,
  selectedCategory,
  globalQuery = '',
  onSelectCategory,
  onSelectTrack,
  onTogglePlay,
  onToggleFavoriteTrack,
  onToggleBookmarkTrack,
  onSavePlaylists,
  onOpenModule,
  onShufflePlayTracks,
  onEditTrack,
}) => {
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<LibrarySortOption>('recent');
  const [selectedGroupKey, setSelectedGroupKey] = useState<string | null>(null);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [playlistPickerTrackId, setPlaylistPickerTrackId] = useState<string | null>(null);

  const effectiveQuery = (search || globalQuery).trim().toLowerCase();

  const favoriteTracks = useMemo(() => tracks.filter((t) => t.favorite), [tracks]);
  const recentTracks = useMemo(
    () =>
      [...tracks].sort(
        (a, b) => (b.lastPlayedAt || b.addedAt) - (a.lastPlayedAt || a.addedAt)
      ),
    [tracks]
  );
  const bookmarkedTracks = useMemo(() => tracks.filter((t) => t.bookmarked), [tracks]);
  const unplayedTracks = useMemo(() => tracks.filter((t) => (t.playCount ?? 0) === 0), [tracks]);
  const continueTrack = useMemo(() => {
    if (activeTrack) return activeTrack;
    const played = tracks
      .filter((t) => Boolean(t.lastPlayedAt))
      .sort((a, b) => (b.lastPlayedAt || 0) - (a.lastPlayedAt || 0));
    return played[0] || tracks[0] || null;
  }, [activeTrack, tracks]);

  const sortTracks = (list: Track[]): Track[] => {
    const copy = [...list];
    switch (sortBy) {
      case 'title':
        return copy.sort((a, b) => a.title.localeCompare(b.title));
      case 'artist':
        return copy.sort((a, b) => a.artist.localeCompare(b.artist));
      case 'duration':
        return copy.sort((a, b) => b.duration - a.duration);
      case 'plays':
        return copy.sort((a, b) => (b.playCount ?? 0) - (a.playCount ?? 0));
      case 'recent':
      default:
        return copy.sort(
          (a, b) => (b.lastPlayedAt || b.addedAt) - (a.lastPlayedAt || a.addedAt)
        );
    }
  };

  const filterTracks = (list: Track[]): Track[] => {
    if (!effectiveQuery) return sortTracks(list);
    return sortTracks(
      list.filter(
        (t) =>
          t.title.toLowerCase().includes(effectiveQuery) ||
          t.artist.toLowerCase().includes(effectiveQuery) ||
          t.album.toLowerCase().includes(effectiveQuery) ||
          (t.genre?.toLowerCase().includes(effectiveQuery) ?? false) ||
          (t.composer?.toLowerCase().includes(effectiveQuery) ?? false) ||
          (t.albumArtist?.toLowerCase().includes(effectiveQuery) ?? false)
      )
    );
  };

  const buildGroups = (
    extractor: (t: Track) => string,
    subtitleBuilder: (items: Track[]) => string
  ): GroupedCollection[] => {
    const map = new Map<string, Track[]>();
    tracks.forEach((t) => {
      const label = extractor(t).trim() || 'Desconocido';
      const arr = map.get(label) || [];
      arr.push(t);
      map.set(label, arr);
    });
    const list: GroupedCollection[] = Array.from(map.entries()).map(([label, items]) => ({
      key: label,
      label,
      subtitle: subtitleBuilder(items),
      coverUrl: items.find((i) => i.coverUrl)?.coverUrl,
      tracks: sortTracks(items),
    }));

    const filtered = effectiveQuery
      ? list.filter(
          (g) =>
            g.label.toLowerCase().includes(effectiveQuery) ||
            g.tracks.some((t) => t.title.toLowerCase().includes(effectiveQuery))
        )
      : list;

    return filtered.sort((a, b) => a.label.localeCompare(b.label));
  };

  const albumGroups = useMemo(
    () =>
      buildGroups(
        (t) => t.album || 'Álbum desconocido',
        (items) => `${items[0]?.artist || 'Varios artistas'} · ${items.length} pista(s)`
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tracks, effectiveQuery, sortBy]
  );

  const albumArtistGroups = useMemo(
    () =>
      buildGroups(
        (t) => t.albumArtist || t.artist || 'Artista desconocido',
        (items) => `${items.length} pista(s)`
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tracks, effectiveQuery, sortBy]
  );

  const artistGroups = useMemo(
    () =>
      buildGroups(
        (t) => t.artist || 'Artista desconocido',
        (items) => `${items.length} pista(s)`
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tracks, effectiveQuery, sortBy]
  );

  const genreGroups = useMemo(
    () =>
      buildGroups(
        (t) => t.genre || 'Sin género',
        (items) => `${items.length} pista(s)`
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tracks, effectiveQuery, sortBy]
  );

  const composerGroups = useMemo(
    () =>
      buildGroups(
        (t) => t.composer || 'Compositor desconocido',
        (items) => `${items.length} pista(s)`
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tracks, effectiveQuery, sortBy]
  );

  const categories: {
    id: LibraryCategoryId;
    label: string;
    count?: string;
    icon: React.ReactNode;
    hideChevron?: boolean;
  }[] = [
    {
      id: 'continue',
      label: 'Continuar reproducción',
      count: continueTrack ? continueTrack.title : undefined,
      icon: <StepForward className="h-[21px] w-[21px]" />,
      hideChevron: true,
    },
    {
      id: 'favorites',
      label: 'Favoritos',
      count: favoriteTracks.length > 0 ? String(favoriteTracks.length) : undefined,
      icon: <Heart className="h-[21px] w-[21px] fill-current" />,
    },
    {
      id: 'recents',
      label: 'Recientes',
      count: recentTracks.length > 0 ? String(recentTracks.length) : undefined,
      icon: <Clock className="h-[21px] w-[21px]" />,
    },
    {
      id: 'bookmarks',
      label: 'Marcadores',
      count: bookmarkedTracks.length > 0 ? String(bookmarkedTracks.length) : undefined,
      icon: <Bookmark className="h-[21px] w-[21px] fill-current" />,
    },
    {
      id: 'songs',
      label: 'Canciones',
      count: tracks.length > 0 ? String(tracks.length) : undefined,
      icon: <Music2 className="h-[21px] w-[21px]" />,
    },
    {
      id: 'unplayed',
      label: 'Canciones no reproducidas',
      count: unplayedTracks.length > 0 ? String(unplayedTracks.length) : undefined,
      icon: <Sparkles className="h-[21px] w-[21px]" />,
    },
    {
      id: 'albums',
      label: 'Álbumes',
      count: albumGroups.length > 0 ? String(albumGroups.length) : undefined,
      icon: <Disc3 className="h-[21px] w-[21px]" />,
    },
    {
      id: 'albumArtists',
      label: 'Artistas del álbum',
      count: albumArtistGroups.length > 0 ? String(albumArtistGroups.length) : undefined,
      icon: <Library className="h-[21px] w-[21px]" />,
    },
    {
      id: 'artists',
      label: 'Artistas',
      count: artistGroups.length > 0 ? String(artistGroups.length) : undefined,
      icon: <User className="h-[21px] w-[21px]" />,
    },
    {
      id: 'genres',
      label: 'Géneros',
      count: genreGroups.length > 0 ? String(genreGroups.length) : undefined,
      icon: <Music4 className="h-[21px] w-[21px]" />,
    },
    {
      id: 'composers',
      label: 'Compositores',
      count: composerGroups.length > 0 ? String(composerGroups.length) : undefined,
      icon: <Feather className="h-[21px] w-[21px]" />,
    },
    {
      id: 'playlists',
      label: 'Listas de reproducción',
      count: playlists.length > 0 ? String(playlists.length) : undefined,
      icon: <ListMusic className="h-[21px] w-[21px]" />,
    },
    {
      id: 'localFiles',
      label: 'Archivos locales',
      count: folders.length > 0 ? `${folders.length} carp.` : undefined,
      icon: <Folder className="h-[21px] w-[21px] fill-current" />,
    },
    {
      id: 'onlineFiles',
      label: 'Archivos en línea',
      count: 'Radio · Stream',
      icon: <Globe className="h-[21px] w-[21px]" />,
    },
  ];

  const handleCategoryClick = (id: LibraryCategoryId) => {
    setSelectedGroupKey(null);
    setSelectedPlaylistId(null);
    setSearch('');
    if (id === 'continue') {
      if (continueTrack) {
        if (activeTrack?.id === continueTrack.id) {
          onTogglePlay();
        } else {
          onSelectTrack(continueTrack);
        }
      } else {
        onOpenModule('music');
      }
      return;
    }
    if (id === 'localFiles') {
      onOpenModule('music');
      return;
    }
    onSelectCategory(id);
  };

  const handleCreatePlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newPlaylistName.trim();
    if (!name) return;
    const next: Playlist = {
      id: `pl-${Date.now()}`,
      name,
      trackIds: activeTrack ? [activeTrack.id] : [],
      createdAt: Date.now(),
    };
    onSavePlaylists([next, ...playlists]);
    setNewPlaylistName('');
    setSelectedPlaylistId(next.id);
  };

  const toggleTrackInPlaylist = (playlistId: string, trackId: string) => {
    onSavePlaylists(
      playlists.map((pl) => {
        if (pl.id !== playlistId) return pl;
        const exists = pl.trackIds.includes(trackId);
        return {
          ...pl,
          trackIds: exists
            ? pl.trackIds.filter((id) => id !== trackId)
            : [...pl.trackIds, trackId],
        };
      })
    );
  };

  const renderTrackRows = (list: Track[], emptyMessage: string, allowBookmarkJump = false) => {
    if (list.length === 0) {
      return (
        <div
          className={`flex flex-col items-center gap-3 rounded-3xl p-8 text-center ${
            liquidGlass ? 'glass-surface-subtle' : 'flat-surface-subtle'
          }`}
        >
          <Music2 className="h-9 w-9 text-[#ff2d55]" />
          <p className="max-w-xs text-sm text-slate-300">{emptyMessage}</p>
          <button
            type="button"
            onClick={() => onOpenModule('music')}
            className="press-spring min-h-[42px] rounded-full bg-[#ff2d55] px-5 text-xs font-semibold text-white hover:brightness-110"
          >
            Cargar carpetas o archivos locales
          </button>
        </div>
      );
    }

    return (
      <div className="flex flex-col">
        {list.map((track) => {
          const isCurrent = activeTrack?.id === track.id;
          return (
            <div
              key={track.id}
              className={`group flex items-center justify-between gap-2.5 border-b border-white/[0.08] py-2.5 transition-colors ${
                isCurrent ? 'bg-[#ff2d55]/10 px-2 rounded-2xl border-b-transparent' : 'px-1 hover:bg-white/[0.04]'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  if (isCurrent && !allowBookmarkJump) {
                    onTogglePlay();
                  } else {
                    onSelectTrack(
                      track,
                      allowBookmarkJump && track.bookmarkTimeSec ? track.bookmarkTimeSec : undefined
                    );
                  }
                }}
                className="flex min-w-0 flex-1 items-center gap-3 text-left"
              >
                <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-slate-900 ring-1 ring-white/15">
                  {track.coverUrl ? (
                    <img
                      src={track.coverUrl}
                      alt={`Portada de ${track.title}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#ff2d55]/30 via-slate-900 to-slate-950 text-rose-200">
                      <Disc3 className={`h-5 w-5 ${isCurrent && isPlaying ? 'anim-disc-spin' : ''}`} />
                    </div>
                  )}
                  {isCurrent && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-white">
                      {isPlaying ? (
                        <Pause className="h-4 w-4 fill-current" />
                      ) : (
                        <Play className="h-4 w-4 fill-current translate-x-0.5" />
                      )}
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div
                    className={`truncate text-[15px] font-semibold ${
                      isCurrent ? 'text-[#ff2d55]' : 'text-white'
                    }`}
                  >
                    {track.title}
                  </div>
                  <div className="truncate text-xs text-slate-400">
                    {track.artist} · {track.album}
                    {allowBookmarkJump && track.bookmarkTimeSec
                      ? ` · Marcador ${formatDuration(track.bookmarkTimeSec)}`
                      : ''}
                  </div>
                </div>
              </button>

              <div className="flex shrink-0 items-center gap-1">
                <span className="hidden font-mono-tabular text-xs text-slate-500 sm:inline">
                  {formatDuration(track.duration)}
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleFavoriteTrack(track.id);
                  }}
                  aria-label={track.favorite ? 'Quitar de favoritos' : 'Agregar a favoritos'}
                  className={`press-spring flex h-9 w-9 items-center justify-center rounded-full ${
                    track.favorite ? 'text-rose-400' : 'text-slate-500 hover:text-slate-200'
                  }`}
                >
                  <Heart className={`h-4 w-4 ${track.favorite ? 'fill-current' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleBookmarkTrack(
                      track.id,
                      isCurrent && currentTime > 2 ? Math.floor(currentTime) : 0
                    );
                  }}
                  aria-label={track.bookmarked ? 'Quitar marcador' : 'Guardar marcador'}
                  className={`press-spring flex h-9 w-9 items-center justify-center rounded-full ${
                    track.bookmarked ? 'text-[#ff2d55]' : 'text-slate-500 hover:text-slate-200'
                  }`}
                >
                  <Bookmark className={`h-4 w-4 ${track.bookmarked ? 'fill-current' : ''}`} />
                </button>
                {onEditTrack && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditTrack(track);
                    }}
                    aria-label="Editar información y carátula"
                    title="Editar título, artista, álbum y carátula"
                    className="press-spring flex h-9 w-9 items-center justify-center rounded-full text-slate-400 hover:text-white"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                )}
                {playlists.length > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPlaylistPickerTrackId((prev) => (prev === track.id ? null : track.id));
                    }}
                    aria-label="Añadir a lista"
                    className="press-spring flex h-9 w-9 items-center justify-center rounded-full text-slate-400 hover:text-white"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {playlistPickerTrackId && (
          <div className="anim-backdrop-enter fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 backdrop-blur-sm sm:items-center">
            <div className="anim-sheet-enter ios-glass-capsule w-full max-w-sm rounded-3xl p-5">
              <h3 className="font-display text-base font-semibold text-white">
                Agregar a lista de reproducción
              </h3>
              <div className="mt-3 flex flex-col gap-1.5">
                {playlists.map((pl) => {
                  const has = pl.trackIds.includes(playlistPickerTrackId);
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => {
                        toggleTrackInPlaylist(pl.id, playlistPickerTrackId);
                        setPlaylistPickerTrackId(null);
                      }}
                      className={`press-spring flex min-h-[44px] items-center justify-between rounded-2xl px-3.5 text-sm font-medium ${
                        has ? 'bg-[#ff2d55] text-white' : 'bg-white/10 text-slate-200 hover:bg-white/15'
                      }`}
                    >
                      <span className="truncate">{pl.name}</span>
                      <span className="text-xs opacity-80">{has ? 'Incluida' : 'Agregar'}</span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setPlaylistPickerTrackId(null)}
                className="press-spring mt-3 min-h-[42px] w-full rounded-2xl bg-white/10 text-xs font-semibold text-slate-200"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  // ROOT APPLE MUSIC CATEGORY LIST (or Global Search Results when typing in top search)
  if (!selectedCategory) {
    const globalMatches = effectiveQuery ? filterTracks(tracks) : [];
    const matchingCats = effectiveQuery
      ? categories.filter((c) => c.label.toLowerCase().includes(effectiveQuery))
      : categories;

    return (
      <div className="flex flex-1 flex-col px-4 pt-1 pb-4">
        {christmasMode && (
          <div className="christmas-shell-frost relative mb-2.5 flex items-center justify-between overflow-hidden rounded-2xl border border-sky-200/35 bg-gradient-to-r from-emerald-950/65 via-[#0b1f33]/75 to-rose-950/65 px-3.5 py-2.5">
            <SnowCap className="h-3.5 opacity-95" />
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <TreePine className="h-4 w-4 text-emerald-300" />
              <span>Biblioteca · Edición Navideña</span>
            </div>
            <Snowflake className="h-4 w-4 text-sky-200" />
          </div>
        )}
        {/* Smart Library Stats Strip */}
        <div className="mb-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-2 py-2">
            <div className="font-mono-tabular text-sm font-bold text-white">{tracks.length}</div>
            <div className="text-[10px] text-slate-400">Canciones</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-2 py-2">
            <div className="font-mono-tabular text-sm font-bold text-white">
              {tracks.reduce((acc, t) => acc + (t.playCount || 0), 0)}
            </div>
            <div className="text-[10px] text-slate-400">Reproducciones</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-2 py-2">
            <div className="font-mono-tabular text-sm font-bold text-white">
              {tracks.filter((t) => !t.coverUrl).length}
            </div>
            <div className="text-[10px] text-slate-400">Sin carátula</div>
          </div>
        </div>
        {effectiveQuery && (
          <div className="mb-4 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                Resultados en tu música ({globalMatches.length})
              </h3>
            </div>
            {globalMatches.length > 0 &&
              renderTrackRows(globalMatches.slice(0, 12), 'Sin coincidencias')}
          </div>
        )}

        <div className="flex flex-col">
          {matchingCats.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => handleCategoryClick(cat.id)}
              className="press-spring group flex min-h-[54px] w-full items-center justify-between gap-3 border-b border-white/[0.08] px-1 py-2 text-left transition-colors hover:bg-white/[0.04]"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3.5">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center ${
                    christmasMode ? 'text-[#ff3b5c]' : 'text-[#ff2d55]'
                  }`}
                >
                  {cat.icon}
                </span>
                <span className="truncate text-[17px] font-medium tracking-[-0.01em] text-white">
                  {cat.label}
                </span>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {cat.count && (
                  <span className="max-w-[120px] truncate text-xs font-medium text-slate-400">
                    {cat.count}
                  </span>
                )}
                {!cat.hideChevron && (
                  <ChevronRight className="h-[18px] w-[18px] text-slate-500 transition-transform group-hover:translate-x-0.5" />
                )}
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // CATEGORY DRILLDOWN VIEW
  const activeCatMeta = categories.find((c) => c.id === selectedCategory);

  const activeGroupList: GroupedCollection[] | null =
    selectedCategory === 'albums'
      ? albumGroups
      : selectedCategory === 'albumArtists'
      ? albumArtistGroups
      : selectedCategory === 'artists'
      ? artistGroups
      : selectedCategory === 'genres'
      ? genreGroups
      : selectedCategory === 'composers'
      ? composerGroups
      : null;

  const selectedGroup =
    activeGroupList && selectedGroupKey
      ? activeGroupList.find((g) => g.key === selectedGroupKey) || null
      : null;

  let trackListForView: Track[] = [];
  if (selectedGroup) {
    trackListForView = filterTracks(selectedGroup.tracks);
  } else if (selectedCategory === 'favorites') {
    trackListForView = filterTracks(favoriteTracks);
  } else if (selectedCategory === 'recents') {
    trackListForView = effectiveQuery ? filterTracks(recentTracks) : recentTracks;
  } else if (selectedCategory === 'bookmarks') {
    trackListForView = filterTracks(bookmarkedTracks);
  } else if (selectedCategory === 'songs') {
    trackListForView = filterTracks(tracks);
  } else if (selectedCategory === 'unplayed') {
    trackListForView = filterTracks(unplayedTracks);
  } else if (selectedCategory === 'playlists' && selectedPlaylistId) {
    const pl = playlists.find((p) => p.id === selectedPlaylistId);
    const plTracks = pl ? tracks.filter((t) => pl.trackIds.includes(t.id)) : [];
    trackListForView = filterTracks(plTracks);
  }

  return (
    <div key={`${selectedCategory}-${selectedGroupKey || 'root'}`} className="anim-folder-enter flex flex-1 flex-col gap-3 px-4 pt-1 pb-4">
      {/* Sub-header with Back + Title */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            if (selectedGroup) {
              setSelectedGroupKey(null);
            } else if (selectedPlaylistId) {
              setSelectedPlaylistId(null);
            } else {
              onSelectCategory(null);
            }
          }}
          className="press-spring flex min-h-[38px] items-center gap-1 rounded-full bg-white/[0.08] pr-3 pl-2 text-xs font-semibold text-[#ff2d55] hover:bg-white/[0.14]"
        >
          <ChevronLeft className="h-4 w-4" />
          <span>{selectedGroup || selectedPlaylistId ? activeCatMeta?.label : 'Biblioteca'}</span>
        </button>

        <h2 className="truncate font-display text-base font-semibold text-white">
          {selectedGroup
            ? selectedGroup.label
            : selectedPlaylistId
            ? playlists.find((p) => p.id === selectedPlaylistId)?.name
            : activeCatMeta?.label}
        </h2>

        {selectedCategory !== 'onlineFiles' && (() => {
          const isLeafList =
            (!activeGroupList || Boolean(selectedGroup)) &&
            (selectedCategory !== 'playlists' || Boolean(selectedPlaylistId));
          const shufflePool = isLeafList ? trackListForView : tracks;
          return (
            <button
              type="button"
              onClick={() => onShufflePlayTracks(shufflePool)}
              disabled={shufflePool.length === 0}
              aria-label="Reproducción aleatoria"
              className="press-spring flex h-9 w-9 items-center justify-center rounded-full bg-white/[0.08] text-[#ff2d55] hover:bg-white/[0.14] disabled:opacity-40"
            >
              <Shuffle className="h-4 w-4" />
            </button>
          );
        })()}
      </div>

      {/* ONLINE FILES VIEW */}
      {selectedCategory === 'onlineFiles' && (
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => onOpenModule('radio')}
            className={`press-spring ios-glass-capsule relative flex items-center justify-between overflow-hidden rounded-2xl p-4 text-left ${
              christmasMode ? 'christmas-shell-frost' : ''
            }`}
          >
            {christmasMode && <SnowCap className="h-3.5 opacity-90" />}
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#ff2d55]/20 text-[#ff2d55]">
                <Radio className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-white">Radio FM Costa Rica en vivo</div>
                <div className="text-xs text-slate-400">
                  Colosal, Radio Hit, 103, Azul, Amor FM, 94.7, Columbia y más
                </div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={() => onOpenModule('spotify')}
            className={`press-spring ios-glass-capsule relative flex items-center justify-between overflow-hidden rounded-2xl p-4 text-left ${
              christmasMode ? 'christmas-shell-frost' : ''
            }`}
          >
            {christmasMode && <SnowCap className="h-3.5 opacity-90" />}
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                <Disc3 className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-white">Spotify In-App</div>
                <div className="text-xs text-slate-400">Listas y podcasts dentro de PrismaTune</div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={() => onOpenModule('soundcloud')}
            className={`press-spring ios-glass-capsule relative flex items-center justify-between overflow-hidden rounded-2xl p-4 text-left ${
              christmasMode ? 'christmas-shell-frost' : ''
            }`}
          >
            {christmasMode && <SnowCap className="h-3.5 opacity-90" />}
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-500/20 text-orange-300">
                <Globe className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-white">SoundCloud In-App</div>
                <div className="text-xs text-slate-400">Explora y reproduce streams en línea</div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </button>
        </div>
      )}

      {/* SEARCH + SORT CONTROLS */}
      {selectedCategory !== 'onlineFiles' && (
        <div className="flex items-center gap-2">
          <div className="flex flex-1 items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.06] px-3 py-2">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar en esta sección..."
              className="w-full bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 rounded-2xl border border-white/10 bg-white/[0.06] px-2.5 py-2">
            <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-[#ff2d55]" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as LibrarySortOption)}
              aria-label="Ordenar música"
              className="bg-transparent text-xs font-medium text-white focus:outline-none"
            >
              <option value="recent" className="bg-[#12141a] text-white">
                Recientes
              </option>
              <option value="title" className="bg-[#12141a] text-white">
                Título A–Z
              </option>
              <option value="artist" className="bg-[#12141a] text-white">
                Artista
              </option>
              <option value="duration" className="bg-[#12141a] text-white">
                Duración
              </option>
              <option value="plays" className="bg-[#12141a] text-white">
                Más sonadas
              </option>
            </select>
          </div>
        </div>
      )}

      {/* PLAYLISTS ROOT */}
      {selectedCategory === 'playlists' && !selectedPlaylistId && (
        <div className="flex flex-col gap-3">
          <form onSubmit={handleCreatePlaylist} className="flex gap-2">
            <input
              type="text"
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              placeholder="Crear nueva lista..."
              className="flex-1 rounded-2xl border border-white/10 bg-white/[0.06] px-3.5 py-2 text-sm text-white placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="submit"
              className="press-spring flex min-h-[42px] items-center gap-1.5 rounded-2xl bg-[#ff2d55] px-4 text-xs font-semibold text-white hover:brightness-110"
            >
              <Plus className="h-4 w-4" />
              <span>Crear</span>
            </button>
          </form>

          {playlists.length === 0 ? (
            <div className="rounded-3xl border border-white/10 bg-white/[0.04] p-6 text-center text-sm text-slate-400">
              Aún no tienes listas de reproducción. Crea una arriba para organizar tu música real.
            </div>
          ) : (
            <div className="flex flex-col">
              {playlists.map((pl) => {
                const firstTrack = tracks.find((t) => pl.trackIds.includes(t.id));
                return (
                  <div
                    key={pl.id}
                    className="flex items-center justify-between gap-2 border-b border-white/[0.08] py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedPlaylistId(pl.id)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#ff2d55]/20 text-[#ff2d55]">
                        {firstTrack?.coverUrl ? (
                          <img
                            src={firstTrack.coverUrl}
                            alt={pl.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ListMusic className="h-5 w-5" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[15px] font-semibold text-white">
                          {pl.name}
                        </div>
                        <div className="text-xs text-slate-400">
                          {pl.trackIds.length} canción(es)
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 text-slate-500" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onSavePlaylists(playlists.filter((p) => p.id !== pl.id))}
                      aria-label={`Eliminar lista ${pl.name}`}
                      className="press-spring flex h-9 w-9 items-center justify-center rounded-full text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* GROUPED ALBUMS / ARTISTS / GENRES / COMPOSERS */}
      {activeGroupList && !selectedGroup && (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {activeGroupList.length === 0 ? (
            <div className="col-span-full rounded-3xl border border-white/10 bg-white/[0.04] p-6 text-center text-sm text-slate-400">
              No hay elementos disponibles. Carga tus carpetas en Archivos para ver tu biblioteca real.
            </div>
          ) : (
            activeGroupList.map((group) => (
              <button
                key={group.key}
                type="button"
                onClick={() => setSelectedGroupKey(group.key)}
                className={`press-spring group relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.05] p-2.5 text-left hover:bg-white/[0.09] ${
                  christmasMode ? 'christmas-shell-frost' : ''
                }`}
              >
                {christmasMode && <SnowCap className="h-3.5 opacity-90" />}
                <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-slate-900">
                  {group.coverUrl ? (
                    <img
                      src={group.coverUrl}
                      alt={group.label}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#ff2d55]/25 via-slate-900 to-slate-950 text-[#ff2d55]">
                      {selectedCategory === 'artists' || selectedCategory === 'albumArtists' ? (
                        <Users className="h-8 w-8" />
                      ) : (
                        <Disc3 className="h-8 w-8" />
                      )}
                    </div>
                  )}
                </div>
                <div className="mt-2 truncate text-sm font-semibold text-white">{group.label}</div>
                <div className="truncate text-[11px] text-slate-400">{group.subtitle}</div>
              </button>
            ))
          )}
        </div>
      )}

      {/* TRACKS LIST FOR FLAT CATEGORIES OR SELECTED GROUP/PLAYLIST */}
      {selectedCategory !== 'onlineFiles' &&
        (!activeGroupList || selectedGroup) &&
        (selectedCategory !== 'playlists' || selectedPlaylistId) &&
        renderTrackRows(
          trackListForView,
          selectedCategory === 'favorites'
            ? 'Toca el corazón en cualquier canción para guardarla en Favoritos.'
            : selectedCategory === 'bookmarks'
            ? 'Toca el ícono de marcador en cualquier canción para guardar tu punto exacto.'
            : selectedCategory === 'unplayed'
            ? '¡Ya reprodujiste todas las canciones cargadas!'
            : 'No hay canciones reales en esta categoría todavía.',
          selectedCategory === 'bookmarks'
        )}
    </div>
  );
};
