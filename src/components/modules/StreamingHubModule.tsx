import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Disc3,
  ExternalLink,
  Heart,
  Laptop2,
  Link2,
  ListMusic,
  LogOut,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Repeat,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Smartphone,
  Speaker,
  UserCheck,
  WifiOff,
} from 'lucide-react';
import {
  SoundCloudPlaylist,
  SoundCloudTrack,
  SoundCloudUser,
  SpotifyAlbum,
  SpotifyDevice,
  SpotifyPlaybackState,
  SpotifyPlaylist,
  SpotifyProfile,
  SpotifyTrack,
  StreamingPlatform,
  StreamingStatusResponse,
  isTrustedOAuthOrigin,
  streamingApi,
} from '../../services/streamingApi';
import { storage } from '../../services/storage';
import { ProgressMotionStyle, ProgressTipStyle } from '../../types/prismatune';
import { WavyProgressBar } from '../WavyProgressBar';

interface StreamingHubModuleProps {
  liquidGlass: boolean;
  initialPlatform: StreamingPlatform;
  isOnline: boolean;
  internalVolume: number;
  progressBarAnimated?: boolean;
  progressBarStyle?: ProgressMotionStyle;
  progressBarTip?: ProgressTipStyle;
  onPauseLocalAudio: () => void;
}

interface SpotifyPlayerInstance {
  connect: () => Promise<boolean>;
  disconnect: () => void;
  addListener: (event: string, cb: (payload: unknown) => void) => void;
  togglePlay: () => Promise<void>;
  nextTrack: () => Promise<void>;
  previousTrack: () => Promise<void>;
  seek: (ms: number) => Promise<void>;
  setVolume: (v: number) => Promise<void>;
}

declare global {
  interface Window {
    onSpotifyWebPlaybackSDKReady?: () => void;
    Spotify?: {
      Player: new (opts: {
        name: string;
        getOAuthToken: (cb: (token: string) => void) => void;
        volume?: number;
      }) => SpotifyPlayerInstance;
    };
  }
}

function formatMs(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '00:00';
  const totalSec = Math.floor(ms / 1000);
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function normalizeSpotifyEmbed(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return storage.getSpotifyUrl();
  if (trimmed.includes('open.spotify.com/embed/')) return trimmed;
  const uriMatch = trimmed.match(/^spotify:(track|album|playlist|artist|episode|show):([a-zA-Z0-9]+)$/);
  if (uriMatch) {
    return `https://open.spotify.com/embed/${uriMatch[1]}/${uriMatch[2]}?utm_source=generator&theme=0`;
  }
  const match = trimmed.match(/open\.spotify\.com\/(track|album|playlist|artist|episode|show)\/([a-zA-Z0-9]+)/);
  if (match) {
    return `https://open.spotify.com/embed/${match[1]}/${match[2]}?utm_source=generator&theme=0`;
  }
  return trimmed;
}

function normalizeSoundCloudEmbed(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return storage.getSoundCloudUrl();
  if (trimmed.includes('w.soundcloud.com/player/')) return trimmed;
  if (trimmed.includes('soundcloud.com/')) {
    const encoded = encodeURIComponent(trimmed);
    return `https://w.soundcloud.com/player/?url=${encoded}&color=%23e11d48&auto_play=true&hide_related=false&show_comments=false&show_user=true&show_reposts=false&visual=true`;
  }
  return trimmed;
}

function getSoundCloudArt(url: string | null | undefined): string | null {
  if (!url) return null;
  return url.replace('-large.', '-t300x300.');
}

export const StreamingHubModule: React.FC<StreamingHubModuleProps> = ({
  liquidGlass,
  initialPlatform,
  isOnline,
  internalVolume,
  progressBarAnimated = true,
  progressBarStyle = 'snake',
  progressBarTip = 'bead',
  onPauseLocalAudio,
}) => {
  const [platform, setPlatform] = useState<StreamingPlatform>(initialPlatform);
  useEffect(() => {
    setPlatform(initialPlatform);
  }, [initialPlatform]);

  const [status, setStatus] = useState<StreamingStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [connecting, setConnecting] = useState<StreamingPlatform | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [copiedUri, setCopiedUri] = useState(false);

  // Fallback direct embed drawer (optional before OAuth keys are set)
  const [showEmbedFallback, setShowEmbedFallback] = useState(false);
  const [embedUrlInput, setEmbedUrlInput] = useState('');
  const [spotifyEmbed, setSpotifyEmbed] = useState(() => storage.getSpotifyUrl());
  const [soundcloudEmbed, setSoundcloudEmbed] = useState(() => storage.getSoundCloudUrl());

  // Spotify state
  const [spProfile, setSpProfile] = useState<SpotifyProfile | null>(null);
  const [spTab, setSpTab] = useState<'library' | 'playlists' | 'recent' | 'search' | 'devices'>('library');
  const [spSavedTracks, setSpSavedTracks] = useState<SpotifyTrack[]>([]);
  const [spPlaylists, setSpPlaylists] = useState<SpotifyPlaylist[]>([]);
  const [spRecentTracks, setSpRecentTracks] = useState<SpotifyTrack[]>([]);
  const [spSelectedPlaylist, setSpSelectedPlaylist] = useState<SpotifyPlaylist | null>(null);
  const [spPlaylistTracks, setSpPlaylistTracks] = useState<SpotifyTrack[]>([]);
  const [spSearchQuery, setSpSearchQuery] = useState('');
  const [spSearchLoading, setSpSearchLoading] = useState(false);
  const [spSearchResults, setSpSearchResults] = useState<{
    tracks: SpotifyTrack[];
    playlists: SpotifyPlaylist[];
    albums: SpotifyAlbum[];
  }>({ tracks: [], playlists: [], albums: [] });
  const [spDevices, setSpDevices] = useState<SpotifyDevice[]>([]);
  const [spPlayback, setSpPlayback] = useState<SpotifyPlaybackState | null>(null);
  const [spSdkDeviceId, setSpSdkDeviceId] = useState<string | null>(null);
  const [spFallbackTrack, setSpFallbackTrack] = useState<SpotifyTrack | null>(null);
  const [spActionNote, setSpActionNote] = useState<string | null>(null);
  const [spLikedIds, setSpLikedIds] = useState<Set<string>>(new Set());
  const [spLoadingLib, setSpLoadingLib] = useState(false);

  // SoundCloud state
  const [scProfile, setScProfile] = useState<SoundCloudUser | null>(null);
  const [scTab, setScTab] = useState<'likes' | 'playlists' | 'mytracks' | 'search'>('likes');
  const [scLikes, setScLikes] = useState<SoundCloudTrack[]>([]);
  const [scPlaylists, setScPlaylists] = useState<SoundCloudPlaylist[]>([]);
  const [scMyTracks, setScMyTracks] = useState<SoundCloudTrack[]>([]);
  const [scSelectedPlaylist, setScSelectedPlaylist] = useState<SoundCloudPlaylist | null>(null);
  const [scPlaylistTracks, setScPlaylistTracks] = useState<SoundCloudTrack[]>([]);
  const [scSearchQuery, setScSearchQuery] = useState('');
  const [scSearchLoading, setScSearchLoading] = useState(false);
  const [scSearchTracks, setScSearchTracks] = useState<SoundCloudTrack[]>([]);
  const [scSearchPlaylists, setScSearchPlaylists] = useState<SoundCloudPlaylist[]>([]);
  const [scLikedIds, setScLikedIds] = useState<Set<number>>(new Set());
  const [scLoadingLib, setScLoadingLib] = useState(false);

  // SoundCloud integrated audio player
  const [scActiveTrack, setScActiveTrack] = useState<SoundCloudTrack | null>(null);
  const [scQueue, setScQueue] = useState<SoundCloudTrack[]>([]);
  const [scIsPlaying, setScIsPlaying] = useState(false);
  const [scCurrentMs, setScCurrentMs] = useState(0);
  const [scDurationMs, setScDurationMs] = useState(0);
  const [scStreamFallbackUrl, setScStreamFallbackUrl] = useState<string | null>(null);
  const [scPlayerError, setScPlayerError] = useState<string | null>(null);

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);
  const spPlayerRef = useRef<SpotifyPlayerInstance | null>(null);
  const scAudioRef = useRef<HTMLAudioElement | null>(null);
  const spPreviewAudioRef = useRef<HTMLAudioElement | null>(null);

  const surface = liquidGlass ? 'glass-surface-subtle' : 'flat-surface-subtle';
  const cardSurface = liquidGlass ? 'glass-surface' : 'flat-surface';

  const stopPopupPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const refreshStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const s = await streamingApi.getStatus();
      setStatus(s);
    } catch {
      setStatus(null);
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  const loadSpotifyData = useCallback(async () => {
    setSpLoadingLib(true);
    try {
      const [me, lib, playerData] = await Promise.all([
        streamingApi.getSpotifyMe(),
        streamingApi.getSpotifyLibrary(),
        streamingApi.getSpotifyPlayer(),
      ]);
      setSpProfile(me);
      const saved = (lib.savedTracks?.items || [])
        .map((i) => i.track)
        .filter(Boolean);
      setSpSavedTracks(saved);
      setSpLikedIds(new Set(saved.map((t) => t.id)));
      setSpPlaylists((lib.playlists?.items || []).filter(Boolean));
      const recent = (lib.recentTracks?.items || []).map((i) => i.track).filter(Boolean);
      const top = (lib.topTracks?.items || []).filter(Boolean);
      const seen = new Set<string>();
      const combined: SpotifyTrack[] = [];
      for (const t of [...recent, ...top]) {
        if (!seen.has(t.id)) {
          seen.add(t.id);
          combined.push(t);
        }
      }
      setSpRecentTracks(combined);
      setSpDevices(playerData.devices || []);
      setSpPlayback(playerData.playback || null);
    } catch (err) {
      setSpActionNote(err instanceof Error ? err.message : 'Error al cargar datos de Spotify');
    } finally {
      setSpLoadingLib(false);
    }
  }, []);

  const loadSoundCloudData = useCallback(async () => {
    setScLoadingLib(true);
    try {
      const [me, lib] = await Promise.all([
        streamingApi.getSoundCloudMe(),
        streamingApi.getSoundCloudLibrary(),
      ]);
      setScProfile(me);
      const rawLikes = Array.isArray(lib.likes) ? lib.likes : lib.likes?.collection || [];
      setScLikes(rawLikes);
      setScLikedIds(new Set(rawLikes.map((t) => t.id)));
      setScPlaylists(Array.isArray(lib.playlists) ? lib.playlists : []);
      setScMyTracks(Array.isArray(lib.myTracks) ? lib.myTracks : []);
      if (rawLikes.length > 0 && !scActiveTrack) {
        setScQueue(rawLikes);
      }
    } catch (err) {
      setScPlayerError(err instanceof Error ? err.message : 'Error al cargar datos de SoundCloud');
    } finally {
      setScLoadingLib(false);
    }
  }, [scActiveTrack]);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  useEffect(() => {
    if (status?.spotify.connected) {
      loadSpotifyData();
    }
  }, [status?.spotify.connected, loadSpotifyData]);

  useEffect(() => {
    if (status?.soundcloud.connected) {
      loadSoundCloudData();
    }
  }, [status?.soundcloud.connected, loadSoundCloudData]);

  // OAuth popup message listener
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;

      const data = event.data as {
        type?: string;
        provider?: StreamingPlatform;
        error?: string;
      };
      if (data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPopupPolling();
        popupRef.current = null;
        setConnecting(null);
        setAuthError(null);
        refreshStatus();
      } else if (data?.type === 'OAUTH_AUTH_ERROR') {
        stopPopupPolling();
        popupRef.current = null;
        setConnecting(null);
        setAuthError(data.error || 'No se pudo completar la autenticación.');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPopupPolling();
    };
  }, [refreshStatus]);

  // Sync internal volume to SoundCloud HTMLAudioElement, Spotify Preview audio, & Spotify Web SDK
  useEffect(() => {
    const clampedVol = Math.max(0, Math.min(1, internalVolume));
    if (scAudioRef.current) scAudioRef.current.volume = clampedVol;
    if (spPreviewAudioRef.current) spPreviewAudioRef.current.volume = clampedVol;
    if (spPlayerRef.current) {
      spPlayerRef.current.setVolume(clampedVol).catch(() => {});
    }
  }, [internalVolume]);

  // Initialize Spotify Web Playback SDK when Spotify Premium is connected
  useEffect(() => {
    if (!status?.spotify.connected || !isOnline || spProfile?.product !== 'premium') {
      return;
    }

    let cancelled = false;

    const initSdk = () => {
      if (cancelled || !window.Spotify || spPlayerRef.current) return;
      const player = new window.Spotify.Player({
        name: 'PrismaTune Player',
        volume: Math.max(0, Math.min(1, internalVolume)),
        getOAuthToken: (cb) => {
          streamingApi
            .getSpotifySdkToken()
            .then((res) => cb(res.accessToken))
            .catch(() => {});
        },
      });

      player.addListener('ready', (payload) => {
        const { device_id } = payload as { device_id: string };
        if (!cancelled) {
          setSpSdkDeviceId(device_id);
          streamingApi
            .getSpotifyPlayer()
            .then((d) => setSpDevices(d.devices || []))
            .catch(() => {});
        }
      });

      player.addListener('player_state_changed', (state) => {
        if (!state || cancelled) return;
        const s = state as {
          paused: boolean;
          position: number;
          duration: number;
          shuffle: boolean;
          repeat_mode: number;
          track_window?: {
            current_track?: {
              id: string;
              uri: string;
              name: string;
              artists: { name: string }[];
              album: { name: string; images: { url: string }[] };
            };
          };
        };
        const current = s.track_window?.current_track;
        if (current) {
          setSpPlayback((prev) => ({
            is_playing: !s.paused,
            progress_ms: s.position,
            shuffle_state: s.shuffle,
            repeat_state: s.repeat_mode === 2 ? 'track' : s.repeat_mode === 1 ? 'context' : 'off',
            device: prev?.device || {
              id: spSdkDeviceId || 'prismatune',
              is_active: true,
              name: 'PrismaTune Player',
              type: 'Computer',
              volume_percent: Math.round(internalVolume * 100),
            },
            item: {
              id: current.id,
              uri: current.uri,
              name: current.name,
              duration_ms: s.duration,
              preview_url: null,
              artists: current.artists.map((a, idx) => ({ id: String(idx), name: a.name })),
              album: {
                id: current.uri,
                name: current.album.name,
                images: current.album.images,
              },
            },
          }));
        }
      });

      player.connect().catch(() => {});
      spPlayerRef.current = player;
    };

    if (window.Spotify) {
      initSdk();
    } else {
      window.onSpotifyWebPlaybackSDKReady = initSdk;
      if (!document.querySelector('script[src="https://sdk.scdn.co/spotify-player.js"]')) {
        const script = document.createElement('script');
        script.src = 'https://sdk.scdn.co/spotify-player.js';
        script.async = true;
        document.body.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
      if (spPlayerRef.current) {
        spPlayerRef.current.disconnect();
        spPlayerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status?.spotify.connected, spProfile?.product, isOnline]);

  // Poll Spotify Connect playback state periodically when playing
  useEffect(() => {
    if (!status?.spotify.connected || !spPlayback?.is_playing) return;
    const timer = window.setInterval(() => {
      streamingApi
        .getSpotifyPlayer()
        .then((d) => {
          if (d.playback) setSpPlayback(d.playback);
          setSpDevices(d.devices || []);
        })
        .catch(() => {});
    }, 3500);
    return () => window.clearInterval(timer);
  }, [status?.spotify.connected, spPlayback?.is_playing]);

  // Cleanup SoundCloud / preview audio on unmount or when local audio takes over
  useEffect(() => {
    const stopStreamingAudio = () => {
      if (scAudioRef.current) {
        scAudioRef.current.pause();
        scAudioRef.current.removeAttribute('src');
        scAudioRef.current.load();
      }
      if (spPreviewAudioRef.current) {
        spPreviewAudioRef.current.pause();
        spPreviewAudioRef.current.removeAttribute('src');
        spPreviewAudioRef.current.load();
      }
      setScIsPlaying(false);
    };
    window.addEventListener('prismatune:stop-external-audio', stopStreamingAudio);
    return () => {
      window.removeEventListener('prismatune:stop-external-audio', stopStreamingAudio);
      stopStreamingAudio();
    };
  }, []);

  const handleConnect = async (target: StreamingPlatform) => {
    setAuthError(null);
    setConnecting(target);
    try {
      const { url } = await streamingApi.getAuthUrl(target);
      const popup = window.open(url, 'oauth_popup', 'width=600,height=720');
      if (!popup) {
        setConnecting(null);
        setAuthError('Permite las ventanas emergentes (popups) en tu navegador para conectar tu cuenta.');
        return;
      }

      popupRef.current = popup;
      stopPopupPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPopupPolling();
        popupRef.current = null;
        setConnecting(null);
        await refreshStatus();
      }, 500);
    } catch (err) {
      setConnecting(null);
      setAuthError(
        err instanceof Error ? err.message : 'No se pudo iniciar la conexión con la plataforma.'
      );
    }
  };

  const handleDisconnect = async (target: StreamingPlatform) => {
    try {
      await streamingApi.logout(target);
    } catch {
      // ignore
    }
    if (target === 'spotify') {
      spPlayerRef.current?.disconnect();
      spPlayerRef.current = null;
      setSpProfile(null);
      setSpPlayback(null);
      setSpFallbackTrack(null);
      if (spPreviewAudioRef.current) spPreviewAudioRef.current.pause();
    } else {
      if (scAudioRef.current) {
        scAudioRef.current.pause();
        scAudioRef.current.removeAttribute('src');
        scAudioRef.current.load();
      }
      setScProfile(null);
      setScActiveTrack(null);
      setScIsPlaying(false);
    }
    await refreshStatus();
  };

  // ==================== SPOTIFY ACTIONS ====================
  const handleSpotifySearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = spSearchQuery.trim();
    if (!q) return;
    setSpSearchLoading(true);
    setSpActionNote(null);
    try {
      const res = await streamingApi.searchSpotify(q);
      setSpSearchResults({
        tracks: res.tracks?.items || [],
        playlists: res.playlists?.items || [],
        albums: res.albums?.items || [],
      });
    } catch (err) {
      setSpActionNote(err instanceof Error ? err.message : 'Error al buscar en Spotify');
    } finally {
      setSpSearchLoading(false);
    }
  };

  const handleOpenSpotifyPlaylist = async (pl: SpotifyPlaylist) => {
    setSpSelectedPlaylist(pl);
    setSpPlaylistTracks([]);
    try {
      const res = await streamingApi.getSpotifyPlaylistTracks(pl.id);
      setSpPlaylistTracks(
        (res.items || []).map((i) => i.track).filter((t): t is SpotifyTrack => Boolean(t))
      );
    } catch (err) {
      setSpActionNote(err instanceof Error ? err.message : 'No se pudo abrir la playlist');
    }
  };

  const handlePlaySpotifyTrack = async (track: SpotifyTrack, contextUri?: string) => {
    onPauseLocalAudio();
    window.dispatchEvent(new Event('prismatune:stop-radio'));
    if (scAudioRef.current) scAudioRef.current.pause();
    setSpActionNote(null);
    setSpFallbackTrack(null);

    const targetDevice = spSdkDeviceId || spDevices.find((d) => d.is_active)?.id || spDevices[0]?.id;

    try {
      await streamingApi.spotifyPlay({
        device_id: targetDevice,
        ...(contextUri
          ? { context_uri: contextUri, offset: { uri: track.uri } }
          : { uris: [track.uri] }),
      });
      const playerState = await streamingApi.getSpotifyPlayer();
      if (playerState.playback) setSpPlayback(playerState.playback);
    } catch {
      // Fallback: si no hay dispositivo Spotify Premium activo, reproducir dentro de PrismaTune
      setSpFallbackTrack(track);
      if (track.preview_url && spPreviewAudioRef.current) {
        spPreviewAudioRef.current.src = track.preview_url;
        spPreviewAudioRef.current.volume = Math.max(0, Math.min(1, internalVolume));
        spPreviewAudioRef.current.play().catch(() => {});
        setSpActionNote(
          'Sin dispositivo Spotify Connect Premium activo: reproduciendo pista integrada dentro de PrismaTune.'
        );
      } else {
        setSpActionNote(
          'Modo reproductor Spotify integrado activo (para control remoto completo de pistas completas requiere Spotify Premium o un dispositivo activo).'
        );
      }
    }
  };

  const handleToggleSpotifyPlayPause = async () => {
    onPauseLocalAudio();
    window.dispatchEvent(new Event('prismatune:stop-radio'));
    try {
      if (spPlayerRef.current && spSdkDeviceId && spPlayback?.device?.id === spSdkDeviceId) {
        await spPlayerRef.current.togglePlay();
      } else if (spPlayback?.is_playing) {
        await streamingApi.spotifyPause();
      } else {
        await streamingApi.spotifyPlay({
          device_id: spSdkDeviceId || spDevices[0]?.id,
        });
      }
      const d = await streamingApi.getSpotifyPlayer();
      if (d.playback) setSpPlayback(d.playback);
    } catch (err) {
      setSpActionNote(err instanceof Error ? err.message : 'Inicia reproducción desde una pista.');
    }
  };

  const handleToggleSpotifyLike = async (trackId: string) => {
    const currentlyLiked = spLikedIds.has(trackId);
    try {
      await streamingApi.spotifyToggleLike(trackId, !currentlyLiked);
      setSpLikedIds((prev) => {
        const next = new Set(prev);
        if (currentlyLiked) next.delete(trackId);
        else next.add(trackId);
        return next;
      });
    } catch (err) {
      setSpActionNote(err instanceof Error ? err.message : 'No se pudo actualizar Me Gusta');
    }
  };

  // ==================== SOUNDCLOUD ACTIONS ====================
  const handleSoundCloudSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = scSearchQuery.trim();
    if (!q) return;
    setScSearchLoading(true);
    setScPlayerError(null);
    try {
      const res = await streamingApi.searchSoundCloud(q);
      setScSearchTracks(Array.isArray(res.tracks) ? res.tracks : []);
      setScSearchPlaylists(Array.isArray(res.playlists) ? res.playlists : []);
    } catch (err) {
      setScPlayerError(err instanceof Error ? err.message : 'Error al buscar en SoundCloud');
    } finally {
      setScSearchLoading(false);
    }
  };

  const handleOpenSoundCloudPlaylist = async (pl: SoundCloudPlaylist) => {
    setScSelectedPlaylist(pl);
    setScPlaylistTracks(pl.tracks || []);
    try {
      const full = await streamingApi.getSoundCloudPlaylist(pl.id);
      if (Array.isArray(full.tracks)) {
        setScPlaylistTracks(full.tracks);
      }
    } catch {
      // Keep existing tracks if any
    }
  };

  const playSoundCloudTrack = useCallback(
    (track: SoundCloudTrack, listContext?: SoundCloudTrack[]) => {
      onPauseLocalAudio();
      window.dispatchEvent(new Event('prismatune:stop-radio'));
      if (spPreviewAudioRef.current) spPreviewAudioRef.current.pause();
      if (listContext && listContext.length > 0) setScQueue(listContext);

      setScActiveTrack(track);
      setScStreamFallbackUrl(null);
      setScPlayerError(null);
      setScCurrentMs(0);
      setScDurationMs(track.duration || 0);

      const audio = scAudioRef.current;
      if (!audio) return;

      audio.pause();
      audio.src = `/api/soundcloud/audio/${encodeURIComponent(String(track.id))}`;
      audio.volume = Math.max(0, Math.min(1, internalVolume));
      audio.load();
      audio
        .play()
        .then(() => {
          setScIsPlaying(true);
        })
        .catch(() => {
          // Fallback to official inline SoundCloud widget if direct stream is blocked/DRM
          setScIsPlaying(false);
          setScStreamFallbackUrl(normalizeSoundCloudEmbed(track.permalink_url));
        });
    },
    [internalVolume, onPauseLocalAudio]
  );

  const handleToggleSoundCloudPlay = () => {
    const audio = scAudioRef.current;
    if (!audio || !scActiveTrack) return;
    if (scIsPlaying) {
      audio.pause();
      setScIsPlaying(false);
    } else {
      onPauseLocalAudio();
      window.dispatchEvent(new Event('prismatune:stop-radio'));
      audio
        .play()
        .then(() => setScIsPlaying(true))
        .catch(() => setScStreamFallbackUrl(normalizeSoundCloudEmbed(scActiveTrack.permalink_url)));
    }
  };

  const handleNextSoundCloud = () => {
    if (scQueue.length === 0 || !scActiveTrack) return;
    const idx = scQueue.findIndex((t) => t.id === scActiveTrack.id);
    const nextIdx = idx >= 0 ? (idx + 1) % scQueue.length : 0;
    playSoundCloudTrack(scQueue[nextIdx]);
  };

  const handlePrevSoundCloud = () => {
    if (scQueue.length === 0 || !scActiveTrack) return;
    const idx = scQueue.findIndex((t) => t.id === scActiveTrack.id);
    const prevIdx = idx >= 0 ? (idx - 1 + scQueue.length) % scQueue.length : 0;
    playSoundCloudTrack(scQueue[prevIdx]);
  };

  const handleToggleSoundCloudLike = async (trackId: number) => {
    const liked = scLikedIds.has(trackId);
    try {
      await streamingApi.soundCloudToggleLike(trackId, !liked);
      setScLikedIds((prev) => {
        const next = new Set(prev);
        if (liked) next.delete(trackId);
        else next.add(trackId);
        return next;
      });
    } catch (err) {
      setScPlayerError(err instanceof Error ? err.message : 'No se pudo actualizar favorito');
    }
  };

  const callbackUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/auth/callback/${platform}` : '';
  const isPlatformConnected = Boolean(status?.[platform]?.connected);
  const isPlatformConfigured = Boolean(status?.[platform]?.configured);

  const handleCopyCallback = () => {
    if (!callbackUrl || !navigator.clipboard) return;
    navigator.clipboard.writeText(callbackUrl).then(() => {
      setCopiedUri(true);
      window.setTimeout(() => setCopiedUri(false), 1800);
    });
  };

  const handleEmbedLoad = (e: React.FormEvent) => {
    e.preventDefault();
    if (!embedUrlInput.trim()) return;
    onPauseLocalAudio();
    window.dispatchEvent(new Event('prismatune:stop-radio'));
    if (platform === 'spotify') {
      const next = normalizeSpotifyEmbed(embedUrlInput);
      setSpotifyEmbed(next);
      storage.saveSpotifyUrl(next);
    } else {
      const next = normalizeSoundCloudEmbed(embedUrlInput);
      setSoundcloudEmbed(next);
      storage.saveSoundCloudUrl(next);
    }
    setEmbedUrlInput('');
  };

  return (
    <div className="flex flex-1 flex-col gap-3 px-4 py-3">
      {/* Hidden audio elements for SoundCloud direct streaming & Spotify previews */}
      <audio
        ref={scAudioRef}
        onTimeUpdate={() => {
          if (!scAudioRef.current) return;
          setScCurrentMs((scAudioRef.current.currentTime || 0) * 1000);
          if (Number.isFinite(scAudioRef.current.duration) && scAudioRef.current.duration > 0) {
            setScDurationMs(scAudioRef.current.duration * 1000);
          }
        }}
        onEnded={() => {
          setScIsPlaying(false);
          handleNextSoundCloud();
        }}
        onError={() => {
          if (scActiveTrack && scAudioRef.current?.getAttribute('src')) {
            setScIsPlaying(false);
            setScStreamFallbackUrl(normalizeSoundCloudEmbed(scActiveTrack.permalink_url));
          }
        }}
      />
      <audio ref={spPreviewAudioRef} />

      {/* Top Platform Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">
            Spotify & SoundCloud
          </h2>
          <p className="text-xs text-slate-400">
            Conecta tus cuentas reales para buscar, navegar y controlar todo dentro de PrismaTune
          </p>
        </div>

        <div className={`flex items-center gap-1 rounded-xl p-1 ${surface}`}>
          <button
            type="button"
            onClick={() => {
              setPlatform('spotify');
              setAuthError(null);
            }}
            className={`press-spring flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${
              platform === 'spotify'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Disc3 className="h-3.5 w-3.5" />
            <span>Spotify</span>
            {status?.spotify.connected && (
              <span className="h-2 w-2 rounded-full bg-emerald-300" title="Conectado" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setPlatform('soundcloud');
              setAuthError(null);
            }}
            className={`press-spring flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-semibold ${
              platform === 'soundcloud'
                ? 'bg-orange-600 text-white shadow-sm'
                : 'text-slate-300 hover:bg-white/5 hover:text-white'
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            <span>SoundCloud</span>
            {status?.soundcloud.connected && (
              <span className="h-2 w-2 rounded-full bg-orange-200" title="Conectado" />
            )}
          </button>
        </div>
      </div>

      {!isOnline && (
        <div className={`flex items-center gap-2 rounded-2xl px-4 py-3 text-xs text-amber-200 ${cardSurface}`}>
          <WifiOff className="h-4 w-4 shrink-0 text-amber-400" />
          <span>
            Sin conexión a Internet. Conéctate a una red para acceder a tu cuenta real de{' '}
            {platform === 'spotify' ? 'Spotify' : 'SoundCloud'}.
          </span>
        </div>
      )}

      {/* ==================== NOT CONNECTED: AGREGAR / ABRIR APP ==================== */}
      {!loadingStatus && !isPlatformConnected && (
        <div className={`flex flex-col gap-4 rounded-3xl p-5 ${cardSurface}`}>
          <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:text-left">
            <div
              className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-white shadow-lg ${
                platform === 'spotify'
                  ? 'bg-gradient-to-br from-emerald-500 to-emerald-800'
                  : 'bg-gradient-to-br from-orange-500 to-rose-700'
              }`}
            >
              {platform === 'spotify' ? <Disc3 className="h-8 w-8" /> : <Radio className="h-8 w-8" />}
            </div>
            <div className="flex-1">
              <h3 className="font-display text-lg font-semibold text-white">
                {platform === 'spotify' ? 'Agregar app Spotify' : 'Agregar app SoundCloud'}
              </h3>
              <p className="mt-0.5 text-xs text-slate-300">
                {platform === 'spotify'
                  ? 'Inicia sesión con tu cuenta real de Spotify para ver tus playlists, canciones favoritas, historial, buscador completo y control de reproducción aquí mismo.'
                  : 'Conecta tu cuenta real de SoundCloud para escuchar tus favoritos, playlists, pistas subidas y buscar todo el catálogo dentro de PrismaTune.'}
              </p>
            </div>
          </div>

          {authError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2.5 text-xs text-amber-100"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>{authError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={!isOnline || connecting === platform}
              onClick={() => handleConnect(platform)}
              className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-2xl px-5 text-sm font-semibold text-white transition disabled:opacity-50 ${
                platform === 'spotify'
                  ? 'bg-emerald-600 hover:bg-emerald-500'
                  : 'bg-orange-600 hover:bg-orange-500'
              }`}
            >
              <ExternalLink className="h-4 w-4" />
              <span>
                {connecting === platform
                  ? `Conectando ${platform === 'spotify' ? 'Spotify' : 'SoundCloud'}...`
                  : `Abrir app y conectar ${platform === 'spotify' ? 'Spotify' : 'SoundCloud'}`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowEmbedFallback((v) => !v)}
              className={`min-h-[44px] rounded-2xl px-4 text-xs font-medium text-slate-200 hover:bg-white/10 ${surface}`}
            >
              {showEmbedFallback ? 'Ocultar enlace rápido' : 'Usar por enlace'}
            </button>
          </div>

          {!isPlatformConfigured && (
            <div className={`rounded-2xl border border-white/10 p-3.5 text-xs text-slate-300 ${surface}`}>
              <div className="font-semibold text-white">
                Configuración de credenciales requerida para cuenta real:
              </div>
              <p className="mt-1 text-slate-400">
                Registra esta URL de retorno (Callback URI) en tu panel de desarrollador de{' '}
                {platform === 'spotify' ? 'Spotify Developer Dashboard' : 'SoundCloud Apps'} y guarda{' '}
                <code className="text-rose-300">
                  {platform === 'spotify'
                    ? 'SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET'
                    : 'SOUNDCLOUD_CLIENT_ID / SOUNDCLOUD_CLIENT_SECRET'}
                </code>{' '}
                en <strong>Settings &gt; Secrets</strong>:
              </p>
              <div className="mt-2 flex items-center gap-2 rounded-xl bg-black/40 px-3 py-2">
                <code className="min-w-0 flex-1 truncate font-mono text-[11px] text-emerald-300">
                  {callbackUrl}
                </code>
                <button
                  type="button"
                  onClick={handleCopyCallback}
                  className="flex shrink-0 items-center gap-1 rounded-lg bg-white/10 px-2 py-1 text-[11px] text-white hover:bg-white/20"
                >
                  {copiedUri ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  <span>{copiedUri ? 'Copiado' : 'Copiar'}</span>
                </button>
              </div>
            </div>
          )}

          {showEmbedFallback && (
            <div className="flex flex-col gap-2.5 border-t border-white/10 pt-3">
              <form onSubmit={handleEmbedLoad} className="flex gap-2">
                <div className={`flex flex-1 items-center gap-2 rounded-xl px-3 py-2 ${surface}`}>
                  <Link2 className="h-4 w-4 shrink-0 text-slate-400" />
                  <input
                    type="url"
                    value={embedUrlInput}
                    onChange={(e) => setEmbedUrlInput(e.target.value)}
                    placeholder={`Pega un enlace público de ${platform === 'spotify' ? 'Spotify' : 'SoundCloud'}...`}
                    className="w-full bg-transparent text-xs text-white placeholder:text-slate-400 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[40px] rounded-xl bg-rose-600 px-3.5 text-xs font-semibold text-white hover:bg-rose-500"
                >
                  Cargar
                </button>
              </form>
              <iframe
                src={platform === 'spotify' ? spotifyEmbed : soundcloudEmbed}
                title={`${platform} rápido`}
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                className="h-64 w-full rounded-2xl border-0 bg-black/40"
              />
            </div>
          )}
        </div>
      )}

      {/* ==================== SPOTIFY CONNECTED FULL APP ==================== */}
      {platform === 'spotify' && isPlatformConnected && (
        <div key="spotify-app" className="anim-module-enter flex flex-1 flex-col gap-3">
          {/* Account Banner */}
          <div className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 ${surface}`}>
            <div className="flex items-center gap-2.5">
              {spProfile?.images?.[0]?.url ? (
                <img
                  src={spProfile.images[0].url}
                  alt={spProfile.display_name}
                  className="h-9 w-9 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-600 text-white">
                  <UserCheck className="h-4 w-4" />
                </div>
              )}
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <span>{spProfile?.display_name || 'Cuenta Spotify'}</span>
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  {spProfile?.product && (
                    <span className="rounded-md bg-emerald-500/20 px-1.5 py-0.5 text-[10px] uppercase text-emerald-200">
                      {spProfile.product}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-400">
                  {spSdkDeviceId ? 'Reproductor PrismaTune activo' : 'Spotify Connect listo'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={loadSpotifyData}
                aria-label="Sincronizar biblioteca de Spotify"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-slate-200 hover:bg-white/20"
              >
                <RefreshCw className={`h-4 w-4 ${spLoadingLib ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => handleDisconnect('spotify')}
                className="flex min-h-[36px] items-center gap-1 rounded-xl bg-rose-500/20 px-2.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/35"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Salir</span>
              </button>
            </div>
          </div>

          {spActionNote && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/30 bg-amber-500/15 px-3 py-2 text-xs text-amber-100">
              <span>{spActionNote}</span>
              <button
                type="button"
                onClick={() => setSpActionNote(null)}
                className="text-amber-200 underline"
              >
                OK
              </button>
            </div>
          )}

          {/* Spotify Tabs */}
          <div className={`grid grid-cols-5 gap-1 rounded-xl p-1 ${surface}`}>
            {(
              [
                { id: 'library', label: 'Biblioteca' },
                { id: 'playlists', label: 'Playlists' },
                { id: 'recent', label: 'Recientes' },
                { id: 'search', label: 'Buscar' },
                { id: 'devices', label: 'Equipos' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSpTab(item.id);
                  if (item.id !== 'playlists') setSpSelectedPlaylist(null);
                }}
                className={`press-spring min-h-[36px] rounded-lg px-1 text-[11px] font-semibold ${
                  spTab === item.id
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Search input when in search tab */}
          {spTab === 'search' && (
            <form onSubmit={handleSpotifySearch} className="anim-popover-enter flex gap-2">
              <div className={`flex flex-1 items-center gap-2 rounded-xl px-3 py-2 ${surface}`}>
                <Search className="h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  value={spSearchQuery}
                  onChange={(e) => setSpSearchQuery(e.target.value)}
                  placeholder="Buscar canciones, artistas, álbumes o playlists en Spotify..."
                  className="w-full bg-transparent text-xs text-white placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={spSearchLoading}
                className="press-spring min-h-[40px] rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                {spSearchLoading ? '...' : 'Buscar'}
              </button>
            </form>
          )}

          {/* Spotify Content Area */}
          <div
            key={`sp-${spTab}-${spSelectedPlaylist?.id || 'root'}`}
            className={`${spSelectedPlaylist ? 'anim-folder-enter' : 'anim-tab-enter'} flex flex-1 flex-col gap-1.5 overflow-y-auto pr-0.5 max-h-[320px]`}
          >
            {spTab === 'playlists' && !spSelectedPlaylist && (
              spPlaylists.length === 0 ? (
                <div className={`rounded-2xl p-5 text-center text-xs text-slate-400 ${surface}`}>
                  No se encontraron playlists en tu cuenta.
                </div>
              ) : (
                spPlaylists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => handleOpenSpotifyPlaylist(pl)}
                    className={`flex items-center gap-3 rounded-2xl p-2 text-left transition hover:bg-white/10 ${surface}`}
                  >
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-slate-900">
                      {pl.images?.[0]?.url ? (
                        <img src={pl.images[0].url} alt={pl.name} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-emerald-400">
                          <ListMusic className="h-5 w-5" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-white">{pl.name}</div>
                      <div className="truncate text-xs text-slate-400">
                        {pl.tracks?.total || 0} pistas · {pl.owner?.display_name || 'Spotify'}
                      </div>
                    </div>
                  </button>
                ))
              )
            )}

            {spTab === 'playlists' && spSelectedPlaylist && (
              <>
                <div className="flex items-center justify-between gap-2 pb-1">
                  <button
                    type="button"
                    onClick={() => setSpSelectedPlaylist(null)}
                    className="flex min-h-[34px] items-center gap-1 rounded-xl bg-white/10 px-2.5 text-xs font-semibold text-emerald-200"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Playlists</span>
                  </button>
                  <span className="truncate text-xs font-semibold text-white">
                    {spSelectedPlaylist.name}
                  </span>
                </div>
                {spPlaylistTracks.map((t) => (
                  <SpotifyTrackRow
                    key={t.id}
                    track={t}
                    surface={surface}
                    isCurrent={spPlayback?.item?.id === t.id || spFallbackTrack?.id === t.id}
                    liked={spLikedIds.has(t.id)}
                    onPlay={() => handlePlaySpotifyTrack(t, spSelectedPlaylist.uri)}
                    onToggleLike={() => handleToggleSpotifyLike(t.id)}
                  />
                ))}
              </>
            )}

            {(spTab === 'library' || spTab === 'recent') &&
              (spTab === 'library' ? spSavedTracks : spRecentTracks).map((t) => (
                <SpotifyTrackRow
                  key={t.id}
                  track={t}
                  surface={surface}
                  isCurrent={spPlayback?.item?.id === t.id || spFallbackTrack?.id === t.id}
                  liked={spLikedIds.has(t.id)}
                  onPlay={() => handlePlaySpotifyTrack(t)}
                  onToggleLike={() => handleToggleSpotifyLike(t.id)}
                />
              ))}

            {spTab === 'search' && (
              <>
                {spSearchResults.tracks.map((t) => (
                  <SpotifyTrackRow
                    key={t.id}
                    track={t}
                    surface={surface}
                    isCurrent={spPlayback?.item?.id === t.id || spFallbackTrack?.id === t.id}
                    liked={spLikedIds.has(t.id)}
                    onPlay={() => handlePlaySpotifyTrack(t)}
                    onToggleLike={() => handleToggleSpotifyLike(t.id)}
                  />
                ))}
                {spSearchResults.playlists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => {
                      setSpTab('playlists');
                      handleOpenSpotifyPlaylist(pl);
                    }}
                    className={`flex items-center gap-3 rounded-2xl p-2 text-left hover:bg-white/10 ${surface}`}
                  >
                    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-slate-900">
                      {pl.images?.[0]?.url ? (
                        <img src={pl.images[0].url} alt={pl.name} className="h-full w-full object-cover" />
                      ) : (
                        <ListMusic className="m-2.5 h-5 w-5 text-emerald-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-white">{pl.name}</div>
                      <div className="text-[11px] text-emerald-300">Playlist · Abrir pistas</div>
                    </div>
                  </button>
                ))}
              </>
            )}

            {spTab === 'devices' && (
              spDevices.length === 0 ? (
                <div className={`rounded-2xl p-5 text-center text-xs text-slate-400 ${surface}`}>
                  No se detectaron dispositivos Spotify Connect activos. Abre Spotify en tu teléfono o
                  usa una cuenta Premium para activar &quot;PrismaTune Player&quot;.
                </div>
              ) : (
                spDevices.map((dev) => (
                  <button
                    key={dev.id}
                    type="button"
                    onClick={() => streamingApi.spotifyTransferDevice(dev.id, true).then(loadSpotifyData)}
                    className={`flex items-center justify-between gap-3 rounded-2xl p-3 text-left transition ${
                      dev.is_active ? 'border border-emerald-400/50 bg-emerald-500/15' : surface
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      {dev.type === 'Smartphone' ? (
                        <Smartphone className="h-4 w-4 text-emerald-300" />
                      ) : dev.type === 'Speaker' ? (
                        <Speaker className="h-4 w-4 text-emerald-300" />
                      ) : (
                        <Laptop2 className="h-4 w-4 text-emerald-300" />
                      )}
                      <div>
                        <div className="text-xs font-semibold text-white">{dev.name}</div>
                        <div className="text-[11px] text-slate-400">
                          {dev.type} {dev.is_active ? '· Activo ahora' : '· Tocar para transferir'}
                        </div>
                      </div>
                    </div>
                    {dev.is_active && <CheckCircle2 className="h-4 w-4 text-emerald-400" />}
                  </button>
                ))
              )
            )}
          </div>

          {/* Inline Spotify Track Player Fallback (Free / no active Connect device) */}
          {spFallbackTrack && (
            <iframe
              key={spFallbackTrack.id}
              src={`https://open.spotify.com/embed/track/${spFallbackTrack.id}?utm_source=generator&theme=0`}
              title={spFallbackTrack.name}
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              className="h-20 w-full rounded-2xl border-0"
            />
          )}

          {/* Spotify Active Control Bar */}
          {spPlayback?.item && (
            <div className={`flex flex-col gap-2 rounded-2xl p-3 ${cardSurface}`}>
              <div className="flex items-center gap-3">
                <div key={spPlayback.item.id} className="anim-song-swap flex min-w-0 flex-1 items-center gap-3">
                  <img
                    src={spPlayback.item.album.images?.[0]?.url || ''}
                    alt={spPlayback.item.name}
                    className="h-11 w-11 shrink-0 rounded-xl bg-slate-900 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-white">
                      {spPlayback.item.name}
                    </div>
                    <div className="truncate text-xs text-slate-300">
                      {spPlayback.item.artists.map((a) => a.name).join(', ')}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => streamingApi.spotifyShuffle(!spPlayback.shuffle_state)}
                    className={`flex h-8 w-8 items-center justify-center rounded-full ${
                      spPlayback.shuffle_state ? 'text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => streamingApi.spotifyPrevious()}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white"
                  >
                    <SkipBack className="h-3.5 w-3.5 fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleSpotifyPlayPause}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-600 text-white"
                  >
                    {spPlayback.is_playing ? (
                      <Pause className="h-4 w-4 fill-current" />
                    ) : (
                      <Play className="h-4 w-4 fill-current translate-x-0.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => streamingApi.spotifyNext()}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white"
                  >
                    <SkipForward className="h-3.5 w-3.5 fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      streamingApi.spotifyRepeat(
                        spPlayback.repeat_state === 'off'
                          ? 'context'
                          : spPlayback.repeat_state === 'context'
                          ? 'track'
                          : 'off'
                      )
                    }
                    className={`flex h-8 w-8 items-center justify-center rounded-full ${
                      spPlayback.repeat_state !== 'off' ? 'text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    <Repeat className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-2 text-[10px] font-mono-tabular text-slate-400">
                <span>{formatMs(spPlayback.progress_ms)}</span>
                <div className="flex-1">
                  <WavyProgressBar
                    value={spPlayback.progress_ms}
                    max={Math.max(1000, spPlayback.item.duration_ms)}
                    isPlaying={spPlayback.is_playing}
                    animated={progressBarAnimated}
                    motionStyle={progressBarStyle}
                    tipStyle={progressBarTip}
                    accentTheme="emerald"
                    ariaLabel="Progreso en Spotify"
                    onChange={(ms) => void streamingApi.spotifySeek(Math.round(ms))}
                  />
                </div>
                <span>{formatMs(spPlayback.item.duration_ms)}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== SOUNDCLOUD CONNECTED FULL APP ==================== */}
      {platform === 'soundcloud' && isPlatformConnected && (
        <div key="soundcloud-app" className="anim-module-enter flex flex-1 flex-col gap-3">
          {/* Account Banner */}
          <div className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 ${surface}`}>
            <div className="flex items-center gap-2.5">
              {scProfile?.avatar_url ? (
                <img
                  src={scProfile.avatar_url}
                  alt={scProfile.username}
                  className="h-9 w-9 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-600 text-white">
                  <Radio className="h-4 w-4" />
                </div>
              )}
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  <span>{scProfile?.full_name || scProfile?.username || 'Cuenta SoundCloud'}</span>
                  <CheckCircle2 className="h-3.5 w-3.5 text-orange-400" />
                </div>
                <div className="text-[11px] text-slate-400">
                  {scProfile?.followers_count ?? 0} seguidores · {scLikes.length} favoritos
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={loadSoundCloudData}
                aria-label="Sincronizar biblioteca SoundCloud"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-slate-200 hover:bg-white/20"
              >
                <RefreshCw className={`h-4 w-4 ${scLoadingLib ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => handleDisconnect('soundcloud')}
                className="flex min-h-[36px] items-center gap-1 rounded-xl bg-rose-500/20 px-2.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/35"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Salir</span>
              </button>
            </div>
          </div>

          {scPlayerError && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/30 bg-amber-500/15 px-3 py-2 text-xs text-amber-100">
              <span>{scPlayerError}</span>
              <button
                type="button"
                onClick={() => setScPlayerError(null)}
                className="text-amber-200 underline"
              >
                OK
              </button>
            </div>
          )}

          {/* SoundCloud Tabs */}
          <div className={`grid grid-cols-4 gap-1 rounded-xl p-1 ${surface}`}>
            {(
              [
                { id: 'likes', label: 'Favoritos' },
                { id: 'playlists', label: 'Playlists' },
                { id: 'mytracks', label: 'Mis Pistas' },
                { id: 'search', label: 'Buscar' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setScTab(item.id);
                  if (item.id !== 'playlists') setScSelectedPlaylist(null);
                }}
                className={`press-spring min-h-[36px] rounded-lg px-2 text-xs font-semibold ${
                  scTab === item.id
                    ? 'bg-orange-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {scTab === 'search' && (
            <form onSubmit={handleSoundCloudSearch} className="anim-popover-enter flex gap-2">
              <div className={`flex flex-1 items-center gap-2 rounded-xl px-3 py-2 ${surface}`}>
                <Search className="h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  value={scSearchQuery}
                  onChange={(e) => setScSearchQuery(e.target.value)}
                  placeholder="Buscar pistas, remixes o sets en SoundCloud..."
                  className="w-full bg-transparent text-xs text-white placeholder:text-slate-400 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={scSearchLoading}
                className="press-spring min-h-[40px] rounded-xl bg-orange-600 px-3.5 text-xs font-semibold text-white hover:bg-orange-500"
              >
                {scSearchLoading ? '...' : 'Buscar'}
              </button>
            </form>
          )}

          <div
            key={`sc-${scTab}-${scSelectedPlaylist?.id || 'root'}`}
            className={`${scSelectedPlaylist ? 'anim-folder-enter' : 'anim-tab-enter'} flex flex-1 flex-col gap-1.5 overflow-y-auto pr-0.5 max-h-[320px]`}
          >
            {scTab === 'playlists' && !scSelectedPlaylist && (
              scPlaylists.length === 0 ? (
                <div className={`rounded-2xl p-5 text-center text-xs text-slate-400 ${surface}`}>
                  No hay playlists en tu cuenta de SoundCloud.
                </div>
              ) : (
                scPlaylists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => handleOpenSoundCloudPlaylist(pl)}
                    className={`flex items-center gap-3 rounded-2xl p-2 text-left transition hover:bg-white/10 ${surface}`}
                  >
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-slate-900">
                      {getSoundCloudArt(pl.artwork_url) ? (
                        <img
                          src={getSoundCloudArt(pl.artwork_url)!}
                          alt={pl.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-orange-400">
                          <ListMusic className="h-5 w-5" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-white">{pl.title}</div>
                      <div className="truncate text-xs text-slate-400">
                        {pl.track_count} pistas · {pl.user?.username || 'SoundCloud'}
                      </div>
                    </div>
                  </button>
                ))
              )
            )}

            {scTab === 'playlists' && scSelectedPlaylist && (
              <>
                <div className="flex items-center justify-between gap-2 pb-1">
                  <button
                    type="button"
                    onClick={() => setScSelectedPlaylist(null)}
                    className="flex min-h-[34px] items-center gap-1 rounded-xl bg-white/10 px-2.5 text-xs font-semibold text-orange-200"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Playlists</span>
                  </button>
                  <span className="truncate text-xs font-semibold text-white">
                    {scSelectedPlaylist.title}
                  </span>
                </div>
                {scPlaylistTracks.map((t) => (
                  <SoundCloudTrackRow
                    key={t.id}
                    track={t}
                    surface={surface}
                    isCurrent={scActiveTrack?.id === t.id}
                    isPlaying={scIsPlaying && scActiveTrack?.id === t.id}
                    liked={scLikedIds.has(t.id)}
                    onPlay={() => playSoundCloudTrack(t, scPlaylistTracks)}
                    onToggleLike={() => handleToggleSoundCloudLike(t.id)}
                  />
                ))}
              </>
            )}

            {scTab === 'likes' &&
              scLikes.map((t) => (
                <SoundCloudTrackRow
                  key={t.id}
                  track={t}
                  surface={surface}
                  isCurrent={scActiveTrack?.id === t.id}
                  isPlaying={scIsPlaying && scActiveTrack?.id === t.id}
                  liked={scLikedIds.has(t.id)}
                  onPlay={() => playSoundCloudTrack(t, scLikes)}
                  onToggleLike={() => handleToggleSoundCloudLike(t.id)}
                />
              ))}

            {scTab === 'mytracks' &&
              (scMyTracks.length === 0 ? (
                <div className={`rounded-2xl p-5 text-center text-xs text-slate-400 ${surface}`}>
                  Aún no tienes pistas propias publicadas en SoundCloud.
                </div>
              ) : (
                scMyTracks.map((t) => (
                  <SoundCloudTrackRow
                    key={t.id}
                    track={t}
                    surface={surface}
                    isCurrent={scActiveTrack?.id === t.id}
                    isPlaying={scIsPlaying && scActiveTrack?.id === t.id}
                    liked={scLikedIds.has(t.id)}
                    onPlay={() => playSoundCloudTrack(t, scMyTracks)}
                    onToggleLike={() => handleToggleSoundCloudLike(t.id)}
                  />
                ))
              ))}

            {scTab === 'search' && (
              <>
                {scSearchTracks.map((t) => (
                  <SoundCloudTrackRow
                    key={t.id}
                    track={t}
                    surface={surface}
                    isCurrent={scActiveTrack?.id === t.id}
                    isPlaying={scIsPlaying && scActiveTrack?.id === t.id}
                    liked={scLikedIds.has(t.id)}
                    onPlay={() => playSoundCloudTrack(t, scSearchTracks)}
                    onToggleLike={() => handleToggleSoundCloudLike(t.id)}
                  />
                ))}
                {scSearchPlaylists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => {
                      setScTab('playlists');
                      handleOpenSoundCloudPlaylist(pl);
                    }}
                    className={`flex items-center gap-3 rounded-2xl p-2 text-left hover:bg-white/10 ${surface}`}
                  >
                    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-slate-900">
                      {getSoundCloudArt(pl.artwork_url) ? (
                        <img
                          src={getSoundCloudArt(pl.artwork_url)!}
                          alt={pl.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <ListMusic className="m-2.5 h-5 w-5 text-orange-400" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-white">{pl.title}</div>
                      <div className="text-[11px] text-orange-300">Playlist · {pl.track_count} pistas</div>
                    </div>
                  </button>
                ))}
              </>
            )}
          </div>

          {/* SoundCloud Widget Fallback if track stream requires embed */}
          {scStreamFallbackUrl && (
            <iframe
              key={scStreamFallbackUrl}
              src={scStreamFallbackUrl}
              title="Reproductor integrado de SoundCloud"
              allow="autoplay"
              className="h-28 w-full rounded-2xl border-0"
            />
          )}

          {/* Integrated SoundCloud Audio Player Bar */}
          {scActiveTrack && !scStreamFallbackUrl && (
            <div className={`flex flex-col gap-2 rounded-2xl p-3 ${cardSurface}`}>
              <div className="flex items-center gap-3">
                <div key={scActiveTrack.id} className="anim-song-swap flex min-w-0 flex-1 items-center gap-3">
                  <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-slate-900">
                    {getSoundCloudArt(scActiveTrack.artwork_url || scActiveTrack.user?.avatar_url) ? (
                      <img
                        src={getSoundCloudArt(scActiveTrack.artwork_url || scActiveTrack.user?.avatar_url)!}
                        alt={scActiveTrack.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-orange-400">
                        <Radio className="h-5 w-5" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-white">
                      {scActiveTrack.title}
                    </div>
                    <div className="truncate text-xs text-slate-300">
                      {scActiveTrack.user?.username || 'SoundCloud'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handlePrevSoundCloud}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white"
                  >
                    <SkipBack className="h-3.5 w-3.5 fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleSoundCloudPlay}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-600 text-white"
                  >
                    {scIsPlaying ? (
                      <Pause className="h-4 w-4 fill-current" />
                    ) : (
                      <Play className="h-4 w-4 fill-current translate-x-0.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleNextSoundCloud}
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white"
                  >
                    <SkipForward className="h-3.5 w-3.5 fill-current" />
                  </button>
                </div>
              </div>
              <div className="flex items-center gap-2 text-[10px] font-mono-tabular text-slate-400">
                <span>{formatMs(scCurrentMs)}</span>
                <div className="flex-1">
                  <WavyProgressBar
                    value={Math.min(scCurrentMs, scDurationMs)}
                    max={Math.max(1000, scDurationMs)}
                    isPlaying={scIsPlaying}
                    animated={progressBarAnimated}
                    motionStyle={progressBarStyle}
                    tipStyle={progressBarTip}
                    accentTheme="orange"
                    ariaLabel="Progreso en SoundCloud"
                    onChange={(ms) => {
                      if (scAudioRef.current) {
                        scAudioRef.current.currentTime = ms / 1000;
                      }
                    }}
                  />
                </div>
                <span>{formatMs(scDurationMs)}</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const SpotifyTrackRow: React.FC<{
  track: SpotifyTrack;
  surface: string;
  isCurrent: boolean;
  liked: boolean;
  onPlay: () => void;
  onToggleLike: () => void;
}> = ({ track, surface, isCurrent, liked, onPlay, onToggleLike }) => (
  <div
    className={`flex items-center justify-between gap-2 rounded-2xl p-2 transition ${
      isCurrent ? 'border border-emerald-400/50 bg-emerald-500/15' : `${surface} hover:bg-white/10`
    }`}
  >
    <button type="button" onClick={onPlay} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-slate-900">
        {track.album?.images?.[0]?.url ? (
          <img src={track.album.images[0].url} alt={track.name} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-emerald-400">
            <Disc3 className="h-5 w-5" />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-xs font-semibold text-white">{track.name}</div>
        <div className="truncate text-[11px] text-slate-400">
          {track.artists.map((a) => a.name).join(', ')}
        </div>
      </div>
    </button>
    <div className="flex shrink-0 items-center gap-1.5">
      <span className="font-mono-tabular text-[11px] text-slate-400">{formatMs(track.duration_ms)}</span>
      <button
        type="button"
        onClick={onToggleLike}
        aria-label={liked ? 'Quitar de Tus Me Gusta' : 'Guardar en Tus Me Gusta'}
        className={`flex h-8 w-8 items-center justify-center rounded-xl ${
          liked ? 'text-emerald-400' : 'text-slate-400 hover:text-white'
        }`}
      >
        <Heart className={`h-4 w-4 ${liked ? 'fill-current' : ''}`} />
      </button>
    </div>
  </div>
);

const SoundCloudTrackRow: React.FC<{
  track: SoundCloudTrack;
  surface: string;
  isCurrent: boolean;
  isPlaying: boolean;
  liked: boolean;
  onPlay: () => void;
  onToggleLike: () => void;
}> = ({ track, surface, isCurrent, isPlaying, liked, onPlay, onToggleLike }) => {
  const art = getSoundCloudArt(track.artwork_url || track.user?.avatar_url);
  return (
    <div
      className={`flex items-center justify-between gap-2 rounded-2xl p-2 transition ${
        isCurrent ? 'border border-orange-400/50 bg-orange-500/15' : `${surface} hover:bg-white/10`
      }`}
    >
      <button type="button" onClick={onPlay} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
        <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-slate-900">
          {art ? (
            <img src={art} alt={track.title} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-orange-400">
              <Radio className="h-5 w-5" />
            </div>
          )}
          {isCurrent && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-white">
              {isPlaying ? <Pause className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current" />}
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-semibold text-white">{track.title}</div>
          <div className="truncate text-[11px] text-slate-400">
            {track.user?.username || 'SoundCloud'}
          </div>
        </div>
      </button>
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="font-mono-tabular text-[11px] text-slate-400">{formatMs(track.duration)}</span>
        <button
          type="button"
          onClick={onToggleLike}
          aria-label={liked ? 'Quitar favorito' : 'Dar Me Gusta'}
          className={`flex h-8 w-8 items-center justify-center rounded-xl ${
            liked ? 'text-orange-400' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Heart className={`h-4 w-4 ${liked ? 'fill-current' : ''}`} />
        </button>
      </div>
    </div>
  );
};
