import { MusicFolder, Track } from '../types/prismatune';

export function normalizeText(value?: string | null): string {
  return (value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function stripFileExtension(fileName?: string | null): string {
  return normalizeText(fileName).replace(/\.[^/.]+$/, '');
}

function durationMatches(a?: number, b?: number): boolean {
  if (!a || !b || a <= 0 || b <= 0) return false;
  return Math.abs(a - b) <= 1.5;
}

/**
 * Returns true if two tracks represent the exact same underlying audio song/file.
 */
export function isSameTrackContent(a: Track, b: Track): boolean {
  if (a.id === b.id) return true;
  if (a.nativeUrl && b.nativeUrl && a.nativeUrl === b.nativeUrl) return true;

  if (
    a.folderId &&
    b.folderId &&
    a.folderId === b.folderId &&
    a.relativePath &&
    b.relativePath &&
    normalizeText(a.relativePath) === normalizeText(b.relativePath)
  ) {
    return true;
  }

  const fileA = normalizeText(a.fileName);
  const fileB = normalizeText(b.fileName);
  const sizeA = a.fileSize ?? 0;
  const sizeB = b.fileSize ?? 0;

  // Same file name and exact same byte size (even if imported from different pickers/folders)
  if (fileA && fileB && fileA === fileB) {
    if (sizeA > 0 && sizeB > 0 && sizeA === sizeB) {
      return true;
    }
    if (durationMatches(a.duration, b.duration)) {
      return true;
    }
    // If neither has fileSize or one is missing fileSize, still treat identical filename + same title as duplicate
    if ((sizeA === 0 || sizeB === 0) && normalizeText(a.title) === normalizeText(b.title)) {
      return true;
    }
  }

  // Same byte size + matching real metadata (catches renamed copies or picker wrappers)
  if (sizeA > 0 && sizeB > 0 && sizeA === sizeB) {
    const baseA = stripFileExtension(a.fileName);
    const baseB = stripFileExtension(b.fileName);
    if (baseA && baseB && baseA === baseB) {
      return true;
    }
    const titleA = normalizeText(a.title);
    const titleB = normalizeText(b.title);
    const artistA = normalizeText(a.artist);
    const artistB = normalizeText(b.artist);
    if (
      titleA &&
      titleB &&
      titleA !== 'audio local' &&
      titleA === titleB &&
      artistA === artistB
    ) {
      return true;
    }
  }

  // Same real non-generic title + artist + exact duration
  const titleA = normalizeText(a.title);
  const titleB = normalizeText(b.title);
  const artistA = normalizeText(a.artist);
  const artistB = normalizeText(b.artist);
  if (
    titleA &&
    titleB &&
    titleA !== 'audio local' &&
    artistA &&
    artistB &&
    artistA !== 'artista desconocido' &&
    titleA === titleB &&
    artistA === artistB &&
    durationMatches(a.duration, b.duration)
  ) {
    return true;
  }

  return false;
}

function mergeTwoTracks(primary: Track, duplicate: Track): Track {
  // Keep whichever has richer metadata & user flags, preserving primary's ID/blob link
  const primaryHasCover = Number(Boolean(primary.coverUrl));
  const dupHasCover = Number(Boolean(duplicate.coverUrl));
  const keepPrimary =
    primaryHasCover >= dupHasCover &&
    ((primary.playCount ?? 0) >= (duplicate.playCount ?? 0) ||
      Boolean(primary.favorite) ||
      Boolean(primary.bookmarked));

  const base = keepPrimary ? primary : duplicate;
  const other = keepPrimary ? duplicate : primary;

  const allAliasIds = Array.from(
    new Set([
      ...(primary.aliasIds || []),
      ...(duplicate.aliasIds || []),
      duplicate.id,
    ])
  ).filter((id) => id && id !== primary.id);

  return {
    ...other,
    ...base,
    id: primary.id, // preserve primary ID so audioCache / IndexedDB blob lookup stays consistent
    aliasIds: allAliasIds.length > 0 ? allAliasIds : undefined,
    coverUrl: base.coverUrl || other.coverUrl,
    hasEmbeddedCover: Boolean(base.hasEmbeddedCover || other.hasEmbeddedCover),
    duration: base.duration > 0 ? base.duration : other.duration,
    fileSize: base.fileSize || other.fileSize,
    fileName: base.fileName || other.fileName,
    relativePath: base.relativePath || other.relativePath,
    nativeUrl: base.nativeUrl || other.nativeUrl,
    favorite: Boolean(primary.favorite || duplicate.favorite),
    bookmarked: Boolean(primary.bookmarked || duplicate.bookmarked),
    bookmarkTimeSec: primary.bookmarkTimeSec ?? duplicate.bookmarkTimeSec,
    playCount: Math.max(primary.playCount ?? 0, duplicate.playCount ?? 0),
    lastPlayedAt:
      Math.max(primary.lastPlayedAt ?? 0, duplicate.lastPlayedAt ?? 0) || undefined,
    addedAt: Math.min(primary.addedAt || Date.now(), duplicate.addedAt || Date.now()),
  };
}

/**
 * Deduplicates an array of tracks by content identity, keeping one merged copy per unique song.
 */
export function deduplicateTracks(tracks: Track[], preferredTrackId?: string | null): Track[] {
  const result: Track[] = [];

  for (const incoming of tracks) {
    if (!incoming || incoming.source !== 'local-file') continue;
    const matchIndex = result.findIndex((existing) => isSameTrackContent(existing, incoming));
    if (matchIndex === -1) {
      result.push(incoming);
    } else {
      const existing = result[matchIndex];
      // Prefer keeping the currently active track ID or an item with coverUrl/earliest ID
      const preferIncomingId =
        Boolean(preferredTrackId && incoming.id === preferredTrackId && existing.id !== preferredTrackId) ||
        (!existing.coverUrl && Boolean(incoming.coverUrl) && existing.id !== preferredTrackId);
      result[matchIndex] = preferIncomingId
        ? mergeTwoTracks(incoming, existing)
        : mergeTwoTracks(existing, incoming);
    }
  }

  return result;
}

export function deduplicateFolders(folders: MusicFolder[], tracks: Track[]): MusicFolder[] {
  const map = new Map<string, MusicFolder>();
  for (const folder of folders) {
    if (!folder || !folder.id) continue;
    const existing = map.get(folder.id);
    map.set(folder.id, existing ? { ...existing, ...folder } : folder);
  }
  return Array.from(map.values()).map((folder) => {
    const count = tracks.filter((t) => t.folderId === folder.id).length;
    return {
      ...folder,
      trackCount: count,
    };
  });
}
