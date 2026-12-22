import crypto from 'node:crypto';

export type StreamingProvider = 'spotify' | 'soundcloud';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_SESSIONS = 5000;

interface PendingStateEntry {
  provider: StreamingProvider;
  nonceHash: string;
  codeVerifier?: string;
  expiresAt: number;
}

export interface ProviderSessionEntry {
  provider: StreamingProvider;
  accessToken: string;
  refreshToken?: string;
  tokenExpiresAt: number;
  sessionExpiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __ptOAuthPendingStates?: Map<string, PendingStateEntry>;
  __ptOAuthSessions?: Map<string, ProviderSessionEntry>;
};

const pendingStates = (globalStore.__ptOAuthPendingStates ??= new Map());
const sessions = (globalStore.__ptOAuthSessions ??= new Map());

export const STATE_COOKIE_NAME = 'pt_oauth_state_nonce';
export const SPOTIFY_SESSION_COOKIE = 'pt_spotify_session';
export const SOUNDCLOUD_SESSION_COOKIE = 'pt_soundcloud_session';

export function getAppUrl(): string {
  const raw = (process.env['APP_URL'] || '').trim();
  if (!raw || raw === 'MY_APP_URL') return 'http://localhost:3000';
  try {
    const parsed = new URL(raw);
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return 'http://localhost:3000';
  }
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  return Boolean(originHeader && originHeader === getExpectedOrigin());
}

export function getRedirectUri(provider: StreamingProvider): string {
  return `${getAppUrl()}/auth/callback/${provider}`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function base64UrlEncode(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function createOAuthState(
  provider: StreamingProvider,
  withPkce = false
): { state: string; nonce: string; codeChallenge?: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }

  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  let codeVerifier: string | undefined;
  let codeChallenge: string | undefined;

  if (withPkce) {
    codeVerifier = base64UrlEncode(crypto.randomBytes(48));
    codeChallenge = base64UrlEncode(crypto.createHash('sha256').update(codeVerifier).digest());
  }

  pendingStates.set(state, {
    provider,
    nonceHash: sha256Hex(nonce),
    codeVerifier,
    expiresAt: now + STATE_TTL_MS,
  });

  return { state, nonce, codeChallenge };
}

export function consumeOAuthState(
  expectedProvider: StreamingProvider,
  incomingState: string | undefined,
  cookieNonce: string | undefined
): { valid: boolean; codeVerifier?: string } {
  if (!incomingState || !cookieNonce) return { valid: false };
  const entry = pendingStates.get(incomingState);
  if (!entry) return { valid: false };
  pendingStates.delete(incomingState); // Single-use

  if (entry.provider !== expectedProvider || entry.expiresAt <= Date.now()) {
    return { valid: false };
  }

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  const valid =
    expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);

  return valid ? { valid: true, codeVerifier: entry.codeVerifier } : { valid: false };
}

export function saveProviderSession(
  sessionId: string,
  provider: StreamingProvider,
  accessToken: string,
  refreshToken: string | undefined,
  expiresInSec: number | undefined
): void {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.sessionExpiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }

  const tokenExpiresAt = now + Math.max(60, (expiresInSec ?? 3600) - 60) * 1000;
  sessions.set(sessionId, {
    provider,
    accessToken,
    refreshToken,
    tokenExpiresAt,
    sessionExpiresAt: now + SESSION_TTL_MS,
  });
}

export function getProviderSession(
  sessionId: string | undefined,
  expectedProvider: StreamingProvider
): ProviderSessionEntry | null {
  if (!sessionId) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  if (entry.provider !== expectedProvider || entry.sessionExpiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  return entry;
}

export function deleteProviderSession(sessionId: string | undefined): void {
  if (sessionId) sessions.delete(sessionId);
}

export function renderOAuthCallbackHtml(
  provider: StreamingProvider,
  success: boolean,
  errorMessage?: string
): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS', provider }
    : { type: 'OAUTH_AUTH_ERROR', provider, error: errorMessage || 'Authentication failed' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const label = provider === 'spotify' ? 'Spotify' : 'SoundCloud';
  const statusText = success
    ? `Conexión con ${label} completada. Esta ventana se cerrará automáticamente.`
    : `No se pudo conectar ${label}. Puedes cerrar esta ventana e intentarlo de nuevo.`;

  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <title>PrismaTune · ${label}</title>
    <style>
      body { font-family: system-ui, sans-serif; background: #0d0f14; color: #f1f5f9; display: flex; min-height: 100vh; align-items: center; justify-content: center; margin: 0; padding: 24px; text-align: center; }
      .card { max-width: 360px; padding: 24px; border-radius: 20px; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.14); }
    </style>
  </head>
  <body>
    <div class="card">
      <p>${statusText}</p>
    </div>
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
  </body>
</html>`;
}
