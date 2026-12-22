import { MusicFolder, Track } from '../types/prismatune';
import {
  audioCache,
  inferAudioMimeTypeFromName,
  materializeAudioBlob,
} from './audioCache';
import { extractRealAudioMetadata } from './audioMetadata';
import { mediaDB, SavedFolderHandleRecord } from './storage';
import {
  ALL_AUDIO_EXTENSIONS,
  AUDIO_FILE_ACCEPT,
  isMidiFile,
  isRealAudioFile,
  needsUniversalTranscode,
  SUPPORTED_AUDIO_EXTENSIONS_RE,
} from './audioFormats';
import { ensurePlayableAudioBlob } from './universalAudioDecoder';
import {
  isSameTrackContent,
  normalizeText,
  stripFileExtension,
} from './trackDedupe';

export {
  ALL_AUDIO_EXTENSIONS,
  AUDIO_FILE_ACCEPT,
  isRealAudioFile,
  SUPPORTED_AUDIO_EXTENSIONS_RE,
};

export type FolderPermissionState = 'granted' | 'prompt' | 'denied';

export interface StoragePermissionStatus {
  directoryPickerSupported: boolean;
  openFilePickerSupported: boolean;
  webkitDirectorySupported: boolean;
  persistentStorage: boolean | null;
  persistentApiState: 'granted' | 'prompt' | 'denied' | 'unsupported';
  nativeBridgeAvailable: boolean;
  nativeAudioPermissionGranted: boolean;
  inCrossOriginIframe: boolean;
}

export interface CollectedAudioItem {
  file: File;
  dirPath: string;
  subfolderName: string;
  relativePath: string;
}

interface NativeAudioRow {
  id: string;
  title?: string;
  artist?: string;
  album?: string;
  durationSec?: number;
  sizeBytes?: number;
  mimeType?: string;
  folderName?: string;
  folderPath?: string;
  fileName?: string;
  nativeUrl?: string;
}

interface NativeStorageBridge {
  hasAudioPermission?: () => boolean;
  requestAudioPermission?: () => void;
  scanDeviceAudioJson?: () => string;
}

type DirectoryHandleWithPermissions = FileSystemDirectoryHandle & {
  queryPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<FolderPermissionState>;
  requestPermission?: (desc?: { mode?: 'read' | 'readwrite' }) => Promise<FolderPermissionState>;
  values?: () => AsyncIterable<FileSystemHandle>;
};

function getNativeBridge(): NativeStorageBridge | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as { PrismaTuneStorage?: NativeStorageBridge };
  return win.PrismaTuneStorage || null;
}

export function inferAudioMimeType(file: File): string {
  return inferAudioMimeTypeFromName(file.name, file.type);
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export async function checkStoragePermissionsStatus(): Promise<StoragePermissionStatus> {
  const win = window as unknown as {
    showDirectoryPicker?: unknown;
    showOpenFilePicker?: unknown;
  };
  const testInput = document.createElement('input');
  const webkitDirectorySupported = 'webkitdirectory' in testInput;

  let inCrossOriginIframe = false;
  try {
    inCrossOriginIframe = window.self !== window.top;
  } catch {
    inCrossOriginIframe = true;
  }

  let persistentStorage: boolean | null = null;
  if (navigator.storage?.persisted) {
    try {
      persistentStorage = await navigator.storage.persisted();
    } catch {
      persistentStorage = null;
    }
  }

  let persistentApiState: 'granted' | 'prompt' | 'denied' | 'unsupported' = 'unsupported';
  if (navigator.permissions?.query) {
    try {
      const res = await navigator.permissions.query({
        name: 'persistent-storage' as PermissionName,
      });
      persistentApiState = res.state;
    } catch {
      persistentApiState = 'unsupported';
    }
  }

  const nativeBridge = getNativeBridge();
  const nativeBridgeAvailable = Boolean(nativeBridge);
  let nativeAudioPermissionGranted = false;
  if (nativeBridge?.hasAudioPermission) {
    try {
      nativeAudioPermissionGranted = Boolean(nativeBridge.hasAudioPermission());
    } catch {
      nativeAudioPermissionGranted = false;
    }
  }

  return {
    directoryPickerSupported: typeof win.showDirectoryPicker === 'function',
    openFilePickerSupported: typeof win.showOpenFilePicker === 'function',
    webkitDirectorySupported,
    persistentStorage,
    persistentApiState,
    nativeBridgeAvailable,
    nativeAudioPermissionGranted,
    inCrossOriginIframe,
  };
}

export async function requestStorageAccessAndPersistence(): Promise<{
  persisted: boolean;
  nativeRequested: boolean;
}> {
  let persisted = false;
  if (navigator.storage?.persist) {
    try {
      persisted = await navigator.storage.persist();
    } catch {
      persisted = false;
    }
  }

  const nativeBridge = getNativeBridge();
  let nativeRequested = false;
  if (nativeBridge?.requestAudioPermission) {
    try {
      nativeBridge.requestAudioPermission();
      nativeRequested = true;
    } catch {
      nativeRequested = false;
    }
  }

  return { persisted, nativeRequested };
}

export async function collectAudioFilesFromDirectoryHandle(
  rootHandle: FileSystemDirectoryHandle,
  onProgress?: (message: string) => void
): Promise<{
  items: CollectedAudioItem[];
  folderCoversByDir: Map<string, string>;
}> {
  const items: CollectedAudioItem[] = [];
  const folderCoversByDir = new Map<string, string>();
  const MAX_DEPTH = 10;

  const walk = async (
    dirHandle: DirectoryHandleWithPermissions,
    relDir: string,
    depth: number
  ): Promise<void> => {
    if (depth > MAX_DEPTH) return;

    const iterator =
      typeof dirHandle.values === 'function'
        ? dirHandle.values()
        : typeof dirHandle.entries === 'function'
          ? (async function* () {
              for await (const [, handle] of dirHandle.entries!()) {
                yield handle;
              }
            })()
          : null;

    if (!iterator) return;

    const subdirs: Array<{ handle: DirectoryHandleWithPermissions; rel: string }> = [];
    let dirCoverFile: File | null = null;

    for await (const entry of iterator) {
      if (!entry || !entry.name || entry.name.startsWith('.')) continue;

      if (entry.kind === 'directory') {
        const nextRel = relDir ? `${relDir}/${entry.name}` : entry.name;
        subdirs.push({
          handle: entry as DirectoryHandleWithPermissions,
          rel: nextRel,
        });
      } else if (entry.kind === 'file') {
        try {
          const file = await (entry as FileSystemFileHandle).getFile();
          if (isRealAudioFile(file)) {
            const relativePath = relDir ? `${relDir}/${file.name}` : file.name;
            const subfolderName = relDir.split('/').filter(Boolean).pop() || rootHandle.name;
            items.push({
              file,
              dirPath: relDir,
              subfolderName,
              relativePath,
            });
            if (items.length === 1 || items.length % 10 === 0) {
              onProgress?.(`Escaneando "${rootHandle.name}"... ${items.length} audio(s) encontrados`);
            }
          } else if (
            !dirCoverFile &&
            file.type.startsWith('image/') &&
            file.size <= 2 * 1024 * 1024 &&
            /^(cover|folder|album|front|artwork)\.(jpg|jpeg|png|webp)$/i.test(file.name)
          ) {
            dirCoverFile = file;
          }
        } catch {
          // Ignorar archivo individual bloqueado por el sistema y continuar escaneando
        }
      }
    }

    if (dirCoverFile) {
      try {
        const dataUrl = await fileToDataUrl(dirCoverFile);
        folderCoversByDir.set(relDir, dataUrl);
      } catch {
        // Ignorar portada inválida
      }
    }

    for (const sub of subdirs) {
      onProgress?.(`Explorando subcarpeta: ${sub.rel}...`);
      await walk(sub.handle, sub.rel, depth + 1);
    }
  };

  await walk(rootHandle as DirectoryHandleWithPermissions, rootHandle.name, 0);
  return { items, folderCoversByDir };
}

export async function collectAudioFilesFromFileList(
  files: File[],
  fallbackRootName: string
): Promise<{
  rootName: string;
  pathLabel: string;
  items: CollectedAudioItem[];
  folderCoversByDir: Map<string, string>;
}> {
  const folderCoversByDir = new Map<string, string>();
  const items: CollectedAudioItem[] = [];

  const firstWithRel = files.find((f) =>
    Boolean((f as File & { webkitRelativePath?: string }).webkitRelativePath)
  );
  const firstRel = firstWithRel
    ? (firstWithRel as File & { webkitRelativePath?: string }).webkitRelativePath || ''
    : '';
  const rootName = firstRel.split('/').filter(Boolean)[0] || fallbackRootName;
  const pathLabel = `/${rootName}`;

  for (const file of files) {
    const rel =
      (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const parts = rel.split('/').filter(Boolean);
    const dirPath = parts.length > 1 ? parts.slice(0, -1).join('/') : rootName;

    if (isRealAudioFile(file)) {
      const subfolderName = parts.length > 1 ? parts[parts.length - 2] : rootName;
      items.push({
        file,
        dirPath,
        subfolderName,
        relativePath: rel,
      });
    } else if (
      !folderCoversByDir.has(dirPath) &&
      file.type.startsWith('image/') &&
      file.size <= 2 * 1024 * 1024 &&
      /^(cover|folder|album|front|artwork)\.(jpg|jpeg|png|webp)$/i.test(file.name)
    ) {
      try {
        folderCoversByDir.set(dirPath, await fileToDataUrl(file));
      } catch {
        // Ignorar portada inválida
      }
    }
  }

  return { rootName, pathLabel, items, folderCoversByDir };
}

interface WebkitEntryLike {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  file?: (cb: (file: File) => void, errCb?: (err: unknown) => void) => void;
  createReader?: () => {
    readEntries: (cb: (entries: WebkitEntryLike[]) => void, errCb?: (err: unknown) => void) => void;
  };
}

export async function collectAudioFilesFromDataTransfer(
  dataTransfer: DataTransfer
): Promise<{
  rootName: string;
  pathLabel: string;
  items: CollectedAudioItem[];
  folderCoversByDir: Map<string, string>;
}> {
  const collectedFiles: Array<{ file: File; relPath: string }> = [];
  const itemList = Array.from(dataTransfer.items || []);

  const readAllDirEntries = (reader: NonNullable<WebkitEntryLike['createReader']> extends () => infer R ? R : never): Promise<WebkitEntryLike[]> =>
    new Promise((resolve) => {
      const all: WebkitEntryLike[] = [];
      const nextBatch = () => {
        reader.readEntries(
          (batch) => {
            if (!batch || batch.length === 0) {
              resolve(all);
            } else {
              all.push(...batch);
              nextBatch();
            }
          },
          () => resolve(all)
        );
      };
      nextBatch();
    });

  const walkEntry = async (entry: WebkitEntryLike, prefix: string, depth: number): Promise<void> => {
    if (!entry || entry.name.startsWith('.') || depth > 10) return;
    if (entry.isFile && entry.file) {
      const f = await new Promise<File | null>((res) => {
        entry.file!(
          (file) => res(file),
          () => res(null)
        );
      });
      if (f) {
        const relPath = prefix ? `${prefix}/${f.name}` : f.name;
        collectedFiles.push({ file: f, relPath });
      }
    } else if (entry.isDirectory && entry.createReader) {
      const children = await readAllDirEntries(entry.createReader());
      const nextPrefix = prefix ? `${prefix}/${entry.name}` : entry.name;
      for (const child of children) {
        await walkEntry(child, nextPrefix, depth + 1);
      }
    }
  };

  let detectedRootName = '';
  const entries = itemList
    .map((item) => {
      const withEntry = item as unknown as { webkitGetAsEntry?: () => WebkitEntryLike | null };
      return withEntry.webkitGetAsEntry ? withEntry.webkitGetAsEntry() : null;
    })
    .filter((e): e is WebkitEntryLike => Boolean(e));

  if (entries.length > 0) {
    if (entries.length === 1 && entries[0].isDirectory) {
      detectedRootName = entries[0].name;
    }
    for (const entry of entries) {
      await walkEntry(entry, '', 0);
    }
  } else {
    Array.from(dataTransfer.files || []).forEach((file) => {
      collectedFiles.push({ file, relPath: file.name });
    });
  }

  const rootName = detectedRootName || 'Carpeta Arrastrada';
  const folderCoversByDir = new Map<string, string>();
  const items: CollectedAudioItem[] = [];

  for (const entry of collectedFiles) {
    const parts = entry.relPath.split('/').filter(Boolean);
    const dirPath = parts.length > 1 ? parts.slice(0, -1).join('/') : rootName;
    if (isRealAudioFile(entry.file)) {
      const subfolderName = parts.length > 1 ? parts[parts.length - 2] : rootName;
      items.push({
        file: entry.file,
        dirPath,
        subfolderName,
        relativePath: entry.relPath,
      });
    } else if (
      !folderCoversByDir.has(dirPath) &&
      entry.file.type.startsWith('image/') &&
      entry.file.size <= 2 * 1024 * 1024 &&
      /^(cover|folder|album|front|artwork)\.(jpg|jpeg|png|webp)$/i.test(entry.file.name)
    ) {
      try {
        folderCoversByDir.set(dirPath, await fileToDataUrl(entry.file));
      } catch {
        // Ignorar portada inválida
      }
    }
  }

  return {
    rootName,
    pathLabel: `/${rootName}`,
    items,
    folderCoversByDir,
  };
}

function isSameTrackAsAudioItem(
  existing: Track,
  item: CollectedAudioItem,
  targetFolderId: string
): boolean {
  if (
    existing.folderId === targetFolderId &&
    existing.relativePath &&
    normalizeText(existing.relativePath) === normalizeText(item.relativePath)
  ) {
    return true;
  }

  const itemName = normalizeText(item.file.name);
  const existingName = normalizeText(existing.fileName);
  const itemSize = item.file.size;
  const existingSize = existing.fileSize ?? 0;

  if (existingName && itemName && existingName === itemName) {
    if (existingSize === 0 || itemSize === 0 || existingSize === itemSize) {
      return true;
    }
  }

  if (existingSize > 0 && itemSize > 0 && existingSize === itemSize) {
    const baseExisting = stripFileExtension(existing.fileName);
    const baseItem = stripFileExtension(item.file.name);
    if (baseExisting && baseItem && baseExisting === baseItem) {
      return true;
    }
    if (normalizeText(existing.title) && normalizeText(existing.title) === baseItem) {
      return true;
    }
  }

  return false;
}

export async function importCollectedAudioItems(params: {
  items: CollectedAudioItem[];
  folderCoversByDir: Map<string, string>;
  folderId: string;
  folderName: string;
  existingTracks: Track[];
  onProgress?: (msg: string) => void;
  onBatchReady?: (batch: Track[]) => void;
}): Promise<{ imported: Track[]; skippedExisting: number; matchedExisting: Track[] }> {
  const {
    items,
    folderCoversByDir,
    folderId,
    folderName,
    existingTracks,
    onProgress,
    onBatchReady,
  } = params;

  // Deduplicate incoming items against each other AND against all existing tracks globally
  const seenBatchKeys = new Set<string>();
  const uniqueBatchItems: CollectedAudioItem[] = [];
  for (const item of items) {
    const nameKey = `${normalizeText(item.file.name)}::${item.file.size}`;
    const pathKey = normalizeText(item.relativePath);
    if (seenBatchKeys.has(nameKey) || (pathKey && seenBatchKeys.has(pathKey))) {
      continue;
    }
    seenBatchKeys.add(nameKey);
    if (pathKey) seenBatchKeys.add(pathKey);
    uniqueBatchItems.push(item);
  }

  const newItems: CollectedAudioItem[] = [];
  const matchedExisting: Track[] = [];
  for (const item of uniqueBatchItems) {
    const existingMatch = existingTracks.find((ex) => isSameTrackAsAudioItem(ex, item, folderId));
    if (existingMatch) {
      matchedExisting.push(existingMatch);
      // If the existing track lost its audio blob (e.g. from older session/dedupe), heal it from this file!
      if (!audioCache.has(existingMatch.id)) {
        try {
          const existingBlob = await mediaDB.getAudioBlob(existingMatch.id);
          if (!existingBlob || existingBlob.size === 0) {
            const { blob: rawHealedBlob, mimeType: rawHealedMime } = await materializeAudioBlob(
              item.file,
              item.file.name,
              existingMatch.mimeType
            );
            if (rawHealedBlob.size > 0) {
              const shouldConvert =
                isMidiFile(item.file.name, rawHealedMime) ||
                needsUniversalTranscode(item.file.name, rawHealedMime);
              const playable = shouldConvert
                ? await ensurePlayableAudioBlob(rawHealedBlob, item.file.name, rawHealedMime)
                : { blob: rawHealedBlob, mimeType: rawHealedMime };
              audioCache.set(existingMatch.id, playable.blob, item.file.name, playable.mimeType);
              await mediaDB.saveAudioBlob(existingMatch.id, playable.blob).catch(() => {});
            }
          }
        } catch {
          // Ignore heal errors
        }
      }
    } else {
      newItems.push(item);
    }
  }
  const skippedExisting = items.length - newItems.length;

  const imported: Track[] = [];
  let pendingBatch: Track[] = [];

  for (let i = 0; i < newItems.length; i++) {
    const item = newItems[i];
    onProgress?.(`Leyendo archivo ${i + 1}/${newItems.length}: ${item.file.name}`);

    const coverFallback =
      folderCoversByDir.get(item.dirPath) || folderCoversByDir.get(folderName);
    const id = `local-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`;

    // 1. Materializar los bytes reales del File en un Blob independiente en memoria
    // para que nunca pierda acceso si el navegador cierra el descriptor del selector o la carpeta.
    const { blob: rawBlob, mimeType: rawMimeType } = await materializeAudioBlob(
      item.file,
      item.file.name
    );

    if (rawBlob.size === 0) {
      continue;
    }

    // 1b. Si el formato no es nativo del navegador (WMA, APE, WV, AC3, DTS, ALAC, AIFF,
    //     DSF, MKA, MOD/XM/IT/S3M, etc.) o es MIDI, convertir automáticamente a audio compatible.
    const requiresConversion =
      isMidiFile(item.file.name, rawMimeType) ||
      needsUniversalTranscode(item.file.name, rawMimeType);

    if (requiresConversion) {
      onProgress?.(`Optimizando formato ${item.file.name} para reproducción universal...`);
    }

    const playable = requiresConversion
      ? await ensurePlayableAudioBlob(rawBlob, item.file.name, rawMimeType)
      : {
          blob: rawBlob,
          mimeType: rawMimeType,
          transcoded: false,
          engine: 'native' as const,
          meta: undefined,
        };

    // 2. Extraer metadatos y duración reales desde el Blob ya compatible, priorizando
    //    etiquetas y portada decodificadas por FFprobe/MIDI cuando existan.
    const meta = await extractRealAudioMetadata(
      playable.blob,
      item.subfolderName || folderName,
      playable.meta?.coverUrl || coverFallback,
      item.file.name
    );

    const track: Track = {
      id,
      title: playable.meta?.title?.trim() || meta.title,
      artist: playable.meta?.artist?.trim() || meta.artist,
      album: playable.meta?.album?.trim() || meta.album,
      albumArtist: playable.meta?.albumArtist?.trim() || meta.albumArtist,
      genre: playable.meta?.genre?.trim() || meta.genre,
      composer: playable.meta?.composer?.trim() || meta.composer,
      duration:
        playable.meta?.duration && playable.meta.duration > 0
          ? Math.round(playable.meta.duration)
          : meta.duration,
      coverUrl: playable.meta?.coverUrl || meta.coverUrl,
      hasEmbeddedCover: Boolean(playable.meta?.coverUrl || meta.hasEmbeddedCover),
      folderId,
      folderName,
      source: 'local-file',
      // Conservar el tamaño original del archivo para que la deduplicación reconozca reimportaciones
      fileSize: item.file.size || rawBlob.size,
      mimeType: playable.mimeType,
      fileName: item.file.name,
      relativePath: item.relativePath,
      addedAt: Date.now(),
      playCount: 0,
    };

    // Verificar después de leer metadatos que no coincida con ninguna pista ya existente o recién importada
    const isDupAfterMeta =
      existingTracks.some((ex) => isSameTrackContent(ex, track)) ||
      imported.some((imp) => isSameTrackContent(imp, track));
    if (isDupAfterMeta) {
      continue;
    }

    // 3. Registrar en la caché en memoria persistente y crear su URL de reproducción estable
    audioCache.set(id, playable.blob, item.file.name, playable.mimeType);

    // 4. Guardar también en IndexedDB (si IndexedDB excede cuota en bibliotecas gigantes,
    // la canción sigue disponible en memoria durante la sesión gracias a audioCache).
    try {
      await mediaDB.saveAudioBlob(id, playable.blob);
    } catch {
      // No descartar la canción: ya está materializada y lista en audioCache
    }

    imported.push(track);
    pendingBatch.push(track);

    if (pendingBatch.length >= 4) {
      onBatchReady?.(pendingBatch);
      pendingBatch = [];
    }
  }

  if (pendingBatch.length > 0) {
    onBatchReady?.(pendingBatch);
  }

  return { imported, skippedExisting, matchedExisting };
}

async function findFileInDirectoryByPathOrName(
  rootHandle: DirectoryHandleWithPermissions,
  rootName: string,
  relativePath?: string,
  fileName?: string,
  fileSize?: number
): Promise<File | null> {
  if (relativePath) {
    const rawParts = relativePath.split('/').filter(Boolean);
    const parts =
      rawParts.length > 1 && rawParts[0] === rootName ? rawParts.slice(1) : rawParts;
    if (parts.length > 0) {
      try {
        let currentDir: FileSystemDirectoryHandle = rootHandle;
        for (let i = 0; i < parts.length - 1; i++) {
          currentDir = await currentDir.getDirectoryHandle(parts[i]);
        }
        const fh = await currentDir.getFileHandle(parts[parts.length - 1]);
        const f = await fh.getFile();
        if (f && f.size > 0) return f;
      } catch {
        // Fallback a búsqueda recursiva por nombre
      }
    }
  }

  if (!fileName) return null;
  let fallbackMatch: File | null = null;

  const searchDir = async (dir: DirectoryHandleWithPermissions, depth: number): Promise<File | null> => {
    if (depth > 10) return null;
    const iterator =
      typeof dir.values === 'function'
        ? dir.values()
        : typeof dir.entries === 'function'
          ? (async function* () {
              for await (const [, handle] of dir.entries!()) {
                yield handle;
              }
            })()
          : null;
    if (!iterator) return null;

    const subdirs: DirectoryHandleWithPermissions[] = [];
    for await (const entry of iterator) {
      if (!entry || entry.name.startsWith('.')) continue;
      if (entry.kind === 'file' && entry.name === fileName) {
        try {
          const f = await (entry as FileSystemFileHandle).getFile();
          if (f.size > 0) {
            if (!fileSize || f.size === fileSize) return f;
            if (!fallbackMatch) fallbackMatch = f;
          }
        } catch {
          // Ignorar archivo individual
        }
      } else if (entry.kind === 'directory') {
        subdirs.push(entry as DirectoryHandleWithPermissions);
      }
    }

    for (const sub of subdirs) {
      const found = await searchDir(sub, depth + 1);
      if (found) return found;
    }
    return null;
  };

  return (await searchDir(rootHandle, 0)) || fallbackMatch;
}

export async function recoverTrackBlobFromFolderHandle(
  track: Track,
  requestInteractivePermission: boolean
): Promise<{ blob: Blob; url: string; mimeType: string; permissionState: FolderPermissionState } | null> {
  const handles: SavedFolderHandleRecord[] = await mediaDB.getFolderHandles().catch(() => []);
  if (handles.length === 0) return null;

  const candidates = handles.filter(
    (r) => r.id === track.folderId || r.name === track.folderName
  );
  const ordered = candidates.length > 0 ? candidates : handles;

  for (const record of ordered) {
    const dir = record.handle as DirectoryHandleWithPermissions;
    if (!dir) continue;

    let perm: FolderPermissionState = 'granted';
    try {
      if (typeof dir.queryPermission === 'function') {
        perm = await dir.queryPermission({ mode: 'read' });
      }
      if (perm === 'prompt' && requestInteractivePermission && typeof dir.requestPermission === 'function') {
        perm = await dir.requestPermission({ mode: 'read' });
      }
    } catch {
      perm = 'prompt';
    }

    if (perm !== 'granted') {
      continue;
    }

    try {
      const file = await findFileInDirectoryByPathOrName(
        dir,
        record.name,
        track.relativePath,
        track.fileName,
        track.fileSize
      );
      if (!file) continue;

      const { blob: rawRecoveredBlob, mimeType: rawRecoveredMime } = await materializeAudioBlob(
        file,
        track.fileName || file.name,
        track.mimeType
      );
      if (rawRecoveredBlob.size === 0) continue;

      const shouldConvert =
        isMidiFile(track.fileName || file.name, rawRecoveredMime) ||
        needsUniversalTranscode(track.fileName || file.name, rawRecoveredMime);
      const playable = shouldConvert
        ? await ensurePlayableAudioBlob(rawRecoveredBlob, track.fileName || file.name, rawRecoveredMime)
        : { blob: rawRecoveredBlob, mimeType: rawRecoveredMime };

      const entry = audioCache.set(track.id, playable.blob, track.fileName || file.name, playable.mimeType);
      void mediaDB.saveAudioBlob(track.id, playable.blob).catch(() => {});
      return {
        blob: entry.blob,
        url: entry.url,
        mimeType: entry.mimeType,
        permissionState: 'granted',
      };
    } catch {
      // Continuar con el siguiente handle si existiera
    }
  }

  return null;
}

let activeRescanPromise: Promise<{
  newlyImported: Track[];
  newFolders: MusicFolder[];
  permissionStates: Record<string, FolderPermissionState>;
  scannedFolderCount: number;
}> | null = null;

export async function verifyAndRescanSavedFolders(params: {
  existingTracks: Track[];
  existingFolders: MusicFolder[];
  interactive: boolean;
  onProgress?: (msg: string) => void;
}): Promise<{
  newlyImported: Track[];
  newFolders: MusicFolder[];
  permissionStates: Record<string, FolderPermissionState>;
  scannedFolderCount: number;
}> {
  if (activeRescanPromise) {
    return activeRescanPromise;
  }

  const run = async () => {
    const { existingTracks, existingFolders, interactive, onProgress } = params;
    const handles = await mediaDB.getFolderHandles().catch(() => []);
    const permissionStates: Record<string, FolderPermissionState> = {};
    const newlyImported: Track[] = [];
    const newFolders: MusicFolder[] = [];
    let scannedFolderCount = 0;

    let workingExisting = [...existingTracks];

    for (const record of handles) {
      const dir = record.handle as DirectoryHandleWithPermissions;
      if (!dir) continue;

      let perm: FolderPermissionState = 'granted';
      try {
        if (typeof dir.queryPermission === 'function') {
          perm = await dir.queryPermission({ mode: 'read' });
        }
        if (perm === 'prompt' && interactive && typeof dir.requestPermission === 'function') {
          perm = await dir.requestPermission({ mode: 'read' });
        }
      } catch {
        perm = 'prompt';
      }

      permissionStates[record.id] = perm;
      if (perm !== 'granted') continue;

      scannedFolderCount++;
      try {
        const { items, folderCoversByDir } = await collectAudioFilesFromDirectoryHandle(
          dir,
          onProgress
        );
        if (items.length === 0) continue;

        if (!existingFolders.some((f) => f.id === record.id)) {
          newFolders.push({
            id: record.id,
            name: record.name,
            pathLabel: record.pathLabel,
            trackCount: items.length,
            hasDirectoryHandle: true,
            addedAt: Date.now(),
          });
        }

        const { imported } = await importCollectedAudioItems({
          items,
          folderCoversByDir,
          folderId: record.id,
          folderName: record.name,
          existingTracks: workingExisting,
          onProgress,
        });

        if (imported.length > 0) {
          newlyImported.push(...imported);
          workingExisting = [...imported, ...workingExisting];
        }
      } catch {
        // Si la carpeta ya no existe o fue movida, no bloquear las demás
      }
    }

    // En APK Capacitor Android también consultar MediaStore real si el puente nativo existe
    const nativeRes = scanAndroidNativeMediaStore(workingExisting, existingFolders);
    if (nativeRes.tracks.length > 0) {
      newlyImported.push(...nativeRes.tracks);
    }
    if (nativeRes.folders.length > 0) {
      newFolders.push(...nativeRes.folders);
    }

    return {
      newlyImported,
      newFolders,
      permissionStates,
      scannedFolderCount,
    };
  };

  activeRescanPromise = run().finally(() => {
    activeRescanPromise = null;
  });
  return activeRescanPromise;
}

export function scanAndroidNativeMediaStore(
  existingTracks: Track[],
  existingFolders: MusicFolder[]
): { tracks: Track[]; folders: MusicFolder[] } {
  const bridge = getNativeBridge();
  if (!bridge?.scanDeviceAudioJson) return { tracks: [], folders: [] };

  try {
    if (bridge.hasAudioPermission && !bridge.hasAudioPermission()) {
      return { tracks: [], folders: [] };
    }
    const rawJson = bridge.scanDeviceAudioJson();
    if (!rawJson) return { tracks: [], folders: [] };
    const rows = JSON.parse(rawJson) as NativeAudioRow[];
    if (!Array.isArray(rows) || rows.length === 0) return { tracks: [], folders: [] };

    const tracks: Track[] = [];
    const folderMap = new Map<string, MusicFolder>();
    existingFolders.forEach((f) => folderMap.set(f.id, f));

    for (const row of rows) {
      if (!row.nativeUrl) continue;
      const folderName = row.folderName?.trim() || 'Música del Dispositivo';
      const folderId = `android-${folderName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

      const candidateTrack: Track = {
        id: `android-${row.id}`,
        title: row.title?.trim() || row.fileName?.replace(/\.[^/.]+$/, '') || 'Audio local',
        artist: row.artist?.trim() || 'Artista desconocido',
        album: row.album?.trim() || folderName,
        duration: Number.isFinite(row.durationSec) ? Math.round(row.durationSec!) : 0,
        folderId,
        folderName,
        source: 'local-file',
        fileSize: row.sizeBytes,
        mimeType: row.mimeType || 'audio/mpeg',
        fileName: row.fileName,
        relativePath: row.folderPath ? `${row.folderPath}/${row.fileName || ''}` : row.fileName,
        nativeUrl: row.nativeUrl,
        addedAt: Date.now(),
      };

      const alreadyExists =
        existingTracks.some((t) => isSameTrackContent(t, candidateTrack)) ||
        tracks.some((t) => isSameTrackContent(t, candidateTrack));
      if (alreadyExists) continue;

      if (!folderMap.has(folderId)) {
        const folder: MusicFolder = {
          id: folderId,
          name: folderName,
          pathLabel: row.folderPath || `/${folderName}`,
          trackCount: 0,
          addedAt: Date.now(),
        };
        folderMap.set(folderId, folder);
      }

      const folderObj = folderMap.get(folderId)!;
      folderObj.trackCount += 1;

      tracks.push(candidateTrack);
    }

    const newFolders = Array.from(folderMap.values()).filter(
      (f) => !existingFolders.some((ef) => ef.id === f.id)
    );

    return { tracks, folders: newFolders };
  } catch {
    return { tracks: [], folders: [] };
  }
}
