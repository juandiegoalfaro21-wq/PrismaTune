export type AppModuleId =
  | 'home'
  | 'clickwheel'
  | 'library'
  | 'connect'
  | 'launcher'
  | 'music'
  | 'eq3d'
  | 'spotify'
  | 'soundcloud'
  | 'radio'
  | 'podcasts'
  | 'discover'
  | 'studio'
  | 'prismalabs'
  | 'stats'
  | 'recorder'
  | 'bluetooth'
  | 'camera'
  | 'gallery'
  | 'calculator'
  | 'calendar'
  | 'clock'
  | 'notes'
  | 'compass'
  | 'video'
  | 'carmode'
  | 'cutter'
  | 'wifi'
  | 'diagnostics'
  | 'settings';

export type EQPreset =
  | 'normal'
  | 'bass'
  | 'deepbass'
  | 'extrabass'
  | 'megabass'
  | 'clearbass'
  | 'treble'
  | 'vocal'
  | 'voiceclarity'
  | 'rock'
  | 'pop'
  | 'jazz'
  | 'classical'
  | 'hiphop'
  | 'electronic'
  | 'dance'
  | 'acoustic'
  | 'rnb'
  | 'metal'
  | 'podcast'
  | 'gaming'
  | 'movie'
  | 'sony'
  | 'studio'
  | 'christmas'
  | 'custom';

export type EqViewMode = 'vertical' | 'mobile' | 'parametric' | 'hardware';
export type ReverbRoomType = 'studio' | 'hall' | 'club' | 'cathedral' | 'arena';
export type ParametricFilterType =
  | 'lowcut'
  | 'lowshelf'
  | 'bell'
  | 'highshelf'
  | 'highcut'
  | 'bandpass';

export interface ParametricBand {
  id: string;
  label: string;
  color: string;
  type: ParametricFilterType;
  frequency: number; // 20..20000 Hz
  gain: number; // -15..+15 dB
  q: number; // 0.3..10
  enabled: boolean;
}

export interface DspEffectsConfig {
  echoMix: number; // 0..1
  echoDelayMs: number; // 60..900
  echoFeedback: number; // 0..0.78
  chorusMix: number; // 0..1
  flangerMix: number; // 0..1
  phaserMix: number; // 0..1
  distortionAmount: number; // 0..1
  loudness: number; // 0..1
  harmonicMix: number; // 0..1
  noiseGateDb: number; // -90..-20 (threshold hint)
  compressorEnabled: boolean;
  compressorThreshold: number; // -60..0 dB
  compressorRatio: number; // 1..20
  compressorAttack: number; // 0.001..0.2 s
  compressorRelease: number; // 0.02..1.0 s
  compressorKnee: number; // 0..40 dB
  limiterThreshold: number; // -12..0 dB
  reverbRoom: ReverbRoomType;
  vocalReduce: boolean;
  noiseReduction: boolean;
}

export interface SavedEqPreset {
  id: string;
  name: string;
  bands5: [number, number, number, number, number];
  bands31: number[];
  preampDb: number;
  bassBoostDb: number;
  reverbMix: number;
  virtualizer: number;
  createdAt: number;
}

export interface EQConfig {
  preset: EQPreset;
  bands: [number, number, number, number, number]; // -12..+12 dB (60Hz, 230Hz, 910Hz, 3.6kHz, 14kHz)
  preampDb: number; // -12..+12 dB
  spatial3D: boolean;
  spatialDepth: number; // 0..1
  bassBoostDb?: number; // 0..12 dB real low-shelf boost
  reverbMix?: number; // 0..1 real convolver reverb mix
  virtualizer?: number; // 0..1 stereo width / depth
  // Pro Studio Extensions (all optional for full backward compatibility)
  eqEnabled?: boolean;
  toneEnabled?: boolean;
  limitEnabled?: boolean;
  bandCount?: 5 | 10 | 20 | 31;
  graphicBands31?: number[]; // 31 ISO bands (-15..+15 dB)
  parametricBands?: ParametricBand[];
  balance?: number; // -1 (L) .. +1 (R)
  mono?: boolean;
  playbackRate?: number; // 0.5..2.0
  viewMode?: EqViewMode;
  dsp?: Partial<DspEffectsConfig>;
  customPresets?: SavedEqPreset[];
}

export type SoundProfileMode =
  | 'auto'
  | 'sony'
  | 'walkman'
  | 'ipod'
  | 'hifi'
  | 'dolby'
  | 'dj'
  | 'karaoke'
  | 'party'
  | 'studio'
  | 'cinema'
  | 'retro'
  | 'car'
  | 'powersave';

export type VisualizerMode =
  | 'spectrum'
  | 'bars3d'
  | 'wave'
  | 'circular'
  | 'particles'
  | 'milkdrop'
  | 'bassTreble';

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  albumArtist?: string;
  genre?: string;
  subgenre?: string;
  composer?: string;
  producer?: string;
  label?: string;
  year?: number;
  country?: string;
  language?: string;
  sampleRate?: number;
  bitrate?: number;
  bitDepth?: number;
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
  rating?: number; // 1..5 stars
  tags?: string[];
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
  coverUrl?: string;
  mood?: string;
  visibility?: 'private' | 'public' | 'collaborative';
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
export type IconStyleMode = 'liquid' | 'ios27' | 'christmas3d';
export type AccentColorMode = 'cover' | 'rose' | 'amber' | 'cyan' | 'emerald' | 'violet';
export type AppThemeMode = 'dark' | 'light' | 'minimal' | 'futuristic' | 'walkman';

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
  crossfadeSec: number; // 0..8 seconds
  iconStyle: IconStyleMode;
  accentColor: AccentColorMode;
  powerSaver: boolean;
  hapticsEnabled: boolean;
  appsPinEnabled: boolean;
  appsPinHash: string;
  // New customization & accessibility options
  themeMode?: AppThemeMode;
  soundProfile?: SoundProfileMode;
  largeText?: boolean;
  highContrast?: boolean;
  language?: 'es' | 'en';
  cinemaLandscape?: boolean;
  gapless?: boolean;
  replayGain?: boolean;
  visualizerMode?: VisualizerMode;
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

export interface LyricLine {
  timeSec: number;
  text: string;
}

export interface TrackLyricsRecord {
  trackId: string;
  rawText: string;
  isSynced: boolean;
  updatedAt: number;
}

export interface SleepTimerState {
  active: boolean;
  endAt: number | null;
  remainingSec: number;
  totalMinutes: number;
  fadingOut: boolean;
}

export interface AudioMetersSnapshot {
  rmsDb: number;
  peakDb: number;
  vuPercent: number;
  clipping: boolean;
  lufsApprox: number;
}

export interface PodcastEpisode {
  id: string;
  title: string;
  showTitle: string;
  audioUrl: string;
  pubDate: string;
  durationLabel?: string;
  description?: string;
  artwork?: string;
  savedPositionSec?: number;
}
