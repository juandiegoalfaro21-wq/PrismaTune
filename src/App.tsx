import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  FolderPlus,
  Grid,
  Home,
  Lock,
  Maximize2,
  MoreHorizontal,
  Search,
  Sliders,
  Snowflake,
  Sparkles,
  TreePine,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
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
import { CrimsonClickWheel } from './components/CrimsonClickWheel';
import { Equalizer3D } from './components/Equalizer3D';
import { FloatingDockTabId, FloatingPlayerDock } from './components/FloatingPlayerDock';
import { HomePlayerScreen } from './components/HomePlayerScreen';
import { StatusBar } from './components/StatusBar';
import { BluetoothModule } from './components/modules/BluetoothModule';
import { CalculatorModule } from './components/modules/CalculatorModule';
import { CalendarModule } from './components/modules/CalendarModule';
import { CameraModule } from './components/modules/CameraModule';
import { ClockTimerModule } from './components/modules/ClockTimerModule';
import { CompassTorchModule } from './components/modules/CompassTorchModule';
import { GalleryModule } from './components/modules/GalleryModule';
import { LocalMusicModule } from './components/modules/LocalMusicModule';
import { NotesModule } from './components/modules/NotesModule';
import { SettingsModule } from './components/modules/SettingsModule';
import { StreamingHubModule } from './components/modules/StreamingHubModule';
import { VoiceRecorderModule } from './components/modules/VoiceRecorderModule';
import { WebRadioModule } from './components/modules/WebRadioModule';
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

  const [activeModule, setActiveModule] = useState<AppModuleId>('library');
  const [libraryCategory, setLibraryCategory] = useState<LibraryCategoryId | null>(null);
  const [topSearchOpen, setTopSearchOpen] = useState(false);
  const [topSearchQuery, setTopSearchQuery] = useState('');
  const [topMenuOpen, setTopMenuOpen] = useState(false);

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

  const returnHome = useCallback(() => {
    setActiveModule('library');
    setLibraryCategory(null);
  }, []);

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

  const { timeStr, isOnline, batteryLevel, isCharging, isFullscreen, toggleFullscreen } =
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
    audioEngine.loadTrack(initialTrack, false);

    mediaDB
      .getAllTracks()
      .then((dbTracks) => {
        setTracks((prev) => {
          if (dbTracks.length === 0 && prev.length === 0) return prev;
          const next = deduplicateTracks([...prev, ...dbTracks], activeTrackId).sort(
            (a, b) => b.addedAt - a.addedAt
          );
          tracksRef.current = next;
          if (next.length !== prev.length || next.length !== dbTracks.length) {
            storage.saveTracks(next);
          }
          const active =
            (activeTrackId ? next.find((t) => t.id === activeTrackId) : null) || next[0] || null;
          if (active && !audioEngine.getState().track) {
            void audioEngine.loadTrack(active, false);
          }
          return next;
        });
      })
      .catch(() => {});

    const runAutoLibrarySync = async () => {
      try {
        const currentTracks = await mediaDB.getAllTracks().catch(() => storage.getTracks());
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
  }, [activeTrack]);

  const handleNextTrack = useCallback(() => {
    if (tracks.length === 0) return;
    if (!activeTrack) {
      handleSelectTrack(tracks[0], true);
      return;
    }
    if (settings.shuffle && tracks.length > 1) {
      const candidates = tracks.filter((t) => t.id !== activeTrack.id);
      const next = candidates[Math.floor(Math.random() * candidates.length)];
      handleSelectTrack(next, true);
      return;
    }
    const idx = tracks.findIndex((t) => t.id === activeTrack.id);
    const nextIdx = idx >= 0 ? (idx + 1) % tracks.length : 0;
    handleSelectTrack(tracks[nextIdx], true);
  }, [tracks, settings.shuffle, activeTrack, handleSelectTrack]);

  const handlePrevTrack = useCallback(() => {
    if (tracks.length === 0) return;
    if (!activeTrack) {
      handleSelectTrack(tracks[0], true);
      return;
    }
    if (tracks.length === 1) {
      handleSelectTrack(tracks[0], true);
      return;
    }
    const idx = tracks.findIndex((t) => t.id === activeTrack.id);
    const prevIdx = idx >= 0 ? (idx - 1 + tracks.length) % tracks.length : 0;
    handleSelectTrack(tracks[prevIdx], true);
  }, [tracks, activeTrack, handleSelectTrack]);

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
        audioEngine.play();
      } else if (settings.repeatMode === 'all') {
        handleNextTrack();
      }
    });
  }, [settings.repeatMode, handleNextTrack]);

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
    const nextTracks = tracks.filter((t) => t.folderId !== folderId);
    const nextFolders = folders.filter((f) => f.id !== folderId);
    tracksRef.current = nextTracks;
    setTracks(nextTracks);
    setFolders(nextFolders);
    storage.saveTracks(nextTracks);
    storage.saveFolders(nextFolders);
    if (activeTrack && toRemove.some((t) => t.id === activeTrack.id)) {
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

  const handleSelectDockTab = (tab: FloatingDockTabId) => {
    setTopMenuOpen(false);
    switch (tab) {
      case 'lists':
        setActiveModule('library');
        setLibraryCategory('playlists');
        break;
      case 'library':
        setActiveModule('library');
        setLibraryCategory(null);
        break;
      case 'connect':
        setActiveModule('connect');
        break;
      case 'files':
        setActiveModule('music');
        break;
      case 'settings':
        setActiveModule('settings');
        break;
    }
  };

  const activeDockTab: FloatingDockTabId =
    activeModule === 'library' && libraryCategory === 'playlists'
      ? 'lists'
      : activeModule === 'connect' ||
        activeModule === 'radio' ||
        activeModule === 'bluetooth' ||
        activeModule === 'spotify' ||
        activeModule === 'soundcloud'
      ? 'connect'
      : activeModule === 'music'
      ? 'files'
      : activeModule === 'settings'
      ? 'settings'
      : 'library';

  const topSegmentedActive: 'library' | 'music' | 'apps' =
    activeModule === 'launcher'
      ? 'apps'
      : activeModule === 'home' || activeModule === 'music' || activeModule === 'eq3d'
      ? 'music'
      : 'library';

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
            globalQuery={topSearchOpen ? topSearchQuery : ''}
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
            trackCount={tracks.length}
            galleryCount={galleryItems.length}
            eventCount={events.length}
            notesCount={storage.getNotes().length}
            connectedBt={connectedBt}
            launcherLock={settings.launcherLock}
            customApps={customApps}
            onAddCustomApp={handleAddCustomApp}
            onRemoveCustomApp={handleRemoveCustomApp}
            onSelectApp={(id) => {
              if (id === 'library') {
                setLibraryCategory(null);
              }
              setActiveModule(id);
            }}
            onToggleChristmas={toggleChristmasMode}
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
          <div className="flex flex-1 flex-col gap-3 px-4 py-3">
            <div>
              <h2 className="font-display text-xl font-semibold text-white">
                Estudio Ecualizador 3D
              </h2>
              <p className="text-xs text-slate-400">
                Ajusta las 5 bandas, ganancia y sonido espacial 3D en tiempo real
              </p>
            </div>
            <Equalizer3D
              liquidGlass={settings.liquidGlass}
              christmasMode={effectiveChristmasMode}
              eq={settings.eq}
              isPlaying={playback.isPlaying}
              onChangeEq={(eq) => updateSettings({ eq })}
            />
          </div>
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
          />
        );
      default:
        return null;
    }
  };

  const volPercent = settings.muted ? 0 : Math.round(settings.volume * 100);
  const isStandaloneSubApp =
    activeModule !== 'home' &&
    activeModule !== 'library' &&
    activeModule !== 'connect' &&
    activeModule !== 'launcher' &&
    activeModule !== 'music' &&
    activeModule !== 'settings';

  return (
    <div
      className={`relative flex min-h-dvh w-full flex-col overflow-hidden text-slate-100 ${
        effectiveChristmasMode ? 'christmas-theme-active bg-transparent' : 'ios-oled-bg'
      }`}
    >
      <AudioWaveBackground
        liquidGlass={settings.liquidGlass}
        christmasMode={effectiveChristmasMode}
        isPlaying={playback.isPlaying}
      />

      {/* Christmas Mode Scenery */}
      {effectiveChristmasMode && (
        <div className="anim-backdrop-enter pointer-events-none fixed inset-0 z-0">
          <ChristmasVillageScene />
          <ChristmasGarlandLights />
          <ChristmasSnowCanvas />
        </div>
      )}

      {/* Top System Status Bar */}
      <StatusBar
        timeStr={timeStr}
        isOnline={isOnline}
        batteryLevel={batteryLevel}
        isCharging={isCharging}
        connectedBt={connectedBt}
        activeModule={activeModule}
        liquidGlass={settings.liquidGlass}
        christmasMode={effectiveChristmasMode}
        christmasSeasonActive={inChristmasSeason}
        isFullscreen={isFullscreen}
        internalVolume={settings.volume}
        internalMuted={settings.muted}
        onChangeInternalVolume={(v) => updateSettings({ volume: v, muted: v === 0 })}
        onToggleInternalMute={() => updateSettings({ muted: !settings.muted })}
        onToggleChristmas={toggleChristmasMode}
        onGoHome={() => {
          setActiveModule('library');
          setLibraryCategory(null);
        }}
        onOpenBluetooth={() => setActiveModule('bluetooth')}
        onToggleFullscreen={() => toggleFullscreen()}
      />

      {/* Christmas Season Locked Floating Notice */}
      {christmasNotice && (
        <div
          role="alert"
          aria-live="assertive"
          className="anim-popover-enter fixed top-14 left-1/2 z-[60] flex w-[min(92vw,420px)] -translate-x-1/2 items-start gap-2.5 rounded-2xl border border-amber-300/40 bg-[#1a1410]/92 px-3.5 py-3 text-xs text-amber-100 shadow-[0_14px_38px_rgba(0,0,0,0.65)] backdrop-blur-2xl"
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
          className={`anim-popover-enter fixed top-12 left-1/2 z-50 flex w-64 -translate-x-1/2 items-center gap-3 rounded-2xl px-4 py-2.5 shadow-xl ${
            settings.liquidGlass ? 'glass-surface' : 'flat-surface'
          }`}
        >
          {settings.muted || settings.volume === 0 ? (
            <VolumeX className="h-4 w-4 shrink-0 text-rose-400" />
          ) : (
            <Volume2 className="h-4 w-4 shrink-0 text-[#ff2d55]" />
          )}
          <div className="flex-1">
            <div className="flex items-center justify-between text-[11px] text-slate-200">
              <span>Vol. interno PrismaTune</span>
              <span className="font-mono-tabular font-semibold">{volPercent}%</span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-[#ff2d55] transition-[width] duration-150 ease-out"
                style={{ width: `${Math.min(100, (volPercent / 125) * 100)}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Offline Banner */}
      {!isOnline && (
        <div className="anim-popover-enter relative z-20 flex items-center justify-center gap-2 border-b border-amber-500/30 bg-amber-500/15 px-4 py-1 text-xs font-medium text-amber-200">
          <WifiOff className="h-3.5 w-3.5" />
          <span>Modo sin conexión · Música local y utilidades disponibles</span>
        </div>
      )}

      {/* Main Responsive Shell */}
      <main
        className={`relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col lg:flex-row lg:gap-5 lg:p-4 ${
          effectiveChristmasMode ? 'pt-5 lg:pt-7' : ''
        }`}
      >
        {/* LEFT COLUMN: 4K Console + Click Wheel (Desktop always visible; Mobile when in 'home' Now Playing) */}
        <section
          aria-label="Consola principal PrismaTune"
          className={`relative flex flex-col justify-between ${
            activeModule === 'home' ? 'flex flex-1 pb-36 lg:pb-2' : 'hidden lg:flex'
          } lg:w-[400px] lg:shrink-0 lg:overflow-hidden lg:rounded-[34px] lg:p-2 ${
            settings.liquidGlass ? 'lg:glass-surface' : 'lg:flat-surface'
          } ${
            effectiveChristmasMode
              ? 'christmas-shell-frost bg-[#071525]/45 backdrop-blur-xl lg:bg-transparent'
              : ''
          }`}
        >
          {effectiveChristmasMode && <SnowCap />}
          {activeModule === 'home' && (
            <div className="flex items-center justify-between px-4 pt-2 lg:hidden">
              <button
                type="button"
                onClick={() => setActiveModule('library')}
                className="press-spring ios-glass-pill flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-[#ff2d55]" />
                <span>Biblioteca</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveModule('launcher')}
                className="press-spring ios-glass-pill flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-slate-200"
              >
                <Grid className="h-3.5 w-3.5 text-[#ff2d55]" />
                <span>Apps</span>
              </button>
            </div>
          )}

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
            onChangeProgressBarStyle={(progressBarStyle) => updateSettings({ progressBarStyle })}
            onChangeProgressBarTip={(progressBarTip) => updateSettings({ progressBarTip })}
            onSeek={(sec) => audioEngine.seek(sec)}
            onTogglePlay={handleTogglePlay}
            onNextTrack={handleNextTrack}
            onClearAudioError={() => audioEngine.clearError()}
            onChangeInternalVolume={(v) => updateSettings({ volume: v, muted: v === 0 })}
            onToggleInternalMute={() => updateSettings({ muted: !settings.muted })}
            onNavigate={setActiveModule}
          />

          <div className="flex flex-col items-center justify-center pt-1 pb-4 lg:pb-3">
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
        </section>

        {/* RIGHT / APPLE MUSIC LIQUID GLASS VIEWPORT */}
        <section
          aria-label="Espacio principal PrismaTune"
          className={`relative flex-1 flex-col overflow-hidden ${
            activeModule !== 'home' ? 'flex' : 'hidden lg:flex'
          } lg:rounded-[34px] ${
            effectiveChristmasMode
              ? settings.liquidGlass
                ? 'christmas-shell-frost bg-[#071525]/52 backdrop-blur-xl lg:border lg:border-sky-200/35'
                : 'christmas-shell-frost bg-[#0a1a28]/82 lg:border lg:border-sky-300/30'
              : settings.liquidGlass
              ? 'bg-black/75 lg:border lg:border-white/15 lg:backdrop-blur-2xl'
              : 'bg-[#0b0d12] lg:border lg:border-slate-800'
          }`}
        >
          {effectiveChristmasMode && <SnowCap className="opacity-95" />}

          {/* APPLE MUSIC TOP HEADER: Search Pill | Biblioteca / Música / Apps Segmented Pill | Menu (•••) */}
          <div className="relative z-20 flex shrink-0 flex-col gap-2 px-4 pt-2.5 pb-2">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setTopSearchOpen((v) => !v);
                  if (topSearchOpen) setTopSearchQuery('');
                }}
                aria-label="Buscar en PrismaTune"
                aria-expanded={topSearchOpen}
                className={`press-spring flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                  topSearchOpen
                    ? 'bg-[#ff2d55] text-white shadow-[0_0_18px_rgba(255,45,85,0.5)]'
                    : settings.liquidGlass
                    ? 'ios-glass-pill text-white'
                    : 'border border-slate-700 bg-[#1a1d26] text-white'
                }`}
              >
                <Search className="h-[18px] w-[18px]" />
              </button>

              {/* Center Segmented Capsule: Biblioteca / Música / Apps */}
              <div
                className={`grid flex-1 max-w-[300px] grid-cols-3 items-center rounded-full p-1 ${
                  settings.liquidGlass
                    ? 'ios-glass-capsule'
                    : 'border border-slate-700 bg-[#171a22]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveModule('library');
                    setLibraryCategory(null);
                  }}
                  className={`press-spring min-h-[34px] rounded-full px-2 text-xs font-semibold transition-all ${
                    topSegmentedActive === 'library'
                      ? 'ios-glass-segment-active text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Biblioteca
                </button>
                <button
                  type="button"
                  onClick={() => {
                    // On mobile (<1024px) opens full Now Playing ('home'); on desktop opens LocalMusicModule ('music')
                    const isDesktop =
                      typeof window !== 'undefined' && window.innerWidth >= 1024;
                    setActiveModule(isDesktop ? 'music' : 'home');
                  }}
                  className={`press-spring min-h-[34px] rounded-full px-2 text-xs font-semibold transition-all ${
                    topSegmentedActive === 'music'
                      ? 'ios-glass-segment-active text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Música
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModule('launcher')}
                  className={`press-spring min-h-[34px] rounded-full px-2 text-xs font-semibold transition-all ${
                    topSegmentedActive === 'apps'
                      ? 'ios-glass-segment-active text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Apps
                </button>
              </div>

              {/* Overflow Menu (•••) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setTopMenuOpen((v) => !v)}
                  aria-label="Menú rápido PrismaTune"
                  aria-expanded={topMenuOpen}
                  className={`press-spring flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                    topMenuOpen
                      ? 'bg-[#ff2d55] text-white'
                      : settings.liquidGlass
                      ? 'ios-glass-pill text-white'
                      : 'border border-slate-700 bg-[#1a1d26] text-white'
                  }`}
                >
                  <MoreHorizontal className="h-[18px] w-[18px]" />
                </button>

                {topMenuOpen && (
                  <div
                    className={`anim-popover-enter origin-top-right absolute right-0 top-12 z-50 w-60 rounded-3xl p-2 ${
                      settings.liquidGlass ? 'ios-glass-capsule' : 'flat-surface'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setTopMenuOpen(false);
                        setActiveModule('home');
                      }}
                      className="press-spring flex min-h-[42px] w-full items-center gap-2.5 rounded-2xl px-3 text-left text-xs font-medium text-white hover:bg-white/10"
                    >
                      <Home className="h-4 w-4 text-[#ff2d55]" />
                      <span>Reproductor 3D y Click Wheel</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTopMenuOpen(false);
                        setActiveModule('eq3d');
                      }}
                      className="press-spring flex min-h-[42px] w-full items-center gap-2.5 rounded-2xl px-3 text-left text-xs font-medium text-white hover:bg-white/10"
                    >
                      <Sliders className="h-4 w-4 text-[#ff2d55]" />
                      <span>Ecualizador 3D</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTopMenuOpen(false);
                        setActiveModule('music');
                      }}
                      className="press-spring flex min-h-[42px] w-full items-center gap-2.5 rounded-2xl px-3 text-left text-xs font-medium text-white hover:bg-white/10"
                    >
                      <FolderPlus className="h-4 w-4 text-[#ff2d55]" />
                      <span>Cargar carpetas y archivos</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTopMenuOpen(false);
                        setActiveModule('launcher');
                      }}
                      className="press-spring flex min-h-[42px] w-full items-center gap-2.5 rounded-2xl px-3 text-left text-xs font-medium text-white hover:bg-white/10"
                    >
                      <Grid className="h-4 w-4 text-[#ff2d55]" />
                      <span>Todas las Aplicaciones</span>
                    </button>
                    <div className="my-1 border-t border-white/10" />
                    <button
                      type="button"
                      aria-disabled={!inChristmasSeason || undefined}
                      onClick={() => {
                        toggleChristmasMode();
                        setTopMenuOpen(false);
                      }}
                      className={`press-spring flex min-h-[42px] w-full items-center justify-between rounded-2xl px-3 text-left text-xs font-medium ${
                        !inChristmasSeason
                          ? 'cursor-not-allowed text-slate-400 hover:bg-white/5'
                          : 'text-white hover:bg-white/10'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        {!inChristmasSeason ? (
                          <Lock className="h-4 w-4 text-amber-300/85" />
                        ) : effectiveChristmasMode ? (
                          <TreePine className="h-4 w-4 text-emerald-300" />
                        ) : (
                          <Snowflake className="h-4 w-4 text-sky-300" />
                        )}
                        <span>Modo Navideño</span>
                      </span>
                      <span
                        className={`text-[11px] ${
                          !inChristmasSeason ? 'text-amber-300/85' : 'text-[#ff2d55]'
                        }`}
                      >
                        {!inChristmasSeason ? 'Bloq.' : effectiveChristmasMode ? 'ON' : 'OFF'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        updateSettings({ liquidGlass: !settings.liquidGlass });
                        setTopMenuOpen(false);
                      }}
                      className="press-spring flex min-h-[42px] w-full items-center justify-between rounded-2xl px-3 text-left text-xs font-medium text-white hover:bg-white/10"
                    >
                      <span className="flex items-center gap-2.5">
                        <Sparkles className="h-4 w-4 text-sky-300" />
                        <span>Liquid Glass 4K</span>
                      </span>
                      <span className="text-[11px] text-[#ff2d55]">
                        {settings.liquidGlass ? 'ON' : 'OFF'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void toggleFullscreen();
                        setTopMenuOpen(false);
                      }}
                      className="press-spring flex min-h-[42px] w-full items-center gap-2.5 rounded-2xl px-3 text-left text-xs font-medium text-white hover:bg-white/10"
                    >
                      <Maximize2 className="h-4 w-4 text-slate-300" />
                      <span>{isFullscreen ? 'Salir pantalla completa' : 'Pantalla completa'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Expandable Instant Search Bar */}
            {topSearchOpen && (
              <div
                className={`anim-popover-enter flex items-center gap-2 rounded-2xl border px-3 py-2 backdrop-blur-xl ${
                  effectiveChristmasMode
                    ? 'christmas-shell-frost border-sky-200/35 bg-[#0c2033]/72'
                    : 'border-white/15 bg-white/[0.08]'
                }`}
              >
                <Search className="h-4 w-4 shrink-0 text-[#ff2d55]" />
                <input
                  type="search"
                  autoFocus
                  value={topSearchQuery}
                  onChange={(e) => {
                    setTopSearchQuery(e.target.value);
                    if (activeModule !== 'library') {
                      setActiveModule('library');
                      setLibraryCategory(null);
                    }
                  }}
                  placeholder="Buscar canciones, artistas, álbumes o secciones..."
                  className="w-full bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
                />
                {topSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setTopSearchQuery('')}
                    aria-label="Limpiar búsqueda"
                    className="text-slate-400 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Standalone Utility Sub-app Breadcrumb Bar */}
          {isStandaloneSubApp && (
            <div className="anim-tab-enter flex h-10 shrink-0 items-center justify-between border-y border-white/10 bg-white/[0.03] px-4">
              <button
                type="button"
                onClick={() => setActiveModule('launcher')}
                className="press-spring flex items-center gap-1.5 text-xs font-semibold text-[#ff2d55]"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Aplicaciones</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveModule('library');
                  setLibraryCategory(null);
                }}
                className="press-spring text-xs font-medium text-slate-300 hover:text-white"
              >
                Ir a Biblioteca
              </button>
            </div>
          )}

          {/* SCROLLABLE MODULE BODY */}
          <div className="prismatune-scroll flex flex-1 flex-col overflow-y-auto pb-36 lg:pb-2">
            {playback.error && activeModule !== 'home' && activeModule !== 'music' && (
              <div
                role="alert"
                className="anim-popover-enter mx-4 mt-2 flex items-center justify-between gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2.5 text-xs text-amber-100"
              >
                <span className="min-w-0 flex-1 leading-snug">{playback.error}</span>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveModule('music')}
                    className="press-spring rounded-lg bg-[#ff2d55] px-2.5 py-1 font-semibold text-white"
                  >
                    Archivos
                  </button>
                  <button
                    type="button"
                    onClick={() => audioEngine.clearError()}
                    aria-label="Cerrar aviso de audio"
                    className="press-spring rounded-lg p-1 text-amber-200 hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
            <div
              key={`${activeModule}-${libraryCategory || 'root'}`}
              className="anim-module-enter flex flex-1 flex-col"
            >
              {activeModule === 'home'
                ? renderRightOrMobileModule('library')
                : renderRightOrMobileModule(activeModule)}
            </div>
          </div>

          {/* DESKTOP INTEGRATED FLOATING MINI-PLAYER + 5-TAB DOCK */}
          <div className="hidden lg:block">
            <FloatingPlayerDock
              liquidGlass={settings.liquidGlass}
              christmasMode={effectiveChristmasMode}
              activeDockTab={activeDockTab}
              activeTrack={activeTrack}
              isPlaying={playback.isPlaying}
              currentTime={playback.currentTime}
              duration={playback.duration}
              onSelectDockTab={handleSelectDockTab}
              onOpenNowPlaying={() => setActiveModule('music')}
              onTogglePlay={handleTogglePlay}
              onPrevTrack={handlePrevTrack}
              onNextTrack={handleNextTrack}
              onToggleFavoriteActive={
                activeTrack ? () => handleToggleFavoriteTrack(activeTrack.id) : undefined
              }
            />
          </div>
        </section>
      </main>

      {/* MOBILE FLOATING MINI-PLAYER + 5-TAB LIQUID GLASS DOCK */}
      <div className="lg:hidden">
        <FloatingPlayerDock
          liquidGlass={settings.liquidGlass}
          christmasMode={effectiveChristmasMode}
          activeDockTab={activeDockTab}
          activeTrack={activeTrack}
          isPlaying={playback.isPlaying}
          currentTime={playback.currentTime}
          duration={playback.duration}
          onSelectDockTab={handleSelectDockTab}
          onOpenNowPlaying={() => setActiveModule('home')}
          onTogglePlay={handleTogglePlay}
          onPrevTrack={handlePrevTrack}
          onNextTrack={handleNextTrack}
          onToggleFavoriteActive={
            activeTrack ? () => handleToggleFavoriteTrack(activeTrack.id) : undefined
          }
        />
      </div>
    </div>
  );
}
