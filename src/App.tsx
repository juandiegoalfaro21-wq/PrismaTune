import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Lock,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { AmbientVisualizerModal } from './components/AmbientVisualizerModal';
import { AppLauncherGrid } from './components/AppLauncherGrid';
import { AppleLibraryView, LibraryCategoryId } from './components/AppleLibraryView';
import { AudioWaveBackground } from './components/AudioWaveBackground';
import {
  ChristmasGarlandLights,
  ChristmasSnowCanvas,
  ChristmasVillageScene,
  SnowCap,
} from './components/ChristmasDecorations';
import { ConnectHubView } from './components/ConnectHubView';
import { CoverFlowStage } from './components/CoverFlowStage';
import { CrimsonClickWheel } from './components/CrimsonClickWheel';
import { FloatingPlayerDock } from './components/FloatingPlayerDock';
import { FloatingTopBar } from './components/FloatingTopBar';
import { HomePlayerScreen } from './components/HomePlayerScreen';
import { LyricsSheet } from './components/LyricsSheet';
import { PinLockModal } from './components/PinLockModal';
import { SmartQueueSheet } from './components/SmartQueueSheet';
import {
  APP_COLOR_PALETTES,
  CoverPalette,
  DEFAULT_COVER_PALETTE,
  extractCoverPalette,
  getCachedPalette,
  getResolvedTrackCover,
} from './services/colorExtractor';
import { AudioCutterModule } from './components/modules/AudioCutterModule';
import { BluetoothModule } from './components/modules/BluetoothModule';
import { CalculatorModule } from './components/modules/CalculatorModule';
import { CalendarModule } from './components/modules/CalendarModule';
import { CameraModule } from './components/modules/CameraModule';
import { CarModeModule } from './components/modules/CarModeModule';
import { ClockTimerModule } from './components/modules/ClockTimerModule';
import { CompassTorchModule } from './components/modules/CompassTorchModule';
import { ProEqualizerStudio } from './components/ProEqualizerStudio';
import { DiscoverModule } from './components/modules/DiscoverModule';
import { MusicStudioModule } from './components/modules/MusicStudioModule';
import { PodcastsModule } from './components/modules/PodcastsModule';
import { PrismaLabsModule } from './components/modules/PrismaLabsModule';
import { StatsSocialModule } from './components/modules/StatsSocialModule';
import { DiagnosticsModule } from './components/modules/DiagnosticsModule';
import { GalleryModule } from './components/modules/GalleryModule';
import { LocalMusicModule } from './components/modules/LocalMusicModule';
import { LocalVideoModule } from './components/modules/LocalVideoModule';
import { NotesModule } from './components/modules/NotesModule';
import { SettingsModule } from './components/modules/SettingsModule';
import { StreamingHubModule } from './components/modules/StreamingHubModule';
import { TagEditorModal } from './components/modules/TagEditorModal';
import { VoiceRecorderModule } from './components/modules/VoiceRecorderModule';
import { WebRadioModule } from './components/modules/WebRadioModule';
import { WifiTransferModule } from './components/modules/WifiTransferModule';
import { useSystemStatus } from './hooks/useSystemStatus';
import { audioCache } from './services/audioCache';
import { audioEngine } from './services/audioEngine';
import {
  getPermittedRealBleDevices,
  registerBluetoothCallbacks,
  scanRealSystemAudioOutputs,
} from './services/bluetoothService';
import {
  scanAndroidNativeMediaStore,
  verifyAndRescanSavedFolders,
} from './services/localLibraryScanner';
import { mediaDB, storage } from './services/storage';
import {
  CHRISTMAS_SEASON_LOCKED_MESSAGE,
  getSeasonSafeTipStyle,
  isChristmasSeason,
  isChristmasTipStyle,
} from './services/christmasSeason';
import {
  deduplicateFolders,
  deduplicateTracks,
  isSameTrackContent,
} from './services/trackDedupe';
import {
  AccentColorMode,
  AppModuleId,
  BluetoothDevice,
  CalendarEvent,
  CustomAppShortcut,
  GalleryItem,
  MusicFolder,
  Playlist,
  PrismaTuneSettings,
  Track,
} from './types/prismatune';

const ACCENT_COLOR_PALETTES: Record<Exclude<AccentColorMode, 'cover'>, CoverPalette> = {
  rose: {
    primary: 'rgb(244, 63, 94)',
    secondary: 'rgb(225, 29, 72)',
    accent: 'rgb(253, 164, 175)',
    glow: 'rgba(244, 63, 94, 0.52)',
    deep: 'rgb(34, 8, 16)',
    primaryRgb: '244, 63, 94',
    secondaryRgb: '225, 29, 72',
    accentRgb: '253, 164, 175',
  },
  amber: {
    primary: 'rgb(245, 158, 11)',
    secondary: 'rgb(217, 119, 6)',
    accent: 'rgb(253, 224, 71)',
    glow: 'rgba(245, 158, 11, 0.52)',
    deep: 'rgb(32, 18, 6)',
    primaryRgb: '245, 158, 11',
    secondaryRgb: '217, 119, 6',
    accentRgb: '253, 224, 71',
  },
  cyan: {
    primary: 'rgb(6, 182, 212)',
    secondary: 'rgb(14, 165, 233)',
    accent: 'rgb(165, 243, 252)',
    glow: 'rgba(6, 182, 212, 0.52)',
    deep: 'rgb(6, 22, 32)',
    primaryRgb: '6, 182, 212',
    secondaryRgb: '14, 165, 233',
    accentRgb: '165, 243, 252',
  },
  emerald: {
    primary: 'rgb(16, 185, 129)',
    secondary: 'rgb(5, 150, 105)',
    accent: 'rgb(167, 243, 208)',
    glow: 'rgba(16, 185, 129, 0.52)',
    deep: 'rgb(6, 26, 18)',
    primaryRgb: '16, 185, 129',
    secondaryRgb: '5, 150, 105',
    accentRgb: '167, 243, 208',
  },
  violet: {
    primary: 'rgb(139, 92, 246)',
    secondary: 'rgb(168, 85, 247)',
    accent: 'rgb(221, 214, 254)',
    glow: 'rgba(139, 92, 246, 0.52)',
    deep: 'rgb(18, 10, 34)',
    primaryRgb: '139, 92, 246',
    secondaryRgb: '168, 85, 247',
    accentRgb: '221, 214, 254',
  },
};

export default function App() {
  const [inChristmasSeason, setInChristmasSeason] = useState<boolean>(() => isChristmasSeason());
  const [christmasNotice, setChristmasNotice] = useState<string | null>(null);
  const christmasNoticeTimerRef = useRef<number | null>(null);
  const inChristmasSeasonRef = useRef<boolean>(inChristmasSeason);
  inChristmasSeasonRef.current = inChristmasSeason;

  const [settings, setSettings] = useState<PrismaTuneSettings>(() => {
    const base = storage.getSettings();
    const inSeasonNow = isChristmasSeason();
    const nextChristmasMode = inSeasonNow ? true : false;
    const nextTip = getSeasonSafeTipStyle(base.progressBarTip, inSeasonNow);
    const adjusted: PrismaTuneSettings = {
      ...base,
      christmasMode: nextChristmasMode,
      progressBarTip: nextTip,
    };
    if (
      adjusted.christmasMode !== base.christmasMode ||
      adjusted.progressBarTip !== base.progressBarTip
    ) {
      storage.saveSettings(adjusted);
    }
    return adjusted;
  });
  const [tracks, setTracks] = useState<Track[]>(() => storage.getTracks());
  const [folders, setFolders] = useState<MusicFolder[]>(() => storage.getFolders());
  const [playlists, setPlaylists] = useState<Playlist[]>(() => storage.getPlaylists());
  const [customApps, setCustomApps] = useState<CustomAppShortcut[]>(() => storage.getCustomApps());
  const [btDevices, setBtDevices] = useState<BluetoothDevice[]>(() =>
    storage.getBluetoothDevices().map((d) =>
      d.sourceKind === 'web-bluetooth' ? { ...d, connected: false } : d
    )
  );
  const [events, setEvents] = useState<CalendarEvent[]>(() => storage.getEvents());
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);

  const [activeModule, setActiveModuleState] = useState<AppModuleId>('home');
  const [navState, setNavState] = useState<{ history: AppModuleId[]; index: number }>({
    history: ['home'],
    index: 0,
  });
  const navHistory = navState.history;
  const navIndex = navState.index;
  const [libraryCategory, setLibraryCategory] = useState<LibraryCategoryId | null>(null);
  const [topSearchQuery, setTopSearchQuery] = useState('');
  const [auroraPalette, setAuroraPalette] = useState<CoverPalette>(DEFAULT_COVER_PALETTE);
  const [previewTrack, setPreviewTrack] = useState<Track | null>(null);
  const [queueOpen, setQueueOpen] = useState(false);
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const [ambientOpen, setAmbientOpen] = useState(false);
  const [editingTrack, setEditingTrack] = useState<Track | null>(null);
  const [pinModalMode, setPinModalMode] = useState<'unlock' | 'setup' | null>(null);
  const [appsUnlocked, setAppsUnlocked] = useState(false);
  const [pendingLauncherNav, setPendingLauncherNav] = useState(false);
  const [queueIds, setQueueIds] = useState<string[]>([]);

  const [activeTrackId, setActiveTrackId] = useState<string | null>(() =>
    storage.getActiveTrackId()
  );

  const [playback, setPlayback] = useState(() => audioEngine.getState());
  const [volumeHudVisible, setVolumeHudVisible] = useState(false);
  const hudTimerRef = useRef<number | null>(null);
  const tracksRef = useRef<Track[]>(tracks);
  tracksRef.current = tracks;
  const activeTrackIdRef = useRef<string | null>(activeTrackId);
  activeTrackIdRef.current = activeTrackId;
  const countedPlayRef = useRef<string | null>(null);
  const pendingSeekSecRef = useRef<number | null>(null);

  const activeTrack: Track | null =
    (activeTrackId ? tracks.find((t) => t.id === activeTrackId) : null) || tracks[0] || null;
  const connectedBt = btDevices.find((d) => d.connected) || null;

  // Ordered playback queue respecting manual reorders and newly added tracks
  const queueTracks: Track[] = React.useMemo(() => {
    if (queueIds.length === 0) return tracks;
    const byId = new Map(tracks.map((t) => [t.id, t]));
    const ordered: Track[] = [];
    const seen = new Set<string>();
    for (const id of queueIds) {
      const found = byId.get(id);
      if (found && !seen.has(id)) {
        ordered.push(found);
        seen.add(id);
      }
    }
    for (const t of tracks) {
      if (!seen.has(t.id)) {
        ordered.push(t);
      }
    }
    return ordered;
  }, [queueIds, tracks]);

  const pushNavModule = useCallback((next: AppModuleId) => {
    setActiveModuleState((curr) => {
      if (curr === next) return curr;
      setNavState((prev) => {
        const sliced = prev.history.slice(0, prev.index + 1);
        sliced.push(next);
        const trimmed = sliced.slice(-24);
        return { history: trimmed, index: trimmed.length - 1 };
      });
      return next;
    });
  }, []);

  const setActiveModule = useCallback(
    (next: AppModuleId) => {
      if (
        next === 'launcher' &&
        settings.appsPinEnabled &&
        settings.appsPinHash &&
        !appsUnlocked
      ) {
        setPendingLauncherNav(true);
        setPinModalMode('unlock');
        return;
      }
      pushNavModule(next);
    },
    [pushNavModule, settings.appsPinEnabled, settings.appsPinHash, appsUnlocked]
  );

  const handleGoBack = useCallback(() => {
    setNavState((prev) => {
      if (prev.index <= 0) return prev;
      const nextIdx = prev.index - 1;
      setActiveModuleState(prev.history[nextIdx] || 'home');
      return { ...prev, index: nextIdx };
    });
  }, []);

  const handleGoForward = useCallback(() => {
    setNavState((prev) => {
      if (prev.index >= prev.history.length - 1) return prev;
      const nextIdx = prev.index + 1;
      setActiveModuleState(prev.history[nextIdx] || 'home');
      return { ...prev, index: nextIdx };
    });
  }, []);

  const prevModuleRef = useRef<AppModuleId>(activeModule);
  useEffect(() => {
    if (
      (prevModuleRef.current === 'radio' || prevModuleRef.current === 'connect') &&
      activeModule !== 'radio' &&
      activeModule !== 'connect'
    ) {
      window.dispatchEvent(new CustomEvent('prismatune:stop-radio'));
    }
    prevModuleRef.current = activeModule;
  }, [activeModule]);

  // Synchronize aurora background color palette with current Cover Flow track or active module
  const colorTargetTrack = activeModule === 'home' ? previewTrack || activeTrack : activeTrack;
  useEffect(() => {
    let cancelled = false;

    // On Apps launcher, let AppLauncherGrid drive live palette updates as cards slide
    if (activeModule === 'launcher') return;

    // On dedicated utility/streaming modules, tint aurora with that app's signature palette
    if (
      activeModule !== 'home' &&
      activeModule !== 'music' &&
      activeModule !== 'library' &&
      activeModule !== 'clickwheel'
    ) {
      const modPalette = APP_COLOR_PALETTES[activeModule];
      if (modPalette) {
        setAuroraPalette(modPalette);
        return;
      }
    }

    if (!colorTargetTrack) {
      setAuroraPalette(DEFAULT_COVER_PALETTE);
      return;
    }

    const coverUrl = getResolvedTrackCover(colorTargetTrack);
    const cached = getCachedPalette(coverUrl);
    if (cached) {
      setAuroraPalette(cached);
      return;
    }

    void extractCoverPalette(coverUrl, colorTargetTrack.id).then((pal) => {
      if (!cancelled) {
        setAuroraPalette(pal);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [activeModule, colorTargetTrack]);

  const returnHome = useCallback(() => {
    setActiveModule('home');
    setLibraryCategory(null);
  }, [setActiveModule]);

  const showVolumeToast = useCallback(() => {
    setVolumeHudVisible(true);
    if (hudTimerRef.current) clearTimeout(hudTimerRef.current);
    hudTimerRef.current = window.setTimeout(() => setVolumeHudVisible(false), 1600);
  }, []);

  const showChristmasLockedNotice = useCallback(() => {
    setChristmasNotice(CHRISTMAS_SEASON_LOCKED_MESSAGE);
    if (christmasNoticeTimerRef.current) clearTimeout(christmasNoticeTimerRef.current);
    christmasNoticeTimerRef.current = window.setTimeout(() => setChristmasNotice(null), 4600);
  }, []);

  useEffect(() => {
    return () => {
      if (christmasNoticeTimerRef.current) {
        clearTimeout(christmasNoticeTimerRef.current);
      }
    };
  }, []);

  // Live monitor for device real date: auto-enable Dec 1–25, auto-disable & lock Dec 26–Nov 30
  useEffect(() => {
    const syncChristmasSeason = () => {
      const nowInSeason = isChristmasSeason();
      const wasInSeason = inChristmasSeasonRef.current;

      if (nowInSeason !== wasInSeason) {
        inChristmasSeasonRef.current = nowInSeason;
        setInChristmasSeason(nowInSeason);
        setSettings((prev) => {
          const next: PrismaTuneSettings = nowInSeason
            ? { ...prev, christmasMode: true }
            : {
                ...prev,
                christmasMode: false,
                progressBarTip: getSeasonSafeTipStyle(prev.progressBarTip, false),
              };
          storage.saveSettings(next);
          return next;
        });
      } else if (!nowInSeason) {
        setSettings((prev) => {
          const safeTip = getSeasonSafeTipStyle(prev.progressBarTip, false);
          if (!prev.christmasMode && safeTip === prev.progressBarTip) return prev;
          const next: PrismaTuneSettings = {
            ...prev,
            christmasMode: false,
            progressBarTip: safeTip,
          };
          storage.saveSettings(next);
          return next;
        });
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncChristmasSeason();
      }
    };

    const intervalId = window.setInterval(syncChristmasSeason, 30_000);
    window.addEventListener('focus', syncChristmasSeason);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearInterval(intervalId);
      window.removeEventListener('focus', syncChristmasSeason);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<PrismaTuneSettings>) => {
      const liveInSeason = isChristmasSeason();
      if (liveInSeason !== inChristmasSeasonRef.current) {
        inChristmasSeasonRef.current = liveInSeason;
        setInChristmasSeason(liveInSeason);
      }

      const safePatch: Partial<PrismaTuneSettings> = { ...patch };
      let blockedBySeason = false;

      if (!liveInSeason) {
        if (safePatch.christmasMode === true) {
          safePatch.christmasMode = false;
          blockedBySeason = true;
        }
        if (safePatch.progressBarTip && isChristmasTipStyle(safePatch.progressBarTip)) {
          safePatch.progressBarTip = 'bead';
          blockedBySeason = true;
        }
      }

      if (blockedBySeason) {
        showChristmasLockedNotice();
      }

      setSettings((prev) => {
        const next: PrismaTuneSettings = { ...prev, ...safePatch };
        if (!liveInSeason) {
          next.christmasMode = false;
          next.progressBarTip = getSeasonSafeTipStyle(next.progressBarTip, false);
        }
        storage.saveSettings(next);
        if (safePatch.volume !== undefined) audioEngine.setVolume(safePatch.volume);
        if (safePatch.muted !== undefined) audioEngine.setMuted(safePatch.muted);
        if (safePatch.eq !== undefined) audioEngine.applyEQConfig(safePatch.eq);
        if (safePatch.crossfadeSec !== undefined) audioEngine.setCrossfadeSec(safePatch.crossfadeSec);
        return next;
      });
    },
    [showChristmasLockedNotice]
  );

  const toggleChristmasMode = useCallback(() => {
    const liveInSeason = isChristmasSeason();
    if (!liveInSeason) {
      inChristmasSeasonRef.current = false;
      setInChristmasSeason(false);
      setSettings((prev) => {
        const safeTip = getSeasonSafeTipStyle(prev.progressBarTip, false);
        if (!prev.christmasMode && safeTip === prev.progressBarTip) return prev;
        const next = { ...prev, christmasMode: false, progressBarTip: safeTip };
        storage.saveSettings(next);
        return next;
      });
      showChristmasLockedNotice();
      return;
    }

    if (!inChristmasSeasonRef.current) {
      inChristmasSeasonRef.current = true;
      setInChristmasSeason(true);
    }

    setSettings((prev) => {
      const next = { ...prev, christmasMode: !prev.christmasMode };
      storage.saveSettings(next);
      return next;
    });
  }, [showChristmasLockedNotice]);

  const effectiveChristmasMode = inChristmasSeason && settings.christmasMode;
  const effectiveProgressBarTip = getSeasonSafeTipStyle(settings.progressBarTip, inChristmasSeason);
  const effectivePalette: CoverPalette =
    !effectiveChristmasMode && settings.accentColor !== 'cover'
      ? ACCENT_COLOR_PALETTES[settings.accentColor] || auroraPalette
      : auroraPalette;

  const handleInternalVolumeStep = useCallback(
    (delta: number) => {
      setSettings((prev) => {
        const nextVol = Math.max(0, Math.min(1.25, Math.round((prev.volume + delta) * 100) / 100));
        const next = { ...prev, volume: nextVol, muted: nextVol === 0 };
        storage.saveSettings(next);
        audioEngine.setVolume(nextVol);
        audioEngine.setMuted(nextVol === 0);
        return next;
      });
      showVolumeToast();
    },
    [showVolumeToast]
  );

  const { timeStr, dateStr, isOnline, batteryLevel, isCharging, isFullscreen, toggleFullscreen } =
    useSystemStatus(
      activeModule,
      returnHome,
      settings.launcherLock,
      settings.kioskFullscreen,
      settings.wakeLock,
      settings.interceptVolumeKeys,
      handleInternalVolumeStep
    );

  // Update playCount + lastPlayedAt when a track genuinely starts playing + apply any pending bookmark seek
  useEffect(() => {
    if (!playback.isPlaying || !playback.track) {
      if (!playback.isPlaying) {
        countedPlayRef.current = null;
      }
      return;
    }
    const trackId = playback.track.id;
    if (pendingSeekSecRef.current !== null && pendingSeekSecRef.current > 0) {
      const targetSec = pendingSeekSecRef.current;
      pendingSeekSecRef.current = null;
      audioEngine.seek(targetSec);
    }
    if (countedPlayRef.current === trackId) return;
    countedPlayRef.current = trackId;

    setTracks((prev) => {
      const next = prev.map((t) =>
        t.id === trackId
          ? {
              ...t,
              playCount: (t.playCount ?? 0) + 1,
              lastPlayedAt: Date.now(),
            }
          : t
      );
      tracksRef.current = next;
      storage.saveTracks(next);
      return next;
    });
  }, [playback.isPlaying, playback.track]);

  // Sync audio engine state + load saved real track if any + load IndexedDB gallery
  useEffect(() => {
    const unsub = audioEngine.subscribe(() => {
      setPlayback(audioEngine.getState());
    });

    const initialTrack =
      (activeTrackId ? tracks.find((t) => t.id === activeTrackId) : null) || tracks[0] || null;
    audioEngine.setVolume(settings.volume);
    audioEngine.setMuted(settings.muted);
    audioEngine.applyEQConfig(settings.eq);
    audioEngine.setCrossfadeSec(settings.crossfadeSec ?? 0);
    audioEngine.loadTrack(initialTrack, false);

    mediaDB
      .getAllTracks()
      .then((dbTracks) => {
        const merged = deduplicateTracks([...tracksRef.current, ...dbTracks], activeTrackId).sort(
          (a, b) => b.addedAt - a.addedAt
        );
        if (merged.length === 0 && dbTracks.length === 0 && tracksRef.current.length === 0) {
          return;
        }
        const changed =
          merged.length !== tracksRef.current.length || merged.length !== dbTracks.length;
        tracksRef.current = merged;
        setTracks(merged);
        if (changed) {
          storage.saveTracks(merged);
        }
        const active =
          (activeTrackId ? merged.find((t) => t.id === activeTrackId) : null) || merged[0] || null;
        if (active && !audioEngine.getState().track) {
          void audioEngine.loadTrack(active, false);
        }
      })
      .catch(() => {});

    const runAutoLibrarySync = async () => {
      try {
        const dbTracks = await mediaDB.getAllTracks().catch(() => []);
        const currentTracks = dbTracks.length > 0 ? dbTracks : storage.getTracks();
        const currentFolders = storage.getFolders();
        const res = await verifyAndRescanSavedFolders({
          existingTracks: currentTracks,
          existingFolders: currentFolders,
          interactive: false,
        });
        if (res.newlyImported.length > 0 || res.newFolders.length > 0) {
          handleMergeSyncedTracks(res.newlyImported, res.newFolders);
        }
      } catch {
        // Ignorar errores de sincronización silenciosa al iniciar
      }
    };
    void runAutoLibrarySync();

    const onNativeStorageReady = () => {
      const nativeRes = scanAndroidNativeMediaStore(storage.getTracks(), storage.getFolders());
      if (nativeRes.tracks.length > 0 || nativeRes.folders.length > 0) {
        handleMergeSyncedTracks(nativeRes.tracks, nativeRes.folders);
      }
    };
    window.addEventListener('prismatune:storage-ready', onNativeStorageReady);

    mediaDB
      .getGalleryItems()
      .then((items) => setGalleryItems(items))
      .catch(() => {});

    registerBluetoothCallbacks(
      (bleDeviceId, battery) => {
        setBtDevices((prev) => {
          const next = prev.map((d) =>
            d.bleDeviceId === bleDeviceId ? { ...d, battery, connected: true } : d
          );
          storage.saveBluetoothDevices(next);
          return next;
        });
      },
      (bleDeviceId) => {
        setBtDevices((prev) => {
          const next = prev.map((d) =>
            d.bleDeviceId === bleDeviceId ? { ...d, connected: false } : d
          );
          storage.saveBluetoothDevices(next);
          return next;
        });
      }
    );

    const syncHardwareBluetooth = async () => {
      const [bleList, outRes] = await Promise.all([
        getPermittedRealBleDevices(),
        scanRealSystemAudioOutputs(false),
      ]);
      if (bleList.length === 0 && outRes.devices.length === 0) return;

      setBtDevices((prev) => {
        const merged = new Map<string, BluetoothDevice>();
        prev.forEach((d) => {
          if (d.sourceKind === 'web-bluetooth') merged.set(d.id, d);
        });
        bleList.forEach((b) => {
          const existing = merged.get(b.id);
          merged.set(b.id, {
            ...b,
            battery: b.battery ?? existing?.battery ?? null,
          });
        });
        outRes.devices.forEach((o) => {
          const existing = prev.find((p) => p.id === o.id);
          merged.set(o.id, {
            ...o,
            connected: existing ? existing.connected : o.connected,
          });
        });
        const next = Array.from(merged.values());
        storage.saveBluetoothDevices(next);
        return next;
      });
    };

    void syncHardwareBluetooth();
    const onDeviceChange = () => {
      void syncHardwareBluetooth();
    };
    navigator.mediaDevices?.addEventListener?.('devicechange', onDeviceChange);

    return () => {
      unsub();
      navigator.mediaDevices?.removeEventListener?.('devicechange', onDeviceChange);
      window.removeEventListener('prismatune:storage-ready', onNativeStorageReady);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectTrack = useCallback(
    (track: Track | null, autoPlay = true, seekToSec?: number) => {
      pendingSeekSecRef.current = seekToSec && seekToSec > 0 ? seekToSec : null;
      countedPlayRef.current = null;
      setActiveTrackId(track?.id || null);
      storage.saveActiveTrackId(track?.id || null);
      void audioEngine.loadTrack(track, autoPlay);
    },
    []
  );

  const handleTogglePlay = useCallback(() => {
    if (!activeTrack) {
      setActiveModule('music');
      return;
    }
    const engineState = audioEngine.getState();
    if (!engineState.track || engineState.track.id !== activeTrack.id) {
      void audioEngine.loadTrack(activeTrack, true);
      return;
    }
    void audioEngine.togglePlay();
  }, [activeTrack, setActiveModule]);

  const handleNextTrack = useCallback(() => {
    const list = queueTracks.length > 0 ? queueTracks : tracks;
    if (list.length === 0) return;
    if (!activeTrack) {
      handleSelectTrack(list[0], true);
      return;
    }
    if (settings.shuffle && list.length > 1) {
      const candidates = list.filter((t) => t.id !== activeTrack.id);
      const next = candidates[Math.floor(Math.random() * candidates.length)];
      handleSelectTrack(next, true);
      return;
    }
    const idx = list.findIndex((t) => t.id === activeTrack.id);
    const nextIdx = idx >= 0 ? (idx + 1) % list.length : 0;
    handleSelectTrack(list[nextIdx], true);
  }, [queueTracks, tracks, settings.shuffle, activeTrack, handleSelectTrack]);

  const handlePrevTrack = useCallback(() => {
    const list = queueTracks.length > 0 ? queueTracks : tracks;
    if (list.length === 0) return;
    if (!activeTrack) {
      handleSelectTrack(list[0], true);
      return;
    }
    if (list.length === 1) {
      handleSelectTrack(list[0], true);
      return;
    }
    const idx = list.findIndex((t) => t.id === activeTrack.id);
    const prevIdx = idx >= 0 ? (idx - 1 + list.length) % list.length : 0;
    handleSelectTrack(list[prevIdx], true);
  }, [queueTracks, tracks, activeTrack, handleSelectTrack]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('play', () => {
        void audioEngine.play();
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        audioEngine.pause();
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => {
        handlePrevTrack();
      });
      navigator.mediaSession.setActionHandler('nexttrack', () => {
        handleNextTrack();
      });
    } catch {
      // Ignorar si algún navegador no soporta MediaSession action handlers
    }
  }, [handleNextTrack, handlePrevTrack]);

  useEffect(() => {
    audioEngine.setOnEnded(() => {
      if (settings.repeatMode === 'one') {
        audioEngine.seek(0);
        void audioEngine.play();
      } else if (settings.repeatMode === 'all') {
        handleNextTrack();
      } else {
        // repeatMode === 'off': advance through queue and stop after the last track
        const list = queueTracks.length > 0 ? queueTracks : tracks;
        if (list.length === 0 || !activeTrack) return;
        const idx = list.findIndex((t) => t.id === activeTrack.id);
        if (idx >= 0 && idx < list.length - 1) {
          handleSelectTrack(list[idx + 1], true);
        }
      }
    });
  }, [settings.repeatMode, handleNextTrack, queueTracks, tracks, activeTrack, handleSelectTrack]);

  const handleMergeSyncedTracks = useCallback(
    (incomingTracks: Track[], incomingFolders: MusicFolder[] = [], autoPlayFirst = false) => {
      if (incomingTracks.length === 0 && incomingFolders.length === 0) return;

      const currentTracks = tracksRef.current;
      const uniqueIncoming: Track[] = [];
      for (const candidate of incomingTracks) {
        const alreadyInCurrent = currentTracks.some((ex) => isSameTrackContent(ex, candidate));
        const alreadyInBatch = uniqueIncoming.some((u) => isSameTrackContent(u, candidate));
        if (!alreadyInCurrent && !alreadyInBatch) {
          uniqueIncoming.push(candidate);
        }
      }

      const mergedSnapshot = deduplicateTracks(
        [...uniqueIncoming, ...currentTracks],
        activeTrackIdRef.current
      );
      tracksRef.current = mergedSnapshot;

      setTracks(mergedSnapshot);
      storage.saveTracks(mergedSnapshot);

      if (incomingFolders.length > 0) {
        setFolders((prev) => {
          const nextFolders = deduplicateFolders([...prev, ...incomingFolders], mergedSnapshot);
          storage.saveFolders(nextFolders);
          return nextFolders;
        });
      }

      if (autoPlayFirst && incomingTracks.length > 0) {
        const target =
          uniqueIncoming[0] ||
          mergedSnapshot.find((t) => isSameTrackContent(t, incomingTracks[0])) ||
          mergedSnapshot[0];
        if (target) {
          handleSelectTrack(target, true);
        }
      }
    },
    [handleSelectTrack]
  );

  const handleAddImportedTracks = (
    newTracks: Track[],
    folder: MusicFolder,
    autoPlay = true
  ) => {
    handleMergeSyncedTracks(newTracks, [folder], autoPlay);
  };

  const handleRemoveFolder = async (folderId: string) => {
    const toRemove = tracks.filter((t) => t.folderId === folderId);
    audioCache.revokeTracks(toRemove.map((t) => t.id));
    for (const t of toRemove) {
      await mediaDB.deleteAudioBlob(t.id).catch(() => {});
    }
    await mediaDB.deleteFolderHandle(folderId).catch(() => {});
    const removedIds = new Set(toRemove.map((t) => t.id));
    const nextTracks = tracks.filter((t) => t.folderId !== folderId);
    const nextFolders = folders.filter((f) => f.id !== folderId);
    tracksRef.current = nextTracks;
    setTracks(nextTracks);
    setFolders(nextFolders);
    setQueueIds((prev) => prev.filter((id) => !removedIds.has(id)));
    setPlaylists((prev) => {
      const next = prev.map((pl) => ({
        ...pl,
        trackIds: pl.trackIds.filter((id) => !removedIds.has(id)),
      }));
      storage.savePlaylists(next);
      return next;
    });
    storage.saveTracks(nextTracks);
    storage.saveFolders(nextFolders);
    if (previewTrack && removedIds.has(previewTrack.id)) {
      setPreviewTrack(null);
    }
    if (activeTrack && removedIds.has(activeTrack.id)) {
      handleSelectTrack(nextTracks[0] || null, false);
    }
  };

  const handleToggleFavoriteTrack = useCallback((trackId: string) => {
    setTracks((prev) => {
      const next = prev.map((t) => (t.id === trackId ? { ...t, favorite: !t.favorite } : t));
      tracksRef.current = next;
      storage.saveTracks(next);
      return next;
    });
  }, []);

  const handleToggleBookmarkTrack = useCallback((trackId: string, timeSec: number) => {
    setTracks((prev) => {
      const next = prev.map((t) => {
        if (t.id !== trackId) return t;
        const nextBookmarked = !t.bookmarked;
        return {
          ...t,
          bookmarked: nextBookmarked,
          bookmarkTimeSec: nextBookmarked ? timeSec : undefined,
        };
      });
      tracksRef.current = next;
      storage.saveTracks(next);
      return next;
    });
  }, []);

  const handleCaptureGalleryItem = async (item: GalleryItem) => {
    await mediaDB.saveGalleryItem(item).catch(() => {});
    setGalleryItems((prev) => [item, ...prev]);
  };

  const handleToggleGalleryFavorite = async (id: string) => {
    const target = galleryItems.find((i) => i.id === id);
    if (!target) return;
    const updated = { ...target, favorite: !target.favorite };
    await mediaDB.saveGalleryItem(updated).catch(() => {});
    setGalleryItems((prev) => prev.map((i) => (i.id === id ? updated : i)));
  };

  const handleDeleteGalleryItem = async (id: string) => {
    await mediaDB.deleteGalleryItem(id).catch(() => {});
    setGalleryItems((prev) => prev.filter((i) => i.id !== id));
  };

  const handleClearLocalMedia = async () => {
    audioCache.clearAll();
    await mediaDB.clearAllMedia();
    setGalleryItems([]);
    tracksRef.current = [];
    setTracks([]);
    setFolders([]);
    setPlaylists([]);
    setQueueIds([]);
    setPreviewTrack(null);
    storage.saveTracks([]);
    storage.saveFolders([]);
    storage.savePlaylists([]);
    handleSelectTrack(null, false);
  };

  const handleAddCustomApp = (app: CustomAppShortcut) => {
    setCustomApps((prev) => {
      const next = [app, ...prev];
      storage.saveCustomApps(next);
      return next;
    });
  };

  const handleRemoveCustomApp = (id: string) => {
    setCustomApps((prev) => {
      const next = prev.filter((a) => a.id !== id);
      storage.saveCustomApps(next);
      return next;
    });
  };

  const handleUpdateTrack = useCallback((updated: Track) => {
    setTracks((prev) => {
      const next = prev.map((t) => (t.id === updated.id ? updated : t));
      tracksRef.current = next;
      storage.saveTracks(next);
      return next;
    });
    setPreviewTrack((prev) => (prev && prev.id === updated.id ? updated : prev));
    setEditingTrack(null);
  }, []);

  const handleMoveQueueTrack = useCallback(
    (fromIdx: number, toIdx: number) => {
      if (toIdx < 0 || toIdx >= queueTracks.length || fromIdx === toIdx) return;
      const ids = queueTracks.map((t) => t.id);
      const [moved] = ids.splice(fromIdx, 1);
      ids.splice(toIdx, 0, moved);
      setQueueIds(ids);
    },
    [queueTracks]
  );

  const handleRemoveQueueTrack = useCallback(
    (trackId: string) => {
      const base = queueIds.length > 0 ? queueIds : queueTracks.map((t) => t.id);
      setQueueIds(base.filter((id) => id !== trackId));
    },
    [queueIds, queueTracks]
  );

  const handleClearQueue = useCallback(() => {
    setQueueIds(activeTrack ? [activeTrack.id] : []);
  }, [activeTrack]);

  const handleSaveQueueAsPlaylist = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed || queueTracks.length === 0) return;
      const nextPlaylist: Playlist = {
        id: `pl-${Date.now()}`,
        name: trimmed,
        trackIds: queueTracks.map((t) => t.id),
        createdAt: Date.now(),
      };
      setPlaylists((prev) => {
        const next = [nextPlaylist, ...prev];
        storage.savePlaylists(next);
        return next;
      });
    },
    [queueTracks]
  );

  const handleBackupRestored = useCallback(() => {
    const restoredSettings = storage.getSettings();
    const inSeasonNow = isChristmasSeason();
    const safeSettings: PrismaTuneSettings = {
      ...restoredSettings,
      christmasMode: inSeasonNow ? restoredSettings.christmasMode : false,
      progressBarTip: getSeasonSafeTipStyle(restoredSettings.progressBarTip, inSeasonNow),
    };
    if (
      safeSettings.christmasMode !== restoredSettings.christmasMode ||
      safeSettings.progressBarTip !== restoredSettings.progressBarTip
    ) {
      storage.saveSettings(safeSettings);
    }
    setSettings(safeSettings);
    audioEngine.setVolume(safeSettings.volume);
    audioEngine.setMuted(safeSettings.muted);
    audioEngine.applyEQConfig(safeSettings.eq);
    audioEngine.setCrossfadeSec(safeSettings.crossfadeSec ?? 0);
    setPlaylists(storage.getPlaylists());
    setEvents(storage.getEvents());
    setCustomApps(storage.getCustomApps());
  }, []);

  const handleMenuWheel = () => {
    if (activeModule === 'home') {
      setActiveModule('library');
    } else {
      setActiveModule('home');
    }
  };

  const handleCenterWheel = () => {
    if (activeModule === 'home') {
      setActiveModule('library');
    } else if (activeTrack) {
      void audioEngine.togglePlay();
    } else {
      setActiveModule('music');
    }
  };

  const handleTopSearchChange = useCallback(
    (q: string) => {
      setTopSearchQuery(q);
      // Stay inside Apps launcher or Home Cover Flow or Library so filtering feels instant!
      if (q.trim() && activeModule !== 'launcher' && activeModule !== 'home' && activeModule !== 'library') {
        setActiveModule('library');
        setLibraryCategory(null);
      }
    },
    [activeModule, setActiveModule]
  );

  const notesCount = React.useMemo(() => storage.getNotes().length, [activeModule]);

  const renderRightOrMobileModule = (target: AppModuleId) => {
    switch (target) {
      case 'library':
        return (
          <AppleLibraryView
            liquidGlass={settings.liquidGlass}
            christmasMode={effectiveChristmasMode}
            tracks={tracks}
            folders={folders}
            playlists={playlists}
            activeTrack={activeTrack}
            isPlaying={playback.isPlaying}
            currentTime={playback.currentTime}
            selectedCategory={libraryCategory}
            globalQuery={topSearchQuery}
            onSelectCategory={setLibraryCategory}
            onSelectTrack={(t, seekSec) => handleSelectTrack(t, true, seekSec)}
            onTogglePlay={handleTogglePlay}
            onToggleFavoriteTrack={handleToggleFavoriteTrack}
            onToggleBookmarkTrack={handleToggleBookmarkTrack}
            onSavePlaylists={(next) => {
              setPlaylists(next);
              storage.savePlaylists(next);
            }}
            onOpenModule={(mod) => setActiveModule(mod)}
            onShufflePlayTracks={(list) => {
              if (list.length === 0) return;
              updateSettings({ shuffle: true });
              const pick = list[Math.floor(Math.random() * list.length)];
              handleSelectTrack(pick, true);
            }}
            onEditTrack={(track) => setEditingTrack(track)}
          />
        );
      case 'connect':
        return (
          <ConnectHubView
            liquidGlass={settings.liquidGlass}
            christmasMode={effectiveChristmasMode}
            isOnline={isOnline}
            volume={settings.volume}
            muted={settings.muted}
            btDevices={btDevices}
            autoConnectBt={settings.autoConnectBluetooth}
            progressBarAnimated={settings.progressBarAnimated}
            progressBarStyle={settings.progressBarStyle}
            progressBarTip={effectiveProgressBarTip}
            onChangeVolume={(vol) => updateSettings({ volume: vol, muted: vol === 0 })}
            onToggleMute={() => updateSettings({ muted: !settings.muted })}
            onPauseMainAudio={() => audioEngine.pause()}
            onUpdateBtDevices={(next) => {
              setBtDevices(next);
              storage.saveBluetoothDevices(next);
            }}
            onToggleAutoConnectBt={() =>
              updateSettings({ autoConnectBluetooth: !settings.autoConnectBluetooth })
            }
          />
        );
      case 'launcher':
        return (
          <AppLauncherGrid
            liquidGlass={settings.liquidGlass}
            christmasMode={effectiveChristmasMode}
            christmasSeasonActive={inChristmasSeason}
            iconStyle={settings.iconStyle}
            trackCount={tracks.length}
            galleryCount={galleryItems.length}
            eventCount={events.length}
            notesCount={notesCount}
            connectedBt={connectedBt}
            launcherLock={settings.launcherLock}
            customApps={customApps}
            externalQuery={topSearchQuery}
            onAddCustomApp={handleAddCustomApp}
            onRemoveCustomApp={handleRemoveCustomApp}
            onSelectApp={(id) => {
              if (id === 'library') {
                setLibraryCategory(null);
              }
              setActiveModule(id);
            }}
            onToggleChristmas={toggleChristmasMode}
            onPreviewPaletteChange={setAuroraPalette}
          />
        );
      case 'music':
        return (
          <LocalMusicModule
            liquidGlass={settings.liquidGlass}
            christmasMode={effectiveChristmasMode}
            tracks={tracks}
            folders={folders}
            playlists={playlists}
            activeTrack={activeTrack}
            isPlaying={playback.isPlaying}
            isAudioLoading={playback.isLoading}
            audioError={playback.error}
            currentTime={playback.currentTime}
            duration={playback.duration}
            internalVolume={settings.volume}
            shuffle={settings.shuffle}
            repeatMode={settings.repeatMode}
            eq={settings.eq}
            progressBarAnimated={settings.progressBarAnimated}
            progressBarStyle={settings.progressBarStyle}
            progressBarTip={effectiveProgressBarTip}
            christmasSeasonActive={inChristmasSeason}
            onChristmasLockedAttempt={showChristmasLockedNotice}
            onToggleProgressBarAnimated={(progressBarAnimated) =>
              updateSettings({ progressBarAnimated })
            }
            onChangeProgressBarStyle={(progressBarStyle) => updateSettings({ progressBarStyle })}
            onChangeProgressBarTip={(progressBarTip) => updateSettings({ progressBarTip })}
            onSelectTrack={(t) => handleSelectTrack(t, true)}
            onTogglePlay={handleTogglePlay}
            onPrevTrack={handlePrevTrack}
            onNextTrack={handleNextTrack}
            onSeek={(sec) => audioEngine.seek(sec)}
            onClearAudioError={() => audioEngine.clearError()}
            onChangeInternalVolume={(v) => updateSettings({ volume: v, muted: v === 0 })}
            onAddImportedTracks={handleAddImportedTracks}
            onMergeSyncedTracks={handleMergeSyncedTracks}
            onRemoveFolder={handleRemoveFolder}
            onSavePlaylists={(next) => {
              setPlaylists(next);
              storage.savePlaylists(next);
            }}
            onToggleShuffle={() => updateSettings({ shuffle: !settings.shuffle })}
            onCycleRepeat={() =>
              updateSettings({
                repeatMode:
                  settings.repeatMode === 'off'
                    ? 'all'
                    : settings.repeatMode === 'all'
                    ? 'one'
                    : 'off',
              })
            }
            onChangeEq={(eq) => updateSettings({ eq })}
          />
        );
      case 'eq3d':
        return (
          <ProEqualizerStudio
            liquidGlass={settings.liquidGlass}
            christmasMode={effectiveChristmasMode}
            eq={settings.eq}
            isPlaying={playback.isPlaying}
            onChangeEq={(eq) => updateSettings({ eq })}
          />
        );
      case 'spotify':
      case 'soundcloud':
        return (
          <StreamingHubModule
            liquidGlass={settings.liquidGlass}
            initialPlatform={target === 'soundcloud' ? 'soundcloud' : 'spotify'}
            isOnline={isOnline}
            internalVolume={settings.muted ? 0 : Math.min(1, settings.volume)}
            progressBarAnimated={settings.progressBarAnimated}
            progressBarStyle={settings.progressBarStyle}
            progressBarTip={effectiveProgressBarTip}
            onPauseLocalAudio={() => audioEngine.pause()}
          />
        );
      case 'radio':
        return (
          <WebRadioModule
            liquidGlass={settings.liquidGlass}
            christmasMode={effectiveChristmasMode}
            isOnline={isOnline}
            volume={settings.volume}
            muted={settings.muted}
            onChangeVolume={(vol) => updateSettings({ volume: vol, muted: vol === 0 })}
            onToggleMute={() => updateSettings({ muted: !settings.muted })}
            onPauseMainAudio={() => audioEngine.pause()}
          />
        );
      case 'recorder':
        return (
          <VoiceRecorderModule
            liquidGlass={settings.liquidGlass}
            internalVolume={settings.muted ? 0 : Math.min(1, settings.volume)}
            onPauseMainAudio={() => audioEngine.pause()}
          />
        );
      case 'bluetooth':
        return (
          <BluetoothModule
            liquidGlass={settings.liquidGlass}
            devices={btDevices}
            autoConnect={settings.autoConnectBluetooth}
            onUpdateDevices={(next) => {
              setBtDevices(next);
              storage.saveBluetoothDevices(next);
            }}
            onToggleAutoConnect={() =>
              updateSettings({ autoConnectBluetooth: !settings.autoConnectBluetooth })
            }
          />
        );
      case 'camera':
        return (
          <CameraModule
            liquidGlass={settings.liquidGlass}
            latestThumb={galleryItems[0]}
            onCaptureItem={handleCaptureGalleryItem}
            onOpenGallery={() => setActiveModule('gallery')}
          />
        );
      case 'gallery':
        return (
          <GalleryModule
            liquidGlass={settings.liquidGlass}
            items={galleryItems}
            onToggleFavorite={handleToggleGalleryFavorite}
            onDeleteItem={handleDeleteGalleryItem}
            onImportMedia={handleCaptureGalleryItem}
            onOpenCamera={() => setActiveModule('camera')}
          />
        );
      case 'clock':
        return <ClockTimerModule liquidGlass={settings.liquidGlass} />;
      case 'notes':
        return <NotesModule liquidGlass={settings.liquidGlass} />;
      case 'calculator':
        return <CalculatorModule liquidGlass={settings.liquidGlass} />;
      case 'calendar':
        return (
          <CalendarModule
            liquidGlass={settings.liquidGlass}
            events={events}
            onSaveEvents={(next) => {
              setEvents(next);
              storage.saveEvents(next);
            }}
          />
        );
      case 'compass':
        return <CompassTorchModule liquidGlass={settings.liquidGlass} />;
      case 'video':
        return (
          <LocalVideoModule
            liquidGlass={settings.liquidGlass}
            internalVolume={settings.volume}
            internalMuted={settings.muted}
            onChangeInternalVolume={(v) => updateSettings({ volume: v, muted: v === 0 })}
            onToggleInternalMute={() => updateSettings({ muted: !settings.muted })}
          />
        );
      case 'carmode':
        return (
          <CarModeModule
            track={activeTrack}
            isPlaying={playback.isPlaying}
            timeStr={timeStr}
            batteryLevel={batteryLevel}
            isCharging={isCharging}
            internalVolume={settings.volume}
            onTogglePlay={handleTogglePlay}
            onPrev={handlePrevTrack}
            onNext={handleNextTrack}
            onChangeInternalVolume={(v) => updateSettings({ volume: v, muted: v === 0 })}
            onExit={() => setActiveModule('home')}
          />
        );
      case 'cutter':
        return (
          <AudioCutterModule
            liquidGlass={settings.liquidGlass}
            tracks={tracks}
            activeTrack={activeTrack}
          />
        );
      case 'wifi':
        return (
          <WifiTransferModule
            liquidGlass={settings.liquidGlass}
            existingTracks={tracks}
            onImportTracks={(newTracks, folderName) => {
              const folder: MusicFolder = {
                id: `wifi-${Date.now()}`,
                name: folderName || 'Transferencia Wi-Fi',
                pathLabel: 'Wi-Fi Local',
                trackCount: newTracks.length,
                addedAt: Date.now(),
              };
              handleMergeSyncedTracks(newTracks, [folder], false);
            }}
          />
        );
      case 'diagnostics':
        return (
          <DiagnosticsModule
            liquidGlass={settings.liquidGlass}
            tracks={tracks}
            isOnline={isOnline}
            batteryLevel={batteryLevel}
            isCharging={isCharging}
            onBackupRestored={handleBackupRestored}
          />
        );
      case 'studio':
        return (
          <MusicStudioModule
            liquidGlass={settings.liquidGlass}
            internalVolume={settings.muted ? 0 : Math.min(1, settings.volume)}
            onNavigate={setActiveModule}
          />
        );
      case 'discover':
        return (
          <DiscoverModule
            liquidGlass={settings.liquidGlass}
            activeTrack={activeTrack}
            onNavigate={setActiveModule}
          />
        );
      case 'podcasts':
        return (
          <PodcastsModule
            liquidGlass={settings.liquidGlass}
            internalVolume={settings.muted ? 0 : Math.min(1, settings.volume)}
            internalMuted={settings.muted}
            onPauseMainAudio={() => audioEngine.pause()}
          />
        );
      case 'prismalabs':
        return (
          <PrismaLabsModule
            liquidGlass={settings.liquidGlass}
            tracks={tracks}
            activeTrack={activeTrack}
            isPlaying={playback.isPlaying}
            eq={settings.eq}
            onChangeEq={(eq) => updateSettings({ eq })}
            onSelectTrack={(t, autoPlay = true) => handleSelectTrack(t, autoPlay)}
          />
        );
      case 'stats':
        return (
          <StatsSocialModule
            liquidGlass={settings.liquidGlass}
            tracks={tracks}
            playlists={playlists}
            activeTrack={activeTrack}
          />
        );
      case 'settings':
        return (
          <SettingsModule
            settings={{
              ...settings,
              christmasMode: effectiveChristmasMode,
              progressBarTip: effectiveProgressBarTip,
            }}
            folders={folders}
            connectedBt={connectedBt}
            trackCount={tracks.length}
            galleryCount={galleryItems.length}
            isFullscreen={isFullscreen}
            isPlaying={playback.isPlaying}
            christmasSeasonActive={inChristmasSeason}
            onChristmasLockedAttempt={showChristmasLockedNotice}
            onUpdateSettings={updateSettings}
            onToggleFullscreen={() => toggleFullscreen()}
            onNavigate={setActiveModule}
            onClearLocalMedia={handleClearLocalMedia}
            onOpenPinSetup={() => setPinModalMode('setup')}
            onDisablePin={() => {
              updateSettings({ appsPinEnabled: false, appsPinHash: '' });
              setAppsUnlocked(false);
            }}
          />
        );
      default:
        return null;
    }
  };

  const volPercent = settings.muted ? 0 : Math.round(settings.volume * 100);
  const isStandaloneSubApp =
    activeModule !== 'home' &&
    activeModule !== 'launcher' &&
    activeModule !== 'clickwheel';

  const isCarMode = activeModule === 'carmode';
  const rootStyle = {
    '--aurora-primary-rgb': effectivePalette.primaryRgb,
    '--aurora-secondary-rgb': effectivePalette.secondaryRgb,
    '--aurora-accent-rgb': effectivePalette.accentRgb,
  } as React.CSSProperties;

  return (
    <div
      style={rootStyle}
      className={`relative flex min-h-dvh w-full flex-col overflow-hidden text-slate-100 ${
        effectiveChristmasMode ? 'christmas-theme-active bg-transparent' : 'bg-[#08060a]'
      } ${settings.powerSaver ? 'power-saver-mode' : ''} ${
        settings.themeMode === 'light'
          ? 'theme-light-glass'
          : settings.themeMode === 'walkman'
          ? 'theme-walkman-mode'
          : settings.themeMode === 'futuristic'
          ? 'theme-futuristic-mode'
          : ''
      } ${settings.largeText ? 'large-text-mode' : ''} ${
        settings.highContrast ? 'high-contrast-mode' : ''
      }`}
    >
      <AudioWaveBackground
        liquidGlass={settings.liquidGlass}
        christmasMode={effectiveChristmasMode}
        isPlaying={playback.isPlaying}
        palette={effectivePalette}
        powerSaver={settings.powerSaver}
      />

      {/* Christmas Mode Scenery (only Dec 1 – Dec 25 inclusive) */}
      {effectiveChristmasMode && !isCarMode && (
        <div className="anim-backdrop-enter pointer-events-none fixed inset-0 z-0">
          <ChristmasVillageScene />
          <ChristmasGarlandLights />
          <ChristmasSnowCanvas />
        </div>
      )}

      {/* Floating Liquid Glass Top Capsule Bar */}
      {!isCarMode && (
        <FloatingTopBar
          activeModule={activeModule}
          liquidGlass={settings.liquidGlass}
          christmasMode={effectiveChristmasMode}
          christmasSeasonActive={inChristmasSeason}
          isOnline={isOnline}
          batteryLevel={batteryLevel}
          isCharging={isCharging}
          connectedBt={connectedBt}
          isFullscreen={isFullscreen}
          internalVolume={settings.volume}
          internalMuted={settings.muted}
          searchQuery={topSearchQuery}
          canGoBack={navIndex > 0}
          canGoForward={navIndex < navHistory.length - 1}
          onGoBack={handleGoBack}
          onGoForward={handleGoForward}
          onSearchChange={handleTopSearchChange}
          onNavigate={(mod) => {
            if (mod === 'library') setLibraryCategory(null);
            setActiveModule(mod);
          }}
          onChangeInternalVolume={(v) => updateSettings({ volume: v, muted: v === 0 })}
          onToggleInternalMute={() => updateSettings({ muted: !settings.muted })}
          onToggleChristmas={toggleChristmasMode}
          onToggleLiquidGlass={() => updateSettings({ liquidGlass: !settings.liquidGlass })}
          onToggleFullscreen={() => void toggleFullscreen()}
          onOpenAmbientClock={() => setAmbientOpen(true)}
          onOpenQueue={() => setQueueOpen(true)}
        />
      )}

      {/* Christmas Season Locked Floating Notice */}
      {christmasNotice && (
        <div
          role="alert"
          aria-live="assertive"
          className="anim-popover-enter fixed top-20 left-1/2 z-[60] flex w-[min(92vw,420px)] -translate-x-1/2 items-start gap-2.5 rounded-2xl border border-amber-300/40 bg-[#1a1410]/92 px-3.5 py-3 text-xs text-amber-100 shadow-[0_14px_38px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
        >
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <p className="min-w-0 flex-1 leading-snug">{christmasNotice}</p>
          <button
            type="button"
            onClick={() => setChristmasNotice(null)}
            aria-label="Cerrar aviso de temporada navideña"
            className="press-spring shrink-0 rounded-lg p-1 text-amber-200/80 hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Internal App Volume Floating HUD */}
      {volumeHudVisible && (
        <div
          role="status"
          aria-live="polite"
          className={`anim-popover-enter fixed top-20 left-1/2 z-50 flex w-64 -translate-x-1/2 items-center gap-3 rounded-2xl px-4 py-2.5 shadow-xl ${
            settings.liquidGlass ? 'liquid-glass-bottom-dock' : 'flat-surface'
          }`}
        >
          {settings.muted || settings.volume === 0 ? (
            <VolumeX className="h-4 w-4 shrink-0 text-rose-300" />
          ) : (
            <Volume2 className="h-4 w-4 shrink-0 text-white" />
          )}
          <div className="flex-1">
            <div className="flex items-center justify-between text-[11px] text-white/90">
              <span>Vol. interno PrismaTune</span>
              <span className="font-mono-tabular font-semibold">{volPercent}%</span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/18">
              <div
                className="h-full rounded-full bg-white transition-[width] duration-150 ease-out"
                style={{ width: `${Math.min(100, (volPercent / 125) * 100)}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Offline Banner */}
      {!isOnline && (
        <div className="anim-popover-enter fixed top-[68px] left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full border border-amber-400/35 bg-amber-950/65 px-4 py-1 text-[11px] font-medium text-amber-200 backdrop-blur-xl">
          <WifiOff className="h-3.5 w-3.5" />
          <span>Sin conexión · Música local y utilidades activas</span>
        </div>
      )}

      {/* Main Dynamic Canvas */}
      <main
        className={`relative z-10 flex w-full flex-1 flex-col pt-16 sm:pt-20 ${
          effectiveChristmasMode ? 'pt-18 sm:pt-22' : ''
        }`}
      >
        {/* Audio Error Toast (non-intrusive floating pill) */}
        {playback.error && activeModule !== 'music' && (
          <div
            role="alert"
            className="anim-popover-enter mx-auto mt-2 mb-1 flex w-[min(94vw,640px)] items-center justify-between gap-2 rounded-2xl border border-amber-400/40 bg-amber-950/55 px-3.5 py-2.5 text-xs text-amber-100 backdrop-blur-xl"
          >
            <span className="min-w-0 flex-1 leading-snug">{playback.error}</span>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveModule('music')}
                className="press-spring rounded-full bg-white/20 px-3 py-1 font-semibold text-white hover:bg-white/30"
              >
                Archivos
              </button>
              <button
                type="button"
                onClick={() => audioEngine.clearError()}
                aria-label="Cerrar aviso de audio"
                className="press-spring rounded-full p-1 text-amber-200 hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        <div
          key={`${activeModule}-${activeModule === 'library' ? libraryCategory || 'root' : 'view'}`}
          className="anim-module-enter flex flex-1 flex-col"
        >
          {activeModule === 'home' ? (
            /* MAIN COVER FLOW / BLACK HOLE MUSIC STAGE */
            <CoverFlowStage
              tracks={tracks}
              activeTrack={activeTrack}
              isPlaying={playback.isPlaying}
              isAudioLoading={playback.isLoading}
              liquidGlass={settings.liquidGlass}
              christmasMode={effectiveChristmasMode}
              timeStr={timeStr}
              dateStr={dateStr}
              searchQuery={topSearchQuery}
              hapticsEnabled={settings.hapticsEnabled}
              onSelectTrack={(t, autoPlay = true) => handleSelectTrack(t, autoPlay)}
              onPreviewTrack={setPreviewTrack}
              onTogglePlay={handleTogglePlay}
              onNavigate={(mod) => {
                if (mod === 'library') setLibraryCategory(null);
                setActiveModule(mod);
              }}
              onOpenQueue={() => setQueueOpen(true)}
              onOpenEqQuick={() => setActiveModule('eq3d')}
              onOpenAmbientClock={() => setAmbientOpen(true)}
            />
          ) : activeModule === 'launcher' ? (
            /* HIDDEN 3D COVER FLOW APPLICATIONS SECTION */
            renderRightOrMobileModule('launcher')
          ) : activeModule === 'clickwheel' ? (
            /* CLASSIC PRISMATUNE CLICK WHEEL CONSOLE (Preserved 100%) */
            <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-between px-3 pt-1 pb-32 sm:pb-28">
              <div
                className={`relative overflow-hidden rounded-[34px] p-2 ${
                  settings.liquidGlass ? 'glass-surface' : 'flat-surface'
                } ${effectiveChristmasMode ? 'christmas-shell-frost' : ''}`}
              >
                {effectiveChristmasMode && <SnowCap />}
                <div className="mb-1 flex items-center justify-between px-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveModule('home')}
                    className="press-spring flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-xs font-semibold text-white hover:bg-white/22"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Cover Flow</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModule('launcher')}
                    className="press-spring rounded-full bg-white/12 px-3 py-1 text-xs font-semibold text-white/85 hover:bg-white/22"
                  >
                    Apps
                  </button>
                </div>
                <HomePlayerScreen
                  liquidGlass={settings.liquidGlass}
                  christmasMode={effectiveChristmasMode}
                  track={activeTrack}
                  isPlaying={playback.isPlaying}
                  isAudioLoading={playback.isLoading}
                  audioError={playback.error}
                  canSkip={tracks.length > 1}
                  currentTime={playback.currentTime}
                  duration={playback.duration}
                  internalVolume={settings.volume}
                  internalMuted={settings.muted}
                  connectedBt={connectedBt}
                  progressBarAnimated={settings.progressBarAnimated}
                  progressBarStyle={settings.progressBarStyle}
                  progressBarTip={effectiveProgressBarTip}
                  christmasSeasonActive={inChristmasSeason}
                  onChristmasLockedAttempt={showChristmasLockedNotice}
                  onToggleProgressBarAnimated={(progressBarAnimated) =>
                    updateSettings({ progressBarAnimated })
                  }
                  onChangeProgressBarStyle={(progressBarStyle) =>
                    updateSettings({ progressBarStyle })
                  }
                  onChangeProgressBarTip={(progressBarTip) =>
                    updateSettings({ progressBarTip })
                  }
                  onSeek={(sec) => audioEngine.seek(sec)}
                  onTogglePlay={handleTogglePlay}
                  onNextTrack={handleNextTrack}
                  onClearAudioError={() => audioEngine.clearError()}
                  onChangeInternalVolume={(v) => updateSettings({ volume: v, muted: v === 0 })}
                  onToggleInternalMute={() => updateSettings({ muted: !settings.muted })}
                  onNavigate={setActiveModule}
                />
                <div className="flex flex-col items-center justify-center pt-1 pb-3">
                  <CrimsonClickWheel
                    liquidGlass={settings.liquidGlass}
                    christmasMode={effectiveChristmasMode}
                    isPlaying={playback.isPlaying}
                    volume={settings.volume}
                    muted={settings.muted}
                    onMenu={handleMenuWheel}
                    onPrev={handlePrevTrack}
                    onNext={handleNextTrack}
                    onPlayPause={handleTogglePlay}
                    onCenterClick={handleCenterWheel}
                    onVolumeChange={(v) => updateSettings({ volume: v, muted: v === 0 })}
                    onWheelTick={() => audioEngine.playWheelTick(settings.wheelSounds)}
                  />
                </div>
              </div>
            </div>
          ) : (
            /* FLOATING LIQUID GLASS WORKSPACE PANEL FOR ALL INTEGRATED MODULES */
            <div className="mx-auto flex w-full max-w-[1060px] flex-1 flex-col px-3 pt-1 pb-32 sm:px-5 sm:pb-28">
              <div
                className={`relative flex flex-1 flex-col overflow-hidden rounded-[30px] ${
                  effectiveChristmasMode
                    ? 'christmas-shell-frost border border-sky-200/35 bg-[#071525]/58 backdrop-blur-2xl'
                    : settings.liquidGlass
                    ? 'border border-white/22 bg-black/48 shadow-[0_26px_64px_-16px_rgba(0,0,0,0.7)] backdrop-blur-3xl'
                    : 'border border-white/12 bg-[#0d1016]/94'
                }`}
              >
                {effectiveChristmasMode && <SnowCap className="opacity-95" />}
                {isStandaloneSubApp && (
                  <div className="flex h-11 shrink-0 items-center justify-between border-b border-white/12 bg-white/[0.04] px-4">
                    <button
                      type="button"
                      onClick={() => setActiveModule('launcher')}
                      className="press-spring flex items-center gap-1.5 text-xs font-semibold text-white/90 hover:text-white"
                    >
                      <ArrowLeft className="h-4 w-4" />
                      <span>Aplicaciones</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveModule('home')}
                      className="press-spring text-xs font-medium text-white/70 hover:text-white"
                    >
                      Volver a Cover Flow
                    </button>
                  </div>
                )}
                <div className="prismatune-scroll flex flex-1 flex-col overflow-y-auto">
                  {renderRightOrMobileModule(activeModule)}
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* FLOATING TRANSLUCENT BOTTOM PILL PLAYER DOCK */}
      {!isCarMode && (
        <FloatingPlayerDock
          liquidGlass={settings.liquidGlass}
          christmasMode={effectiveChristmasMode}
          christmasSeasonActive={inChristmasSeason}
          activeTrack={activeTrack}
          isPlaying={playback.isPlaying}
          currentTime={playback.currentTime}
          duration={playback.duration}
          internalVolume={settings.volume}
          internalMuted={settings.muted}
          eq={settings.eq}
          progressBarAnimated={settings.progressBarAnimated}
          progressBarStyle={settings.progressBarStyle}
          progressBarTip={effectiveProgressBarTip}
          sleepTimerRemainingSec={playback.sleepTimer?.remainingSec || 0}
          onTogglePlay={handleTogglePlay}
          onPrevTrack={handlePrevTrack}
          onNextTrack={handleNextTrack}
          onSeek={(sec) => audioEngine.seek(sec)}
          onChangeInternalVolume={(v) => updateSettings({ volume: v, muted: v === 0 })}
          onToggleInternalMute={() => updateSettings({ muted: !settings.muted })}
          onChangeEq={(eq) => updateSettings({ eq })}
          onToggleProgressBarAnimated={(progressBarAnimated) =>
            updateSettings({ progressBarAnimated })
          }
          onChangeProgressBarStyle={(progressBarStyle) => updateSettings({ progressBarStyle })}
          onChangeProgressBarTip={(progressBarTip) => updateSettings({ progressBarTip })}
          onChristmasLockedAttempt={showChristmasLockedNotice}
          onOpenNowPlaying={() => setActiveModule('home')}
          onOpenLibrary={() => {
            setLibraryCategory(null);
            setActiveModule('library');
          }}
          onOpenFullEq={() => setActiveModule('eq3d')}
          onToggleFavoriteActive={
            activeTrack ? () => handleToggleFavoriteTrack(activeTrack.id) : undefined
          }
          onOpenQueue={() => setQueueOpen(true)}
          onOpenLyrics={() => setLyricsOpen(true)}
        />
      )}

      {/* SMART QUEUE & SLEEP TIMER MODAL */}
      <SmartQueueSheet
        open={queueOpen}
        liquidGlass={settings.liquidGlass}
        queueTracks={queueTracks}
        activeTrackId={activeTrack?.id || null}
        isPlaying={playback.isPlaying}
        shuffle={settings.shuffle}
        repeatMode={settings.repeatMode}
        sleepTimer={playback.sleepTimer}
        onClose={() => setQueueOpen(false)}
        onSelectTrack={(t, autoPlay = true) => handleSelectTrack(t, autoPlay)}
        onMoveTrack={handleMoveQueueTrack}
        onRemoveTrack={handleRemoveQueueTrack}
        onClearQueue={handleClearQueue}
        onSaveAsPlaylist={handleSaveQueueAsPlaylist}
        onToggleShuffle={() => updateSettings({ shuffle: !settings.shuffle })}
        onCycleRepeat={() =>
          updateSettings({
            repeatMode:
              settings.repeatMode === 'off'
                ? 'all'
                : settings.repeatMode === 'all'
                ? 'one'
                : 'off',
          })
        }
        onStartSleepTimer={(minutes) => audioEngine.startSleepTimer(minutes)}
        onCancelSleepTimer={() => audioEngine.cancelSleepTimer()}
      />

      {/* SYNCED .LRC LYRICS MODAL */}
      <LyricsSheet
        open={lyricsOpen}
        liquidGlass={settings.liquidGlass}
        track={activeTrack}
        currentTime={playback.currentTime}
        onSeek={(sec) => audioEngine.seek(sec)}
        onClose={() => setLyricsOpen(false)}
      />

      {/* FULLSCREEN AMBIENT CLOCK & LIVE SPECTRUM VISUALIZER */}
      <AmbientVisualizerModal
        open={ambientOpen}
        timeStr={timeStr}
        dateStr={dateStr}
        track={activeTrack}
        isPlaying={playback.isPlaying}
        palette={effectivePalette}
        batteryLevel={batteryLevel}
        isCharging={isCharging}
        initialMode={settings.visualizerMode || 'spectrum'}
        onChangeMode={(visualizerMode) => updateSettings({ visualizerMode })}
        onClose={() => setAmbientOpen(false)}
        onTogglePlay={handleTogglePlay}
        onPrev={handlePrevTrack}
        onNext={handleNextTrack}
      />

      {/* SHA-256 PIN LOCK FOR APPS SECTION */}
      <PinLockModal
        open={pinModalMode !== null}
        mode={pinModalMode || 'unlock'}
        expectedHash={settings.appsPinHash || ''}
        title={
          pinModalMode === 'setup'
            ? 'Configurar PIN de Aplicaciones'
            : 'Sección de Aplicaciones Protegida'
        }
        subtitle={
          pinModalMode === 'setup'
            ? 'Crea un PIN de 4 dígitos para proteger tus apps'
            : 'Ingresa tu PIN de 4 dígitos para continuar'
        }
        onSuccess={(newHash) => {
          if (pinModalMode === 'setup' && newHash) {
            updateSettings({ appsPinEnabled: true, appsPinHash: newHash });
            setAppsUnlocked(true);
            setPinModalMode(null);
          } else {
            setAppsUnlocked(true);
            setPinModalMode(null);
            if (pendingLauncherNav) {
              setPendingLauncherNav(false);
              pushNavModule('launcher');
            }
          }
        }}
        onCancel={() => {
          setPinModalMode(null);
          setPendingLauncherNav(false);
        }}
      />

      {/* TRACK TAG & SQUARE COVER EDITOR */}
      <TagEditorModal
        open={editingTrack !== null}
        liquidGlass={settings.liquidGlass}
        track={editingTrack}
        onSave={handleUpdateTrack}
        onClose={() => setEditingTrack(null)}
      />
    </div>
  );
}
