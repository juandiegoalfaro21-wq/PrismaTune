import 'dotenv/config';
import crypto from 'node:crypto';
import path from 'node:path';
import { Readable } from 'node:stream';
import type { ReadableStream as NodeReadableStream } from 'node:stream/web';
import express, { type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import {
  SOUNDCLOUD_SESSION_COOKIE,
  SPOTIFY_SESSION_COOKIE,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteProviderSession,
  getProviderSession,
  getRedirectUri,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveProviderSession,
} from './server/oauthHelpers.ts';
import { handleAudioTranscodeRequest } from './server/audioTranscoder.ts';
import { registerWifiTransferRoutes } from './server/wifiTransfer.ts';
import { registerAiAndPodcastRoutes } from './server/aiMusic.ts';

const SPOTIFY_AUTHORIZE_URL = 'https://accounts.spotify.com/authorize';
const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SPOTIFY_SCOPES = [
  'user-read-private',
  'user-read-email',
  'user-library-read',
  'user-library-modify',
  'playlist-read-private',
  'playlist-read-collaborative',
  'user-top-read',
  'user-read-recently-played',
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-read-currently-playing',
  'streaming',
].join(' ');

const SOUNDCLOUD_AUTHORIZE_URL = 'https://secure.soundcloud.com/authorize';
const SOUNDCLOUD_TOKEN_URL = 'https://secure.soundcloud.com/oauth/token';

const app = express();
app.set('trust proxy', 1);
app.use(express.json());
app.use(cookieParser());

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;

function isSafeId(val: unknown): val is string {
  return typeof val === 'string' && SAFE_ID_RE.test(val);
}

function isAllowedSoundCloudStreamUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    return (
      host === 'api.soundcloud.com' ||
      host.endsWith('.soundcloud.com') ||
      host.endsWith('.sndcdn.com')
    );
  } catch {
    return false;
  }
}

async function getValidSpotifyToken(req: Request, res: Response): Promise<string | null> {
  const sid = req.cookies?.[SPOTIFY_SESSION_COOKIE] as string | undefined;
  const session = getProviderSession(sid, 'spotify');
  if (!session) return null;

  if (Date.now() < session.tokenExpiresAt) {
    return session.accessToken;
  }

  const clientId = process.env['SPOTIFY_CLIENT_ID'] || '';
  const clientSecret = process.env['SPOTIFY_CLIENT_SECRET'] || '';
  if (!session.refreshToken || !clientId || !clientSecret) {
    return session.accessToken;
  }

  try {
    const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const resp = await fetch(SPOTIFY_TOKEN_URL, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: session.refreshToken,
      }),
    });
    const data = (await resp.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };
    if (resp.ok && data.access_token && sid) {
      saveProviderSession(
        sid,
        'spotify',
        data.access_token,
        data.refresh_token || session.refreshToken,
        data.expires_in
      );
      res.cookie(SPOTIFY_SESSION_COOKIE, sid, {
        ...BASE_COOKIE_OPTIONS,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      return data.access_token;
    }
  } catch {
    // Fallback to existing token
  }
  return session.accessToken;
}

async function getValidSoundCloudToken(req: Request, res: Response): Promise<string | null> {
  const sid = req.cookies?.[SOUNDCLOUD_SESSION_COOKIE] as string | undefined;
  const session = getProviderSession(sid, 'soundcloud');
  if (!session) return null;

  if (Date.now() < session.tokenExpiresAt) {
    return session.accessToken;
  }

  const clientId = process.env['SOUNDCLOUD_CLIENT_ID'] || '';
  const clientSecret = process.env['SOUNDCLOUD_CLIENT_SECRET'] || '';
  if (!session.refreshToken || !clientId || !clientSecret) {
    return session.accessToken;
  }

  try {
    const resp = await fetch(SOUNDCLOUD_TOKEN_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: session.refreshToken,
      }),
    });
    const data = (await resp.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
    };
    if (resp.ok && data.access_token && sid) {
      saveProviderSession(
        sid,
        'soundcloud',
        data.access_token,
        data.refresh_token || session.refreshToken,
        data.expires_in
      );
      res.cookie(SOUNDCLOUD_SESSION_COOKIE, sid, {
        ...BASE_COOKIE_OPTIONS,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      return data.access_token;
    }
  } catch {
    // Fallback to existing token
  }
  return session.accessToken;
}

async function spotifyFetch(token: string, apiPath: string, init?: RequestInit) {
  const resp = await fetch(`https://api.spotify.com/v1${apiPath}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const text = await resp.text();
  let json: unknown = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = { message: text };
    }
  }
  return { status: resp.status, ok: resp.ok, data: json };
}

async function soundCloudFetch(token: string, apiPath: string, init?: RequestInit) {
  const resp = await fetch(`https://api.soundcloud.com${apiPath}`, {
    ...init,
    headers: {
      Authorization: `OAuth ${token}`,
      Accept: 'application/json',
      ...(init?.headers || {}),
    },
  });
  const text = await resp.text();
  let json: unknown = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = { message: text };
    }
  }
  return { status: resp.status, ok: resp.ok, data: json };
}

function requireTrustedOrigin(req: Request, res: Response): boolean {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Origen no autorizado para esta operación.' });
    return false;
  }
  return true;
}

// ==================== STATUS ====================
app.get('/api/streaming/status', (req, res) => {
  const spSid = req.cookies?.[SPOTIFY_SESSION_COOKIE] as string | undefined;
  const scSid = req.cookies?.[SOUNDCLOUD_SESSION_COOKIE] as string | undefined;

  res.json({
    spotify: {
      configured: Boolean(
        process.env['SPOTIFY_CLIENT_ID'] && process.env['SPOTIFY_CLIENT_SECRET']
      ),
      connected: Boolean(getProviderSession(spSid, 'spotify')),
    },
    soundcloud: {
      configured: Boolean(
        process.env['SOUNDCLOUD_CLIENT_ID'] && process.env['SOUNDCLOUD_CLIENT_SECRET']
      ),
      connected: Boolean(getProviderSession(scSid, 'soundcloud')),
    },
  });
});

// ==================== SPOTIFY OAUTH ====================
app.get('/api/auth/spotify/url', (_req, res) => {
  const clientId = process.env['SPOTIFY_CLIENT_ID'];
  const clientSecret = process.env['SPOTIFY_CLIENT_SECRET'];
  if (!clientId || !clientSecret) {
    res.status(500).json({
      code: 'MISSING_SECRETS',
      error:
        'Configura SPOTIFY_CLIENT_ID y SPOTIFY_CLIENT_SECRET en Settings > Secrets de AI Studio.',
    });
    return;
  }

  const { state, nonce } = createOAuthState('spotify', false);
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: getRedirectUri('spotify'),
    scope: SPOTIFY_SCOPES,
    state,
    show_dialog: 'true',
  });
  res.json({ url: `${SPOTIFY_AUTHORIZE_URL}?${params.toString()}` });
});

app.get(['/auth/callback/spotify', '/auth/callback/spotify/'], async (req, res) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  const check = consumeOAuthState('spotify', state, stateNonce);
  if (error || !code || !check.valid) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml('spotify', false, error || 'Estado OAuth inválido o expirado'));
    return;
  }

  try {
    const clientId = process.env['SPOTIFY_CLIENT_ID'] || '';
    const clientSecret = process.env['SPOTIFY_CLIENT_SECRET'] || '';
    const basicAuth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');

    const tokenResp = await fetch(SPOTIFY_TOKEN_URL, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: getRedirectUri('spotify'),
      }),
    });

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error?: string;
      error_description?: string;
    };

    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
    }

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveProviderSession(
      sessionId,
      'spotify',
      tokenData.access_token,
      tokenData.refresh_token,
      tokenData.expires_in
    );
    res.cookie(SPOTIFY_SESSION_COOKIE, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml('spotify', true));
  } catch (err) {
    console.error('Spotify OAuth callback error:', err);
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml('spotify', false, 'No se pudo completar el inicio en Spotify'));
  }
});

app.post('/api/auth/spotify/logout', (req, res) => {
  if (!requireTrustedOrigin(req, res)) return;
  const sid = req.cookies?.[SPOTIFY_SESSION_COOKIE] as string | undefined;
  deleteProviderSession(sid);
  res.clearCookie(SPOTIFY_SESSION_COOKIE, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
});

// ==================== SOUNDCLOUD OAUTH ====================
app.get('/api/auth/soundcloud/url', (_req, res) => {
  const clientId = process.env['SOUNDCLOUD_CLIENT_ID'];
  const clientSecret = process.env['SOUNDCLOUD_CLIENT_SECRET'];
  if (!clientId || !clientSecret) {
    res.status(500).json({
      code: 'MISSING_SECRETS',
      error:
        'Configura SOUNDCLOUD_CLIENT_ID y SOUNDCLOUD_CLIENT_SECRET en Settings > Secrets de AI Studio.',
    });
    return;
  }

  const { state, nonce, codeChallenge } = createOAuthState('soundcloud', true);
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getRedirectUri('soundcloud'),
    response_type: 'code',
    code_challenge: codeChallenge || '',
    code_challenge_method: 'S256',
    state,
  });
  res.json({ url: `${SOUNDCLOUD_AUTHORIZE_URL}?${params.toString()}` });
});

app.get(['/auth/callback/soundcloud', '/auth/callback/soundcloud/'], async (req, res) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  const check = consumeOAuthState('soundcloud', state, stateNonce);
  if (error || !code || !check.valid) {
    res
      .status(400)
      .type('html')
      .send(
        renderOAuthCallbackHtml('soundcloud', false, error || 'Estado OAuth inválido o expirado')
      );
    return;
  }

  try {
    const clientId = process.env['SOUNDCLOUD_CLIENT_ID'] || '';
    const clientSecret = process.env['SOUNDCLOUD_CLIENT_SECRET'] || '';

    const tokenResp = await fetch(SOUNDCLOUD_TOKEN_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: getRedirectUri('soundcloud'),
        code_verifier: check.codeVerifier || '',
        code,
      }),
    });

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      refresh_token?: string;
      expires_in?: number;
      error?: string;
      error_description?: string;
    };

    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
    }

    const sessionId = crypto.randomBytes(32).toString('hex');
    saveProviderSession(
      sessionId,
      'soundcloud',
      tokenData.access_token,
      tokenData.refresh_token,
      tokenData.expires_in
    );
    res.cookie(SOUNDCLOUD_SESSION_COOKIE, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml('soundcloud', true));
  } catch (err) {
    console.error('SoundCloud OAuth callback error:', err);
    res
      .status(500)
      .type('html')
      .send(
        renderOAuthCallbackHtml(
          'soundcloud',
          false,
          'No se pudo completar el inicio en SoundCloud'
        )
      );
  }
});

app.post('/api/auth/soundcloud/logout', (req, res) => {
  if (!requireTrustedOrigin(req, res)) return;
  const sid = req.cookies?.[SOUNDCLOUD_SESSION_COOKIE] as string | undefined;
  deleteProviderSession(sid);
  res.clearCookie(SOUNDCLOUD_SESSION_COOKIE, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
});

// ==================== SPOTIFY API PROXY ====================
app.get('/api/spotify/me', async (req, res) => {
  const token = await getValidSpotifyToken(req, res);
  if (!token) {
    res.status(401).json({ error: 'No conectado a Spotify' });
    return;
  }
  const result = await spotifyFetch(token, '/me');
  res.status(result.status).json(result.data);
});

app.get('/api/spotify/sdk-token', async (req, res) => {
  const token = await getValidSpotifyToken(req, res);
  if (!token) {
    res.status(401).json({ error: 'No conectado a Spotify' });
    return;
  }
  res.json({ accessToken: token });
});

app.get('/api/spotify/library', async (req, res) => {
  const token = await getValidSpotifyToken(req, res);
  if (!token) {
    res.status(401).json({ error: 'No conectado a Spotify' });
    return;
  }
  const [savedRes, playlistsRes, recentRes, topRes] = await Promise.all([
    spotifyFetch(token, '/me/tracks?limit=35'),
    spotifyFetch(token, '/me/playlists?limit=35'),
    spotifyFetch(token, '/me/player/recently-played?limit=25'),
    spotifyFetch(token, '/me/top/tracks?limit=25'),
  ]);
  res.json({
    savedTracks: savedRes.ok ? savedRes.data : { items: [] },
    playlists: playlistsRes.ok ? playlistsRes.data : { items: [] },
    recentTracks: recentRes.ok ? recentRes.data : { items: [] },
    topTracks: topRes.ok ? topRes.data : { items: [] },
  });
});

app.get('/api/spotify/playlist/:id', async (req, res) => {
  const token = await getValidSpotifyToken(req, res);
  if (!token) {
    res.status(401).json({ error: 'No conectado a Spotify' });
    return;
  }
  const { id } = req.params;
  if (!isSafeId(id)) {
    res.status(400).json({ error: 'ID de playlist inválido' });
    return;
  }
  const result = await spotifyFetch(token, `/playlists/${encodeURIComponent(id)}/tracks?limit=50`);
  res.status(result.status).json(result.data);
});

app.get('/api/spotify/search', async (req, res) => {
  const token = await getValidSpotifyToken(req, res);
  if (!token) {
    res.status(401).json({ error: 'No conectado a Spotify' });
    return;
  }
  const q = typeof req.query['q'] === 'string' ? req.query['q'].trim() : '';
  if (!q) {
    res.json({ tracks: { items: [] }, playlists: { items: [] }, albums: { items: [] } });
    return;
  }
  const qs = new URLSearchParams({ q, type: 'track,playlist,album', limit: '16' });
  const result = await spotifyFetch(token, `/search?${qs.toString()}`);
  res.status(result.status).json(result.data);
});

app.get('/api/spotify/player', async (req, res) => {
  const token = await getValidSpotifyToken(req, res);
  if (!token) {
    res.status(401).json({ error: 'No conectado a Spotify' });
    return;
  }
  const [stateRes, devicesRes] = await Promise.all([
    spotifyFetch(token, '/me/player'),
    spotifyFetch(token, '/me/player/devices'),
  ]);
  res.json({
    playback: stateRes.ok ? stateRes.data : null,
    devices: (devicesRes.ok && (devicesRes.data as { devices?: unknown[] })?.devices) || [],
  });
});

app.put('/api/spotify/player/play', async (req, res) => {
  if (!requireTrustedOrigin(req, res)) return;
  const token = await getValidSpotifyToken(req, res);
  if (!token) {
    res.status(401).json({ error: 'No conectado a Spotify' });
    return;
  }
  const body = (req.body || {}) as {
    device_id?: string;
    uris?: string[];
    context_uri?: string;
    offset?: { position?: number; uri?: string };
  };
  const qs =
    body.device_id && isSafeId(body.device_id)
      ? `?device_id=${encodeURIComponent(body.device_id)}`
      : '';
  const payload: Record<string, unknown> = {};
  if (Array.isArray(body.uris)) payload.uris = body.uris;
  if (typeof body.context_uri === 'string') payload.context_uri = body.context_uri;
  if (body.offset) payload.offset = body.offset;

  const result = await spotifyFetch(token, `/me/player/play${qs}`, {
    method: 'PUT',
    body: Object.keys(payload).length > 0 ? JSON.stringify(payload) : undefined,
  });
  res.status(result.status === 204 ? 200 : result.status).json(result.data || { ok: result.ok });
});

app.put('/api/spotify/player/pause', async (req, res) => {
  if (!requireTrustedOrigin(req, res)) return;
  const token = await getValidSpotifyToken(req, res);
  if (!token) {
    res.status(401).json({ error: 'No conectado a Spotify' });
    return;
  }
  const result = await spotifyFetch(token, '/me/player/pause', { method: 'PUT' });
  res.status(result.status === 204 ? 200 : result.status).json(result.data || { ok: result.ok });
});

app.post('/api/spotify/player/next', async (req, res) => {
  if (!requireTrustedOrigin(req, res)) return;
  const token = await getValidSpotifyToken(req, res);
  if (!token) {
    res.status(401).json({ error: 'No conectado a Spotify' });
    return;
  }
  const result = await spotifyFetch(token, '/me/player/next', { method: 'POST' });
  res.status(result.status === 204 ? 200 : result.status).json(result.data || { ok: result.ok });
});

app.post('/api/spotify/player/previous', async (req, res) => {
  if (!requireTrustedOrigin(req, res)) return;
  const token = await getValidSpotifyToken(req, res);
  if (!token) {
    res.status(401).json({ error: 'No conectado a Spotify' });
    return;
  }
  const result = await spotifyFetch(token, '/me/player/previous', { method: 'POST' });
  res.status(result.status === 204 ? 200 : result.status).json(result.data || { ok: result.ok });
});

app.put('/api/spotify/player/seek', async (req, res) => {
  if (!requireTrustedOrigin(req, res)) return;
  const token = await getValidSpotifyToken(req, res);
  if (!token) {
    res.status(401).json({ error: 'No conectado a Spotify' });
    return;
  }
  const positionMs = Math.max(0, Math.round(Number(req.body?.position_ms || 0)));
  const result = await spotifyFetch(token, `/me/player/seek?position_ms=${positionMs}`, {
    method: 'PUT',
  });
  res.status(result.status === 204 ? 200 : result.status).json(result.data || { ok: result.ok });
});

app.put('/api/spotify/player/volume', async (req, res) => {
  if (!requireTrustedOrigin(req, res)) return;
  const token = await getValidSpotifyToken(req, res);
  if (!token) {
    res.status(401).json({ error: 'No conectado a Spotify' });
    return;
  }
  const vol = Math.max(0, Math.min(100, Math.round(Number(req.body?.volume_percent ?? 80))));
  const result = await spotifyFetch(token, `/me/player/volume?volume_percent=${vol}`, {
    method: 'PUT',
  });
  res.status(result.status === 204 ? 200 : result.status).json(result.data || { ok: result.ok });
});

app.put('/api/spotify/player/shuffle', async (req, res) => {
  if (!requireTrustedOrigin(req, res)) return;
  const token = await getValidSpotifyToken(req, res);
  if (!token) {
    res.status(401).json({ error: 'No conectado a Spotify' });
    return;
  }
  const state = Boolean(req.body?.state);
  const result = await spotifyFetch(token, `/me/player/shuffle?state=${state}`, {
    method: 'PUT',
  });
  res.status(result.status === 204 ? 200 : result.status).json(result.data || { ok: result.ok });
});

app.put('/api/spotify/player/repeat', async (req, res) => {
  if (!requireTrustedOrigin(req, res)) return;
  const token = await getValidSpotifyToken(req, res);
  if (!token) {
    res.status(401).json({ error: 'No conectado a Spotify' });
    return;
  }
  const state =
    req.body?.state === 'track' || req.body?.state === 'context' ? req.body.state : 'off';
  const result = await spotifyFetch(token, `/me/player/repeat?state=${state}`, {
    method: 'PUT',
  });
  res.status(result.status === 204 ? 200 : result.status).json(result.data || { ok: result.ok });
});

app.put('/api/spotify/player/transfer', async (req, res) => {
  if (!requireTrustedOrigin(req, res)) return;
  const token = await getValidSpotifyToken(req, res);
  if (!token) {
    res.status(401).json({ error: 'No conectado a Spotify' });
    return;
  }
  const deviceId = req.body?.device_id;
  if (!isSafeId(deviceId)) {
    res.status(400).json({ error: 'Dispositivo inválido' });
    return;
  }
  const result = await spotifyFetch(token, '/me/player', {
    method: 'PUT',
    body: JSON.stringify({ device_ids: [deviceId], play: Boolean(req.body?.play) }),
  });
  res.status(result.status === 204 ? 200 : result.status).json(result.data || { ok: result.ok });
});

app.put('/api/spotify/tracks/like', async (req, res) => {
  if (!requireTrustedOrigin(req, res)) return;
  const token = await getValidSpotifyToken(req, res);
  if (!token) {
    res.status(401).json({ error: 'No conectado a Spotify' });
    return;
  }
  const id = req.body?.id;
  if (!isSafeId(id)) {
    res.status(400).json({ error: 'ID de pista inválido' });
    return;
  }
  const result = await spotifyFetch(token, `/me/tracks?ids=${encodeURIComponent(id)}`, {
    method: 'PUT',
  });
  res.status(result.status === 204 ? 200 : result.status).json(result.data || { ok: result.ok });
});

app.delete('/api/spotify/tracks/like', async (req, res) => {
  if (!requireTrustedOrigin(req, res)) return;
  const token = await getValidSpotifyToken(req, res);
  if (!token) {
    res.status(401).json({ error: 'No conectado a Spotify' });
    return;
  }
  const id = req.body?.id;
  if (!isSafeId(id)) {
    res.status(400).json({ error: 'ID de pista inválido' });
    return;
  }
  const result = await spotifyFetch(token, `/me/tracks?ids=${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  res.status(result.status === 204 ? 200 : result.status).json(result.data || { ok: result.ok });
});

// ==================== SOUNDCLOUD API PROXY ====================
app.get('/api/soundcloud/me', async (req, res) => {
  const token = await getValidSoundCloudToken(req, res);
  if (!token) {
    res.status(401).json({ error: 'No conectado a SoundCloud' });
    return;
  }
  const result = await soundCloudFetch(token, '/me');
  res.status(result.status).json(result.data);
});

app.get('/api/soundcloud/library', async (req, res) => {
  const token = await getValidSoundCloudToken(req, res);
  if (!token) {
    res.status(401).json({ error: 'No conectado a SoundCloud' });
    return;
  }
  const [likesRes, playlistsRes, tracksRes] = await Promise.all([
    soundCloudFetch(token, '/me/likes/tracks?limit=35&linked_partitioning=true'),
    soundCloudFetch(token, '/me/playlists?limit=25'),
    soundCloudFetch(token, '/me/tracks?limit=25'),
  ]);
  res.json({
    likes: likesRes.ok ? likesRes.data : { collection: [] },
    playlists: playlistsRes.ok ? playlistsRes.data : [],
    myTracks: tracksRes.ok ? tracksRes.data : [],
  });
});

app.get('/api/soundcloud/playlist/:id', async (req, res) => {
  const token = await getValidSoundCloudToken(req, res);
  if (!token) {
    res.status(401).json({ error: 'No conectado a SoundCloud' });
    return;
  }
  const { id } = req.params;
  if (!isSafeId(id)) {
    res.status(400).json({ error: 'ID de playlist inválido' });
    return;
  }
  const result = await soundCloudFetch(token, `/playlists/${encodeURIComponent(id)}`);
  res.status(result.status).json(result.data);
});

app.get('/api/soundcloud/search', async (req, res) => {
  const token = await getValidSoundCloudToken(req, res);
  if (!token) {
    res.status(401).json({ error: 'No conectado a SoundCloud' });
    return;
  }
  const q = typeof req.query['q'] === 'string' ? req.query['q'].trim() : '';
  if (!q) {
    res.json({ tracks: [], playlists: [] });
    return;
  }
  const trackQs = new URLSearchParams({ q, limit: '25', access: 'playable,preview' });
  const plQs = new URLSearchParams({ q, limit: '12' });
  const [tracksRes, playlistsRes] = await Promise.all([
    soundCloudFetch(token, `/tracks?${trackQs.toString()}`),
    soundCloudFetch(token, `/playlists?${plQs.toString()}`),
  ]);
  res.json({
    tracks: tracksRes.ok ? tracksRes.data : [],
    playlists: playlistsRes.ok ? playlistsRes.data : [],
  });
});

app.get('/api/soundcloud/audio/:id', async (req, res) => {
  const token = await getValidSoundCloudToken(req, res);
  if (!token) {
    res.status(401).json({ error: 'No conectado a SoundCloud' });
    return;
  }
  const { id } = req.params;
  if (!isSafeId(id)) {
    res.status(400).json({ error: 'ID de pista inválido' });
    return;
  }

  try {
    const streamsRes = await soundCloudFetch(token, `/tracks/${encodeURIComponent(id)}/streams`);
    const streams = (streamsRes.data || {}) as {
      http_mp3_128_url?: string;
      preview_mp3_128_url?: string;
    };
    const targetUrl = streams.http_mp3_128_url || streams.preview_mp3_128_url;
    if (!targetUrl || !isAllowedSoundCloudStreamUrl(targetUrl)) {
      res.status(404).json({ error: 'Stream directo no disponible; usa el reproductor integrado.' });
      return;
    }

    const upstreamHeaders: Record<string, string> = {
      Authorization: `OAuth ${token}`,
    };
    if (typeof req.headers.range === 'string') {
      upstreamHeaders['Range'] = req.headers.range;
    }

    const audioResp = await fetch(targetUrl, { headers: upstreamHeaders });
    if (!audioResp.ok || !audioResp.body) {
      res.status(audioResp.status || 502).json({ error: 'No se pudo obtener el audio.' });
      return;
    }

    res.status(audioResp.status);
    const passHeaders = ['content-type', 'content-length', 'content-range', 'accept-ranges'];
    for (const h of passHeaders) {
      const val = audioResp.headers.get(h);
      if (val) res.setHeader(h, val);
    }

    const nodeStream = Readable.fromWeb(audioResp.body as unknown as NodeReadableStream);
    nodeStream.on('error', () => {
      if (!res.headersSent) res.status(500).end();
      else res.end();
    });
    nodeStream.pipe(res);
  } catch {
    res.status(500).json({ error: 'Error al transmitir pista de SoundCloud' });
  }
});

app.post('/api/soundcloud/tracks/:id/like', async (req, res) => {
  if (!requireTrustedOrigin(req, res)) return;
  const token = await getValidSoundCloudToken(req, res);
  if (!token) {
    res.status(401).json({ error: 'No conectado a SoundCloud' });
    return;
  }
  const { id } = req.params;
  if (!isSafeId(id)) {
    res.status(400).json({ error: 'ID de pista inválido' });
    return;
  }
  const result = await soundCloudFetch(token, `/likes/tracks/${encodeURIComponent(id)}`, {
    method: 'POST',
  });
  res.status(result.ok ? 200 : result.status).json(result.data || { ok: result.ok });
});

app.delete('/api/soundcloud/tracks/:id/like', async (req, res) => {
  if (!requireTrustedOrigin(req, res)) return;
  const token = await getValidSoundCloudToken(req, res);
  if (!token) {
    res.status(401).json({ error: 'No conectado a SoundCloud' });
    return;
  }
  const { id } = req.params;
  if (!isSafeId(id)) {
    res.status(400).json({ error: 'ID de pista inválido' });
    return;
  }
  const result = await soundCloudFetch(token, `/likes/tracks/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  res.status(result.ok ? 200 : result.status).json(result.data || { ok: result.ok });
});

// ==================== LIVE COSTA RICA RADIO PROXY ====================
const RADIO_STATION_STREAMS: Record<string, string> = {
  'cr-colosal-883': 'https://5eac7b031d945.streamlock.net/canal3/canal3/playlist.m3u8',
  'cr-hit-1047': 'https://live.turadio.stream:7004/stream?type=http&nocache=596',
  'cr-103-1031': 'https://playerservices.streamtheworld.com/api/livestream-redirect/CRC_103_1AAC.aac',
  'cr-azul-999': 'https://playerservices.streamtheworld.com/api/livestream-redirect/CRC_999AAC.aac',
  'cr-amor-939': 'https://player.hostingtico.com/proxy/8094',
  'cr-947': 'https://playerservices.streamtheworld.com/api/livestream-redirect/CRC_947AAC.aac',
  'cr-columbia-927': 'https://s5.radio.co/sca838cc60/listen',
  'cr-maria-1007': 'http://dreamsiteradiocp2.com:8044/stream',
  'cr-musical-975': 'https://live.turadio.stream:7005/stream?type=http&nocache=596',
  'cr-planet-1075': 'https://stream20.usastreams.com/8094/stream',
  'backup-fiesta-latina-891': 'https://radios.solumedia.com/6596/stream',
  'backup-los40-chile': 'https://stream.zeno.fm/wghs2vb6dkhvv',
};

function rewriteHlsPlaylist(body: string, baseUrl: string, stationId: string): string {
  return body
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) return line;
      try {
        const resolved = new URL(trimmed, baseUrl).toString();
        return `/api/radio/hls/${encodeURIComponent(stationId)}?part=${encodeURIComponent(resolved)}`;
      } catch {
        return line;
      }
    })
    .join('\n');
}

async function pipeRadioResponse(
  targetUrl: string,
  stationId: string,
  req: Request,
  res: Response
): Promise<void> {
  const abortController = new AbortController();
  const connectTimer = setTimeout(() => abortController.abort(), 12000);
  req.on('close', () => {
    clearTimeout(connectTimer);
    abortController.abort();
  });

  try {
    const upstream = await fetch(targetUrl, {
      method: 'GET',
      redirect: 'follow',
      signal: abortController.signal,
      headers: {
        Accept: '*/*',
      },
    });
    clearTimeout(connectTimer);

    if (!upstream.ok || !upstream.body) {
      res.status(upstream.status || 502).json({ error: 'Emisora temporalmente no disponible.' });
      return;
    }

    const contentType = upstream.headers.get('content-type') || 'audio/mpeg';
    const isHlsPlaylist =
      contentType.toLowerCase().includes('mpegurl') ||
      targetUrl.toLowerCase().includes('.m3u8');

    if (isHlsPlaylist) {
      const text = await upstream.text();
      const rewritten = rewriteHlsPlaylist(text, upstream.url || targetUrl, stationId);
      res.setHeader('Content-Type', 'application/vnd.apple.mpegurl; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).send(rewritten);
      return;
    }

    res.status(200);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'no-store');
    const icyName = upstream.headers.get('icy-name');
    if (icyName) res.setHeader('icy-name', icyName);

    const nodeStream = Readable.fromWeb(upstream.body as unknown as NodeReadableStream);
    nodeStream.on('error', () => {
      if (!res.headersSent) res.status(502).end();
      else res.end();
    });
    nodeStream.pipe(res);
  } catch {
    clearTimeout(connectTimer);
    if (!res.headersSent && !abortController.signal.aborted) {
      res.status(502).json({ error: 'No se pudo conectar con la emisora.' });
    }
  }
}

app.get('/api/radio/stream/:id', async (req, res) => {
  const { id } = req.params;
  if (!isSafeId(id) || !Object.prototype.hasOwnProperty.call(RADIO_STATION_STREAMS, id)) {
    res.status(404).json({ error: 'Emisora no encontrada.' });
    return;
  }
  const targetUrl = RADIO_STATION_STREAMS[id];
  await pipeRadioResponse(targetUrl, id, req, res);
});

app.get('/api/radio/hls/:id', async (req, res) => {
  const { id } = req.params;
  const part = typeof req.query['part'] === 'string' ? req.query['part'] : '';
  if (!isSafeId(id) || !Object.prototype.hasOwnProperty.call(RADIO_STATION_STREAMS, id) || !part) {
    res.status(400).json({ error: 'Parámetros de transmisión inválidos.' });
    return;
  }

  try {
    const baseAllowed = new URL(RADIO_STATION_STREAMS[id]);
    const resolvedTarget = new URL(part, baseAllowed);
    if (
      resolvedTarget.origin !== baseAllowed.origin ||
      (resolvedTarget.protocol !== 'https:' && resolvedTarget.protocol !== 'http:')
    ) {
      res.status(403).json({ error: 'Origen de segmento no permitido.' });
      return;
    }
    await pipeRadioResponse(resolvedTarget.toString(), id, req, res);
  } catch {
    res.status(400).json({ error: 'URL de segmento inválida.' });
  }
});

// ==================== UNIVERSAL AUDIO TRANSCODER ====================
app.get('/api/audio/capabilities', (_req, res) => {
  res.json({
    universalTranscode: true,
    maxUploadMb: 150,
    engine: 'ffmpeg',
    outputFormat: 'audio/mpeg',
  });
});

app.post('/api/audio/transcode', async (req, res) => {
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim() || req.get('host') || '';
  const secFetchSite = req.headers['sec-fetch-site'];
  let allowed = false;
  if (typeof origin === 'string' && origin) {
    try {
      const originHost = new URL(origin).host;
      if (originHost && host && originHost === host) {
        allowed = true;
      }
    } catch {
      allowed = false;
    }
  } else if (secFetchSite === 'same-origin') {
    allowed = true;
  }
  if (!allowed && !requireTrustedOrigin(req, res)) return;
  try {
    await handleAudioTranscodeRequest(req, res);
  } catch (err) {
    if (!res.headersSent) {
      const isUriErr = err instanceof URIError;
      res.status(isUriErr ? 400 : 500).json({
        error: isUriErr
          ? 'Nombre de archivo con codificación inválida.'
          : 'Error interno al procesar el archivo de audio.',
      });
    }
  }
});

// Safe guard against malformed percent-encoded URLs across Express routes
app.use((err: unknown, _req: Request, res: Response, next: express.NextFunction) => {
  if (err instanceof URIError) {
    if (!res.headersSent) {
      res.status(400).json({ error: 'Solicitud con URL o codificación inválida.' });
    }
    return;
  }
  next(err);
});

// ==================== APK ZIP & INSTALLABLE APK DOWNLOAD ====================
app.get(['/download/PrismaTune-v4.0.0.apk', '/download/PrismaTune.apk'], (_req, res) => {
  const apkPath = path.resolve('downloads/PrismaTune-v4.0.0.apk');
  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Cache-Control', 'no-store');
  res.download(apkPath, 'PrismaTune-v4.0.0.apk', (err) => {
    if (err && !res.headersSent) {
      res.status(404).json({ error: 'El archivo PrismaTune-v4.0.0.apk aún no está disponible.' });
    }
  });
});

app.get('/download/PrismaTune-APK.zip', (_req, res) => {
  const zipPath = path.resolve('downloads/PrismaTune-APK.zip');
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Cache-Control', 'no-store');
  res.download(zipPath, 'PrismaTune-APK.zip', (err) => {
    if (err && !res.headersSent) {
      res.status(404).json({ error: 'El archivo PrismaTune-APK.zip aún no está disponible.' });
    }
  });
});

// ==================== WI-FI LOCAL TRANSFER ====================
registerWifiTransferRoutes(app);

// ==================== AI MUSIC ASSISTANT & PODCASTS ====================
registerAiAndPodcastRoutes(app);

// ==================== VITE / STATIC SERVER ====================
async function startServer() {
  const port = Number(process.env['PORT'] || 3000);
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`PrismaTune server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
