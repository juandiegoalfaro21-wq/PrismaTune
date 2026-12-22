import {
  BluetoothDevice,
  CalcHistoryItem,
  CalendarEvent,
  CustomAppShortcut,
  EQConfig,
  EQPreset,
  GalleryItem,
  MusicFolder,
  NoteItem,
  Playlist,
  PrismaTuneSettings,
  Track,
} from '../types/prismatune';
import { deduplicateTracks } from './trackDedupe';

export const EQ_PRESET_BANDS: Record<
  Exclude<EQPreset, 'custom'>,
  { label: string; bands: [number, number, number, number, number]; preampDb: number }
> = {
  normal: { label: 'Normal', bands: [0, 0, 0, 0, 0], preampDb: 0 },
  bass: { label: 'Graves', bands: [5.5, 3.5, -1, 0.5, 1.5], preampDb: -2 },
  rock: { label: 'Rock', bands: [4, 1.5, -1.5, 3, 4.5], preampDb: -1.5 },
  pop: { label: 'Pop', bands: [-1, 2, 3.5, 2, -1], preampDb: -1 },
  jazz: { label: 'Jazz', bands: [3, 1.5, -1.5, 2.5, 3], preampDb: -1 },
  vocal: { label: 'Vocal', bands: [-2.5, 0, 4.5, 3.5, 1.5], preampDb: -1.5 },
  studio: { label: 'Estudio', bands: [2, 1, 0, 1.5, 2.5], preampDb: -1 },
};

export const DEFAULT_EQ: EQConfig = {
  preset: 'normal',
  bands: [0, 0, 0, 0, 0],
  preampDb: 0,
  spatial3D: false,
  spatialDepth: 0.45,
};

export const DEFAULT_SETTINGS: PrismaTuneSettings = {
  liquidGlass: true,
  christmasMode: false,
  launcherLock: true,
  kioskFullscreen: false,
  wakeLock: true,
  wheelSounds: true,
  volume: 0.85,
  muted: false,
  interceptVolumeKeys: true,
  eq: DEFAULT_EQ,
  repeatMode: 'all',
  shuffle: false,
  autoConnectBluetooth: true,
  progressBarAnimated: true,
  progressBarStyle: 'snake',
  progressBarTip: 'bead',
};

function todayISO(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const DEFAULT_EVENTS: CalendarEvent[] = [
  {
    id: 'evt-1',
    title: 'Sesión de mezcla y prueba acústica',
    date: todayISO(0),
    time: '18:30',
    category: 'musica',
    note: 'Probar ecualizador Estudio 3D.',
  },
];

const KEYS = {
  settings: 'prismatune_settings_v2',
  tracks: 'prismatune_tracks_v2',
  folders: 'prismatune_folders_v2',
  playlists: 'prismatune_playlists_v2',
  bluetooth: 'prismatune_bluetooth_v2',
  events: 'prismatune_events_v2',
  calcHistory: 'prismatune_calc_history_v2',
  notes: 'prismatune_notes_v2',
  spotifyUrl: 'prismatune_spotify_url_v2',
  soundcloudUrl: 'prismatune_soundcloud_url_v2',
  activeTrackId: 'prismatune_active_track_v2',
  customApps: 'prismatune_custom_apps_v2',
};

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJSON<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota overflow silently
  }
}

export const storage = {
  getSettings: (): PrismaTuneSettings => {
    const raw = readJSON<Partial<PrismaTuneSettings>>(KEYS.settings, {});
    const rawEq = raw.eq;
    const isLegacyHotDefaultEq =
      rawEq &&
      rawEq.preset === 'studio' &&
      rawEq.preampDb === 1.5 &&
      rawEq.spatial3D === true &&
      rawEq.spatialDepth === 0.6 &&
      Array.isArray(rawEq.bands) &&
      rawEq.bands[0] === 3 &&
      rawEq.bands[1] === 1.5 &&
      rawEq.bands[2] === 0.5 &&
      rawEq.bands[3] === 2.5 &&
      rawEq.bands[4] === 4.5;

    return {
      ...DEFAULT_SETTINGS,
      ...raw,
      eq: isLegacyHotDefaultEq
        ? { ...DEFAULT_EQ }
        : {
            ...DEFAULT_EQ,
            ...(rawEq || {}),
          },
    };
  },
  saveSettings: (s: PrismaTuneSettings) => writeJSON(KEYS.settings, s),

  // Solo pistas reales cargadas por el usuario (0 canciones falsas, sin duplicados)
  getTracks: (): Track[] =>
    deduplicateTracks(
      readJSON<Track[]>(KEYS.tracks, []).filter((t) => t.source === 'local-file'),
      localStorage.getItem(KEYS.activeTrackId)
    ),
  saveTracks: (tracks: Track[]) => {
    // Guardar respaldo liviano en localStorage (sin data-URLs pesados que superan el límite de 5MB)
    const slim = tracks.map((t) =>
      t.coverUrl && t.coverUrl.startsWith('data:') && t.coverUrl.length > 2048
        ? { ...t, coverUrl: undefined }
        : t
    );
    writeJSON(KEYS.tracks, slim);
    void mediaDB.saveAllTracks(tracks).catch(() => {});
  },

  getFolders: (): MusicFolder[] => readJSON<MusicFolder[]>(KEYS.folders, []),
  saveFolders: (folders: MusicFolder[]) => writeJSON(KEYS.folders, folders),

  getPlaylists: (): Playlist[] => readJSON<Playlist[]>(KEYS.playlists, []),
  savePlaylists: (playlists: Playlist[]) => writeJSON(KEYS.playlists, playlists),

  // Solo dispositivos Bluetooth o de salida de audio reales (0 dispositivos falsos)
  getBluetoothDevices: (): BluetoothDevice[] => {
    const saved = readJSON<BluetoothDevice[]>(KEYS.bluetooth, []);
    return saved.filter(
      (d) =>
        d &&
        (d.sourceKind === 'web-bluetooth' ||
          d.sourceKind === 'audio-output' ||
          d.isRealBLE === true)
    );
  },
  saveBluetoothDevices: (devices: BluetoothDevice[]) => writeJSON(KEYS.bluetooth, devices),

  getEvents: (): CalendarEvent[] => {
    const saved = readJSON<CalendarEvent[]>(KEYS.events, []);
    return saved.length > 0 ? saved : DEFAULT_EVENTS;
  },
  saveEvents: (events: CalendarEvent[]) => writeJSON(KEYS.events, events),

  getCalcHistory: (): CalcHistoryItem[] => readJSON<CalcHistoryItem[]>(KEYS.calcHistory, []),
  saveCalcHistory: (items: CalcHistoryItem[]) => writeJSON(KEYS.calcHistory, items),

  getNotes: (): NoteItem[] => readJSON<NoteItem[]>(KEYS.notes, []),
  saveNotes: (items: NoteItem[]) => writeJSON(KEYS.notes, items),

  getSpotifyUrl: (): string =>
    localStorage.getItem(KEYS.spotifyUrl) ||
    'https://open.spotify.com/embed/playlist/37i9dQZF1DXcBWIGoYBM5M?utm_source=generator&theme=0',
  saveSpotifyUrl: (url: string) => localStorage.setItem(KEYS.spotifyUrl, url),

  getSoundCloudUrl: (): string =>
    localStorage.getItem(KEYS.soundcloudUrl) ||
    'https://w.soundcloud.com/player/?url=https%3A//api.soundcloud.com/playlists/1723007452&color=%23e11d48&auto_play=false&hide_related=false&show_comments=true&show_user=true&show_reposts=false&show_teaser=true&visual=true',
  saveSoundCloudUrl: (url: string) => localStorage.setItem(KEYS.soundcloudUrl, url),

  getActiveTrackId: (): string | null => localStorage.getItem(KEYS.activeTrackId),
  saveActiveTrackId: (id: string | null) => {
    if (id) localStorage.setItem(KEYS.activeTrackId, id);
    else localStorage.removeItem(KEYS.activeTrackId);
  },

  getCustomApps: (): CustomAppShortcut[] => readJSON<CustomAppShortcut[]>(KEYS.customApps, []),
  saveCustomApps: (apps: CustomAppShortcut[]) => writeJSON(KEYS.customApps, apps),
};

const DB_NAME = 'prismatune-media-db';
const DB_VERSION = 2;
const AUDIO_STORE = 'audio_files';
const GALLERY_STORE = 'gallery_items';
const TRACKS_STORE = 'tracks_meta';
const FOLDER_HANDLES_STORE = 'folder_handles';

export interface SavedFolderHandleRecord {
  id: string;
  name: string;
  pathLabel: string;
  handle: FileSystemDirectoryHandle;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(AUDIO_STORE)) {
        db.createObjectStore(AUDIO_STORE);
      }
      if (!db.objectStoreNames.contains(GALLERY_STORE)) {
        db.createObjectStore(GALLERY_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(TRACKS_STORE)) {
        db.createObjectStore(TRACKS_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(FOLDER_HANDLES_STORE)) {
        db.createObjectStore(FOLDER_HANDLES_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onclose = () => {
        dbPromise = null;
      };
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

export const mediaDB = {
  async saveAudioBlob(trackId: string, blob: Blob): Promise<void> {
    if (!blob || blob.size === 0) {
      throw new Error('Archivo de audio vacío');
    }
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE, 'readwrite');
      tx.objectStore(AUDIO_STORE).put(blob, trackId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  async getAudioBlob(trackId: string): Promise<Blob | null> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE, 'readonly');
      const req = tx.objectStore(AUDIO_STORE).get(trackId);
      req.onsuccess = () => {
        const res = req.result;
        if (res instanceof Blob && res.size > 0) {
          resolve(res);
          return;
        }
        if (res instanceof ArrayBuffer && res.byteLength > 0) {
          resolve(new Blob([res], { type: 'audio/mpeg' }));
          return;
        }
        resolve(null);
      };
      req.onerror = () => reject(req.error);
    });
  },

  async findAudioBlobBySize(fileSize?: number): Promise<Blob | null> {
    if (!fileSize || fileSize <= 0) return null;
    const db = await openDB();
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(AUDIO_STORE, 'readonly');
        const store = tx.objectStore(AUDIO_STORE);
        const cursorReq = store.openCursor();
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (!cursor) {
            resolve(null);
            return;
          }
          const val = cursor.value;
          if (val instanceof Blob && val.size === fileSize) {
            resolve(val);
            return;
          }
          if (val instanceof ArrayBuffer && val.byteLength === fileSize) {
            resolve(new Blob([val], { type: 'audio/mpeg' }));
            return;
          }
          cursor.continue();
        };
        cursorReq.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  },

  async deleteAudioBlob(trackId: string): Promise<void> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(AUDIO_STORE, 'readwrite');
      tx.objectStore(AUDIO_STORE).delete(trackId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  async saveAllTracks(tracks: Track[]): Promise<void> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(TRACKS_STORE, 'readwrite');
      const store = tx.objectStore(TRACKS_STORE);
      store.clear();
      tracks.forEach((t) => store.put(t));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  async getAllTracks(): Promise<Track[]> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(TRACKS_STORE, 'readonly');
      const req = tx.objectStore(TRACKS_STORE).getAll();
      req.onsuccess = () => {
        const raw = ((req.result as Track[]) || []).filter((t) => t.source === 'local-file');
        const items = deduplicateTracks(raw, localStorage.getItem(KEYS.activeTrackId));
        items.sort((a, b) => b.addedAt - a.addedAt);
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  },

  async saveFolderHandle(record: SavedFolderHandleRecord): Promise<void> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(FOLDER_HANDLES_STORE, 'readwrite');
      tx.objectStore(FOLDER_HANDLES_STORE).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  async getFolderHandles(): Promise<SavedFolderHandleRecord[]> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(FOLDER_HANDLES_STORE, 'readonly');
      const req = tx.objectStore(FOLDER_HANDLES_STORE).getAll();
      req.onsuccess = () => resolve((req.result as SavedFolderHandleRecord[]) || []);
      req.onerror = () => reject(req.error);
    });
  },

  async deleteFolderHandle(folderId: string): Promise<void> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(FOLDER_HANDLES_STORE, 'readwrite');
      tx.objectStore(FOLDER_HANDLES_STORE).delete(folderId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  async getGalleryItems(): Promise<GalleryItem[]> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(GALLERY_STORE, 'readonly');
      const req = tx.objectStore(GALLERY_STORE).getAll();
      req.onsuccess = () => {
        const items = (req.result as GalleryItem[]) || [];
        items.sort((a, b) => b.createdAt - a.createdAt);
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  },

  async saveGalleryItem(item: GalleryItem): Promise<void> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(GALLERY_STORE, 'readwrite');
      tx.objectStore(GALLERY_STORE).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  async deleteGalleryItem(id: string): Promise<void> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(GALLERY_STORE, 'readwrite');
      tx.objectStore(GALLERY_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },

  async clearAllMedia(): Promise<void> {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(
        [AUDIO_STORE, GALLERY_STORE, TRACKS_STORE, FOLDER_HANDLES_STORE],
        'readwrite'
      );
      tx.objectStore(AUDIO_STORE).clear();
      tx.objectStore(GALLERY_STORE).clear();
      tx.objectStore(TRACKS_STORE).clear();
      tx.objectStore(FOLDER_HANDLES_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  },
};
