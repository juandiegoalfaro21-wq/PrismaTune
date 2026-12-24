/**
 * Caché persistente en memoria para los archivos de audio reales (Blob + ObjectURL).
 * Mantiene vivas las URLs `blob:` de todas las canciones cargadas durante la sesión
 * para poder cambiar entre pistas instantáneamente sin revocar URLs activas ni perder acceso.
 * Solo revoca una URL cuando el usuario elimina explícitamente una canción, carpeta o limpia la biblioteca.
 */

export interface CachedAudioEntry {
  blob: Blob;
  url: string;
  mimeType: string;
}

import { inferAudioMimeTypeFromName } from './audioFormats';

export { inferAudioMimeTypeFromName };

/**
 * Convierte un File o Blob en un Blob independiente en memoria copiando sus bytes reales,
 * de modo que no dependa de descriptores temporales del selector o permisos de carpeta.
 */
export async function materializeAudioBlob(
  source: Blob,
  fileName?: string,
  fallbackMime?: string
): Promise<{ blob: Blob; mimeType: string }> {
  const mimeType = inferAudioMimeTypeFromName(fileName, source.type || fallbackMime);
  try {
    const buffer = await source.arrayBuffer();
    if (buffer.byteLength > 0) {
      return {
        blob: new Blob([buffer], { type: mimeType }),
        mimeType,
      };
    }
  } catch {
    // Fallback si el navegador ya tiene un Blob en memoria o si la lectura de ArrayBuffer falla
  }

  const normalized =
    source.type === mimeType ? source : new Blob([source], { type: mimeType });
  return { blob: normalized, mimeType };
}

class AudioMemoryCache {
  private entries = new Map<string, CachedAudioEntry>();

  has(trackId: string): boolean {
    return this.entries.has(trackId);
  }

  size(): number {
    return this.entries.size;
  }

  get(trackId: string): CachedAudioEntry | null {
    return this.entries.get(trackId) || null;
  }

  getUrl(trackId: string): string | null {
    return this.entries.get(trackId)?.url || null;
  }

  getBlob(trackId: string): Blob | null {
    return this.entries.get(trackId)?.blob || null;
  }

  /**
   * Registra o actualiza el Blob real de una pista y genera un ObjectURL persistente.
   * No revoca URLs anteriores de otras pistas; solo reemplaza si la misma pista se vuelve a guardar con otro Blob.
   */
  set(trackId: string, blob: Blob, fileName?: string, fallbackMime?: string): CachedAudioEntry {
    const existing = this.entries.get(trackId);
    if (existing && existing.blob === blob) {
      return existing;
    }

    const playableFallback =
      fallbackMime &&
      /^audio\/(mpeg|wav|mp4|webm|ogg|flac|aac)$/i.test(fallbackMime)
        ? fallbackMime.toLowerCase()
        : '';
    const playableBlobType =
      blob.type &&
      /^audio\/(mpeg|wav|mp4|webm|ogg|flac|aac)$/i.test(blob.type)
        ? blob.type.toLowerCase()
        : '';
    const mimeType =
      playableFallback ||
      playableBlobType ||
      inferAudioMimeTypeFromName(fileName, blob.type || fallbackMime);
    const normalizedBlob =
      blob.type === mimeType ? blob : new Blob([blob], { type: mimeType });
    const url = URL.createObjectURL(normalizedBlob);

    if (existing && existing.url !== url) {
      try {
        URL.revokeObjectURL(existing.url);
      } catch {
        // Ignorar
      }
    }

    const entry: CachedAudioEntry = {
      blob: normalizedBlob,
      url,
      mimeType,
    };
    this.entries.set(trackId, entry);
    return entry;
  }

  /**
   * Revoca únicamente las URLs de pistas que fueron eliminadas o cambiadas explícitamente.
   */
  revokeTracks(trackIds: string[]) {
    for (const id of trackIds) {
      const entry = this.entries.get(id);
      if (entry) {
        try {
          URL.revokeObjectURL(entry.url);
        } catch {
          // Ignorar
        }
        this.entries.delete(id);
      }
    }
  }

  clearAll() {
    for (const entry of this.entries.values()) {
      try {
        URL.revokeObjectURL(entry.url);
      } catch {
        // Ignorar
      }
    }
    this.entries.clear();
  }
}

export const audioCache = new AudioMemoryCache();
