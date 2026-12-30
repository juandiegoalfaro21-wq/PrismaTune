import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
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

// ==================== APK DOWNLOAD PAGE & FILES ====================
let cachedApkMeta: { sizeMb: string; sha256: string; mtimeMs: number; filename: string } | null = null;
function getApkMeta() {
  const candidates = ['PrismaTune-v3.5.0.apk', 'PrismaTune-v4.0.0.apk'];
  for (const filename of candidates) {
    const apkPath = path.resolve('downloads', filename);
    try {
      const stat = fs.statSync(apkPath);
      if (!cachedApkMeta || cachedApkMeta.mtimeMs !== stat.mtimeMs || cachedApkMeta.filename !== filename) {
        const buf = fs.readFileSync(apkPath);
        const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
        cachedApkMeta = {
          sizeMb: (stat.size / (1024 * 1024)).toFixed(2),
          sha256,
          mtimeMs: stat.mtimeMs,
          filename,
        };
      }
      return cachedApkMeta;
    } catch {
      continue;
    }
  }
  return null;
}

app.get(['/apk', '/descargar'], (_req, res) => {
  const meta = getApkMeta();
  const sizeLabel = meta ? `${meta.sizeMb} MB` : 'No disponible';
  const shaShort = meta ? `${meta.sha256.slice(0, 16)}…${meta.sha256.slice(-8)}` : '—';
  const available = Boolean(meta);
  const dlName = meta?.filename || 'PrismaTune-v3.5.0.apk';
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.send(`<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
  <title>Descargar PrismaTune v3.5.0 APK (Android)</title>
  <meta name="description" content="Descarga e instala PrismaTune v3.5.0 APK para Android: Prisma Labs (15 experiencias), Cover Flow 3D, Ecualizador de 4 vistas, visualizadores, Estudio Musical, IA, Podcasts y Radio FM." />
  <meta property="og:title" content="PrismaTune v3.5.0 — Descargar APK para Android" />
  <meta property="og:description" content="APK real firmado v2/v3 con Prisma Labs y compatibilidad universal 2020–2026." />
  <link rel="icon" type="image/svg+xml" href="/icon.svg" />
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100dvh;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background:
        radial-gradient(circle at 20% 15%, rgba(217, 70, 239, 0.34), transparent 46%),
        radial-gradient(circle at 82% 25%, rgba(56, 189, 248, 0.26), transparent 48%),
        radial-gradient(circle at 50% 90%, rgba(244, 63, 94, 0.24), transparent 52%),
        #08060a;
      color: #f8fafc;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 24px 16px;
    }
    .card {
      width: 100%;
      max-width: 580px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 28px;
      padding: 28px 24px;
      backdrop-filter: blur(28px) saturate(160%);
      -webkit-backdrop-filter: blur(28px) saturate(160%);
      box-shadow: 0 24px 80px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.18);
    }
    .brand { display: flex; align-items: center; gap: 16px; margin-bottom: 18px; }
    .icon {
      width: 68px; height: 68px; border-radius: 18px; object-fit: cover;
      border: 1px solid rgba(255,255,255,0.22);
      box-shadow: 0 10px 28px rgba(217, 70, 239, 0.35);
    }
    h1 { font-size: 1.75rem; font-weight: 700; letter-spacing: -0.02em; }
    .sub { color: #cbd5e1; font-size: 0.92rem; margin-top: 2px; }
    .meta {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin: 18px 0;
    }
    .stat {
      background: rgba(0, 0, 0, 0.28);
      border: 1px solid rgba(255, 255, 255, 0.09);
      border-radius: 14px; padding: 10px 12px; text-align: center;
    }
    .stat b { display: block; font-size: 0.98rem; color: #fff; }
    .stat span { font-size: 0.72rem; color: #94a3b8; }
    .btn {
      display: flex; align-items: center; justify-content: center; gap: 10px;
      width: 100%; padding: 15px 18px; border-radius: 16px; text-decoration: none;
      font-weight: 700; font-size: 1rem; transition: transform .15s ease, opacity .15s ease;
    }
    .btn:active { transform: scale(0.98); }
    .btn-primary {
      background: linear-gradient(135deg, #d946ef, #f43f5e 52%, #0ea5e9);
      color: #fff;
      box-shadow: 0 12px 32px rgba(217, 70, 239, 0.38);
      margin-bottom: 10px;
    }
    .btn-secondary {
      background: rgba(255,255,255,0.08);
      color: #e2e8f0;
      border: 1px solid rgba(255,255,255,0.14);
      font-size: 0.92rem;
      padding: 12px 16px;
    }
    .section {
      margin-top: 20px;
      padding-top: 16px;
      border-top: 1px solid rgba(255,255,255,0.1);
    }
    h2 { font-size: 0.92rem; font-weight: 600; color: #f8fafc; margin-bottom: 8px; }
    ol, ul { padding-left: 18px; color: #cbd5e1; font-size: 0.85rem; line-height: 1.6; }
    .hash {
      margin-top: 14px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 0.72rem; color: #94a3b8; word-break: break-all; text-align: center;
    }
    .links { display: flex; justify-content: center; gap: 16px; margin-top: 14px; font-size: 0.8rem; }
    .links a { color: #93c5fd; text-decoration: none; }
    .links a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <main class="card">
    <div class="brand">
      <img class="icon" src="/pwa-192x192.png" alt="PrismaTune" onerror="this.src='/icon.svg'" />
      <div>
        <h1>PrismaTune v3.5.0</h1>
        <p class="sub">Prisma Labs · Centro Multimedia &amp; Reproductor Liquid Glass</p>
      </div>
    </div>

    <div class="meta">
      <div class="stat"><b>${sizeLabel}</b><span>Tamaño APK</span></div>
      <div class="stat"><b>Android 7–15</b><span>API 24 a 34</span></div>
      <div class="stat"><b>v2 + v3</b><span>Firma verificada</span></div>
    </div>

    ${
      available
        ? `<a class="btn btn-primary" href="/download/${dlName}" download="${dlName}">Descargar APK instalable (v3.5.0)</a>`
        : `<div class="btn btn-secondary">APK en preparación</div>`
    }
    <a class="btn btn-secondary" href="/">Abrir PrismaTune en el navegador</a>

    <div class="section">
      <h2>Novedades v3.5.0 — Prisma Labs (15 experiencias)</h2>
      <ul>
        <li><b>Cirugía musical DSP</b>, <b>Análisis forense FFT</b>, <b>Restauración</b> y <b>Simulador acústico</b> en vivo.</li>
        <li><b>Concierto virtual 360°</b>, <b>Banda virtual</b>, <b>Instrumentos AR con cámara</b>, <b>Álbumes 3D con giroscopio</b> y <b>Generador de videoclips (.webm)</b>.</li>
        <li><b>Compositor inteligente</b> y <b>Transformador de arreglos (7 estilos)</b> con exportación <b>WAV y MIDI</b>.</li>
        <li><b>Inteligencia emocional</b>, <b>Máquina del tiempo (60s–Hoy)</b>, <b>Atlas musical mundial</b> y <b>Universo musical</b>.</li>
        <li>Mantiene intactos Cover Flow 3D, Ecualizador Pro de 4 vistas, 7 visualizadores/Modo Cine, Estudio Musical, Podcasts RSS, Radio FM CR, Spotify/SoundCloud, Bluetooth y Modo Navideño (1–25 dic).</li>
      </ul>
    </div>

    <div class="section">
      <h2>Compatibilidad Universal (2020–2026)</h2>
      <ul>
        <li><b>Samsung Galaxy (APK + Web/PWA):</b> S20 a S26 (incl. FE/+/Ultra/Edge), Note20, Z Fold2–Z Fold7, Z Flip–Z Flip7 FE, A01–A73/A56 (incl. Core), M01–M62, F02s–F62 y C55.</li>
        <li><b>HONOR (APK + Web/PWA):</b> View30/Pro, 30–400, X5–X9c/X10–X40, Play4, 9A/9C/9S, V40, Magic3–Magic8 y Magic V–V5.</li>
        <li><b>iPhone (Safari PWA — iOS no instala .apk):</b> SE (2.ª y 3.ª gen), 12 mini–17 Pro Max, 16e y iPhone Air. Abre en Safari → <i>Compartir</i> → <i>Agregar a pantalla de inicio</i>.</li>
      </ul>
    </div>

    <div class="section">
      <h2>Cómo instalar en Android (3 pasos)</h2>
      <ol>
        <li>Toca <b>Descargar APK instalable (v3.5.0)</b> y espera a que termine.</li>
        <li>Abre <b>${dlName}</b>; si Android pregunta, permite <i>instalar apps de origen desconocido</i>.</li>
        <li>Toca <b>Instalar</b> y concede los permisos de audio, cámara o micrófono cuando se soliciten.</li>
      </ol>
    </div>

    <p class="hash">Paquete: com.prismatune.launcher · SHA-256: ${shaShort}</p>
    <div class="links">
      <a href="/download/PrismaTune-APK.zip" download="PrismaTune-APK.zip">También descargar ZIP web (./)</a>
    </div>
  </main>
</body>
</html>`);
});

app.get(['/download/PrismaTune-v3.5.0.apk', '/download/PrismaTune.apk', '/download/PrismaTune-v4.0.0.apk'], (_req, res) => {
  const meta = getApkMeta();
  const targetName = meta?.filename || 'PrismaTune-v3.5.0.apk';
  const apkPath = path.resolve('downloads', targetName);
  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Cache-Control', 'no-store');
  res.download(apkPath, targetName, (err) => {
    if (err && !res.headersSent) {
      res.status(404).json({ error: `El archivo ${targetName} aún no está disponible.` });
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
