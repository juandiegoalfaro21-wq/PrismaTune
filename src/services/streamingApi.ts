export type StreamingPlatform = 'spotify' | 'soundcloud';

export interface StreamingStatusResponse {
  spotify: { configured: boolean; connected: boolean };
  soundcloud: { configured: boolean; connected: boolean };
}

export interface SpotifyImage {
  url: string;
}

export interface SpotifyTrack {
  id: string;
  uri: string;
  name: string;
  duration_ms: number;
  preview_url: string | null;
  artists: { id: string; name: string }[];
  album: {
    id: string;
    name: string;
    images: SpotifyImage[];
  };
}

export interface SpotifyPlaylist {
  id: string;
  uri: string;
  name: string;
  description?: string;
  images: SpotifyImage[];
  tracks: { total: number };
  owner?: { display_name?: string };
}

export interface SpotifyAlbum {
  id: string;
  uri: string;
  name: string;
  images: SpotifyImage[];
  artists: { name: string }[];
}

export interface SpotifyProfile {
  id: string;
  display_name: string;
  email?: string;
  product?: string;
  images?: SpotifyImage[];
  followers?: { total: number };
}

export interface SpotifyDevice {
  id: string;
  is_active: boolean;
  name: string;
  type: string;
  volume_percent: number | null;
}

export interface SpotifyPlaybackState {
  is_playing: boolean;
  progress_ms: number;
  shuffle_state: boolean;
  repeat_state: 'off' | 'context' | 'track';
  device: SpotifyDevice | null;
  item: SpotifyTrack | null;
}

export interface SoundCloudUser {
  id: number;
  username: string;
  full_name?: string;
  avatar_url?: string;
  followers_count?: number;
  track_count?: number;
  playlist_count?: number;
}

export interface SoundCloudTrack {
  id: number;
  title: string;
  duration: number; // ms
  artwork_url: string | null;
  permalink_url: string;
  access?: string;
  playback_count?: number;
  user?: {
    id: number;
    username: string;
    avatar_url?: string;
  };
}

export interface SoundCloudPlaylist {
  id: number;
  title: string;
  artwork_url: string | null;
  track_count: number;
  permalink_url: string;
  user?: { username: string };
  tracks?: SoundCloudTrack[];
}

export function isTrustedOAuthOrigin(origin: string): boolean {
  return origin === window.location.origin;
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const text = await resp.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }
  if (!resp.ok) {
    const errObj = (data || {}) as { error?: string | { message?: string }; code?: string };
    const message =
      typeof errObj.error === 'string'
        ? errObj.error
        : errObj.error?.message || `Error HTTP ${resp.status}`;
    const err = new Error(message) as Error & { code?: string; status?: number };
    err.code = errObj.code;
    err.status = resp.status;
    throw err;
  }
  return data as T;
}

export const streamingApi = {
  getStatus: () => apiJson<StreamingStatusResponse>('/api/streaming/status'),

  getAuthUrl: (provider: StreamingPlatform) =>
    apiJson<{ url: string }>(`/api/auth/${provider}/url`),

  logout: (provider: StreamingPlatform) =>
    apiJson<{ ok: boolean }>(`/api/auth/${provider}/logout`, { method: 'POST' }),

  // Spotify
  getSpotifyMe: () => apiJson<SpotifyProfile>('/api/spotify/me'),
  getSpotifySdkToken: () => apiJson<{ accessToken: string }>('/api/spotify/sdk-token'),
  getSpotifyLibrary: () =>
    apiJson<{
      savedTracks: { items: { track: SpotifyTrack }[] };
      playlists: { items: SpotifyPlaylist[] };
      recentTracks: { items: { track: SpotifyTrack }[] };
      topTracks: { items: SpotifyTrack[] };
    }>('/api/spotify/library'),
  getSpotifyPlaylistTracks: (id: string) =>
    apiJson<{ items: { track: SpotifyTrack | null }[] }>(
      `/api/spotify/playlist/${encodeURIComponent(id)}`
    ),
  searchSpotify: (q: string) =>
    apiJson<{
      tracks: { items: SpotifyTrack[] };
      playlists: { items: SpotifyPlaylist[] };
      albums: { items: SpotifyAlbum[] };
    }>(`/api/spotify/search?q=${encodeURIComponent(q)}`),
  getSpotifyPlayer: () =>
    apiJson<{ playback: SpotifyPlaybackState | null; devices: SpotifyDevice[] }>(
      '/api/spotify/player'
    ),
  spotifyPlay: (body?: {
    device_id?: string;
    uris?: string[];
    context_uri?: string;
    offset?: { position?: number; uri?: string };
  }) =>
    apiJson('/api/spotify/player/play', {
      method: 'PUT',
      body: JSON.stringify(body || {}),
    }),
  spotifyPause: () => apiJson('/api/spotify/player/pause', { method: 'PUT' }),
  spotifyNext: () => apiJson('/api/spotify/player/next', { method: 'POST' }),
  spotifyPrevious: () => apiJson('/api/spotify/player/previous', { method: 'POST' }),
  spotifySeek: (position_ms: number) =>
    apiJson('/api/spotify/player/seek', {
      method: 'PUT',
      body: JSON.stringify({ position_ms }),
    }),
  spotifyVolume: (volume_percent: number) =>
    apiJson('/api/spotify/player/volume', {
      method: 'PUT',
      body: JSON.stringify({ volume_percent }),
    }),
  spotifyShuffle: (state: boolean) =>
    apiJson('/api/spotify/player/shuffle', {
      method: 'PUT',
      body: JSON.stringify({ state }),
    }),
  spotifyRepeat: (state: 'off' | 'context' | 'track') =>
    apiJson('/api/spotify/player/repeat', {
      method: 'PUT',
      body: JSON.stringify({ state }),
    }),
  spotifyTransferDevice: (device_id: string, play = true) =>
    apiJson('/api/spotify/player/transfer', {
      method: 'PUT',
      body: JSON.stringify({ device_id, play }),
    }),
  spotifyToggleLike: (id: string, like: boolean) =>
    apiJson('/api/spotify/tracks/like', {
      method: like ? 'PUT' : 'DELETE',
      body: JSON.stringify({ id }),
    }),

  // SoundCloud
  getSoundCloudMe: () => apiJson<SoundCloudUser>('/api/soundcloud/me'),
  getSoundCloudLibrary: () =>
    apiJson<{
      likes: { collection?: SoundCloudTrack[] } | SoundCloudTrack[];
      playlists: SoundCloudPlaylist[];
      myTracks: SoundCloudTrack[];
    }>('/api/soundcloud/library'),
  getSoundCloudPlaylist: (id: number) =>
    apiJson<SoundCloudPlaylist>(`/api/soundcloud/playlist/${encodeURIComponent(String(id))}`),
  searchSoundCloud: (q: string) =>
    apiJson<{ tracks: SoundCloudTrack[]; playlists: SoundCloudPlaylist[] }>(
      `/api/soundcloud/search?q=${encodeURIComponent(q)}`
    ),
  soundCloudToggleLike: (id: number, like: boolean) =>
    apiJson(`/api/soundcloud/tracks/${encodeURIComponent(String(id))}/like`, {
      method: like ? 'POST' : 'DELETE',
    }),
};
