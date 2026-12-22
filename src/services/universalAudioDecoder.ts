import {
  inferAudioMimeTypeFromName,
  isMidiFile,
  needsUniversalTranscode,
} from './audioFormats';
import { renderMidiBlobToWav } from './midiRenderer';

export interface TranscodedAudioResult {
  blob: Blob;
  mimeType: string;
  transcoded: boolean;
  engine: 'native' | 'ffmpeg' | 'midi';
  meta?: {
    title?: string;
    artist?: string;
    album?: string;
    albumArtist?: string;
    genre?: string;
    composer?: string;
    duration?: number;
    codec?: string;
    coverUrl?: string;
  };
}

function decodeMetaHeader(headerVal: string | null): TranscodedAudioResult['meta'] | undefined {
  if (!headerVal) return undefined;
  try {
    const binary = atob(headerVal);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const text = new TextDecoder('utf-8').decode(bytes);
    const parsed = JSON.parse(text) as {
      title?: string;
      artist?: string;
      album?: string;
      albumArtist?: string;
      genre?: string;
      composer?: string;
      duration?: number;
      codec?: string;
      coverDataUrl?: string;
    };
    return {
      title: parsed.title,
      artist: parsed.artist,
      album: parsed.album,
      albumArtist: parsed.albumArtist,
      genre: parsed.genre,
      composer: parsed.composer,
      duration: parsed.duration,
      codec: parsed.codec,
      coverUrl: parsed.coverDataUrl,
    };
  } catch {
    return undefined;
  }
}

/**
 * Envía un archivo de audio al backend FFmpeg para decodificar cualquier formato
 * no soportado nativamente por el navegador (WMA, APE, WV, AC3, DTS, ALAC, AIFF,
 * AMR, DSF, DFF, MKA, MPC, TTA, TAK, RA, MOD, XM, IT, S3M, NSF, SPC, etc.).
 */
function safeEncodeFilename(rawName: string): string {
  const sanitized = (rawName || 'audio').slice(0, 240);
  try {
    return encodeURIComponent(sanitized);
  } catch {
    const cleaned = sanitized.replace(
      /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g,
      ''
    );
    try {
      return encodeURIComponent(cleaned || 'audio');
    } catch {
      return 'audio';
    }
  }
}

export async function transcodeAudioWithServer(
  source: Blob,
  fileName: string
): Promise<TranscodedAudioResult | null> {
  if (!source || source.size === 0) return null;
  if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
    return null;
  }
  const maxAttempts = 4;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const resp = await fetch('/api/audio/transcode', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/octet-stream',
          'X-Audio-Filename': safeEncodeFilename(fileName || 'audio'),
        },
        body: source,
      });

      if ((resp.status === 429 || resp.status === 502 || resp.status === 503) && attempt < maxAttempts - 1) {
        await new Promise((r) => setTimeout(r, 900 + attempt * 600));
        continue;
      }

      if (!resp.ok) {
        return null;
      }

      const meta = decodeMetaHeader(resp.headers.get('X-PrismaTune-Meta'));
      const ab = await resp.arrayBuffer();
      if (ab.byteLength === 0) return null;

      const blob = new Blob([ab], { type: 'audio/mpeg' });
      return {
        blob,
        mimeType: 'audio/mpeg',
        transcoded: true,
        engine: 'ffmpeg',
        meta,
      };
    } catch {
      if (attempt < maxAttempts - 1) {
        await new Promise((r) => setTimeout(r, 600));
        continue;
      }
      return null;
    }
  }
  return null;
}

/**
 * Convierte un archivo únicamente cuando:
 * - Es MIDI (.mid, .midi, .kar, .rmi) -> sintetizador Web Audio en cliente -> WAV
 * - No es soportado nativamente por el navegador (`needsUniversalTranscode`) -> FFmpeg servidor -> MP3 HD
 * - O si se solicita explícitamente `forceTranscode = true` (rescate tras error de decodificación nativo).
 */
export async function ensurePlayableAudioBlob(
  source: Blob,
  fileName: string,
  rawMimeType?: string,
  forceTranscode = false
): Promise<TranscodedAudioResult> {
  const nativeMime = inferAudioMimeTypeFromName(fileName, rawMimeType || source.type);

  // 1. Archivos MIDI -> renderizador local integrado
  if (isMidiFile(fileName, nativeMime)) {
    const rendered = await renderMidiBlobToWav(source);
    if (rendered && rendered.blob.size > 0) {
      return {
        blob: rendered.blob,
        mimeType: 'audio/wav',
        transcoded: true,
        engine: 'midi',
        meta: {
          duration: rendered.durationSec,
          codec: 'MIDI',
        },
      };
    }
  }

  // 2. Formatos no nativos o rescate forzado tras fallo de <audio>
  if (forceTranscode || needsUniversalTranscode(fileName, nativeMime)) {
    const serverConverted = await transcodeAudioWithServer(source, fileName);
    if (serverConverted) {
      return serverConverted;
    }
  }

  // 3. Reproducción nativa directa (sin pérdida y 100% offline)
  const normalizedBlob =
    source.type === nativeMime ? source : new Blob([source], { type: nativeMime });
  return {
    blob: normalizedBlob,
    mimeType: nativeMime,
    transcoded: false,
    engine: 'native',
  };
}
