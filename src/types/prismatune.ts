export type AppModuleId =
  | 'home'
  | 'library'
  | 'connect'
  | 'launcher'
  | 'music'
  | 'eq3d'
  | 'spotify'
  | 'soundcloud'
  | 'radio'
  | 'recorder'
  | 'bluetooth'
  | 'camera'
  | 'gallery'
  | 'calculator'
  | 'calendar'
  | 'clock'
  | 'notes'
  | 'compass'
  | 'settings';

export type EQPreset =
  | 'normal'
  | 'bass'
  | 'rock'
  | 'pop'
  | 'jazz'
  | 'vocal'
  | 'studio'
  | 'custom';

export interface EQConfig {
  preset: EQPreset;
  bands: [number, number, number, number, number]; // -12..+12 dB (60Hz, 230Hz, 910Hz, 3.6kHz, 14kHz)
  preampDb: number; // -6..+9 dB
  spatial3D: boolean;
  spatialDepth: number; // 0..1
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  albumArtist?: string;
  genre?: string;
  composer?: string;
  duration: number; // seconds
  coverUrl?: string;
  hasEmbeddedCover?: boolean;
  folderId: string;
  folderName: string;
  source: 'local-file';
  fileSize?: number;
  mimeType?: string;
  fileName?: string;
  relativePath?: string;
  nativeUrl?: string;
  addedAt: number;
  favorite?: boolean;
  bookmarked?: boolean;
  bookmarkTimeSec?: number;
  playCount?: number;
  lastPlayedAt?: number;
  aliasIds?: string[];
}

export interface CustomAppShortcut {
  id: string;
  name: string;
  url: string;
  subtitle: string;
  addedAt: number;
}

export interface MusicFolder {
  id: string;
  name: string;
  pathLabel: string;
  trackCount: number;
  hasDirectoryHandle?: boolean;
  addedAt: number;
}

export interface Playlist {
  id: string;
  name: string;
  trackIds: string[];
  createdAt: number;
}

export interface BluetoothDevice {
  id: string;
  name: string;
  type: 'headphones' | 'earbuds' | 'speaker' | 'car' | 'other';
  battery: number | null;
  connected: boolean;
  paired: boolean;
  codec?: string;
  ancMode?: 'anc' | 'transparency' | 'off';
  rssi?: number | null;
  sourceKind: 'web-bluetooth' | 'audio-output';
  bleDeviceId?: string;
  sinkId?: string;
  manufacturer?: string;
  isRealBLE?: boolean;
}

export interface GalleryItem {
  id: string;
  kind: 'photo' | 'video';
  title: string;
  createdAt: number;
  dataUrl: string;
  durationSec?: number;
  favorite: boolean;
  sizeBytes?: number;
}

export type EventCategory = 'personal' | 'musica' | 'trabajo' | 'recordatorio';

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  category: EventCategory;
  note: string;
}

export type ProgressMotionStyle = 'snake' | 'shake' | 'ripple' | 'normal';
export type ProgressTipStyle = 'bead' | 'house' | 'tree' | 'snowman' | 'ornament';

export interface PrismaTuneSettings {
  liquidGlass: boolean;
  christmasMode: boolean;
  launcherLock: boolean;
  kioskFullscreen: boolean;
  wakeLock: boolean;
  wheelSounds: boolean;
  volume: number; // 0..1.25 internal app gain (independent of system volume)
  muted: boolean;
  interceptVolumeKeys: boolean;
  eq: EQConfig;
  repeatMode: 'off' | 'all' | 'one';
  shuffle: boolean;
  autoConnectBluetooth: boolean;
  progressBarAnimated: boolean;
  progressBarStyle: ProgressMotionStyle;
  progressBarTip: ProgressTipStyle;
}

export interface CalcHistoryItem {
  id: string;
  expression: string;
  result: string;
  timestamp: number;
}

export interface NoteItem {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  color: 'rose' | 'sky' | 'emerald' | 'amber';
  updatedAt: number;
}
