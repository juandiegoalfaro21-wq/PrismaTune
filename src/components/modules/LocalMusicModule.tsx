import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Cloud,
  Disc3,
  FileCheck2,
  Folder,
  FolderCheck,
  FolderDown,
  FolderOpen,
  FolderPlus,
  FolderSync,
  HelpCircle,
  ListMusic,
  Pause,
  Play,
  Plus,
  PlusCircle,
  RefreshCw,
  Repeat,
  Repeat1,
  Search,
  ShieldCheck,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Snowflake,
  Trash2,
  Upload,
  Volume2,
  Waves,
  X,
} from 'lucide-react';
import { getAudioFormatLabel } from '../../services/audioFormats';
import {
  ALL_AUDIO_EXTENSIONS,
  AUDIO_FILE_ACCEPT,
  checkStoragePermissionsStatus,
  collectAudioFilesFromDataTransfer,
  collectAudioFilesFromDirectoryHandle,
  collectAudioFilesFromFileList,
  FolderPermissionState,
  importCollectedAudioItems,
  requestStorageAccessAndPersistence,
  scanAndroidNativeMediaStore,
  StoragePermissionStatus,
  verifyAndRescanSavedFolders,
} from '../../services/localLibraryScanner';
import { mediaDB } from '../../services/storage';
import {
  EQConfig,
  MusicFolder,
  Playlist,
  ProgressMotionStyle,
  ProgressTipStyle,
  Track,
} from '../../types/prismatune';
import { SnowCap } from '../ChristmasDecorations';
import { Equalizer3D } from '../Equalizer3D';
import { ProgressStyleSelector } from '../ProgressStyleSelector';
import { PROGRESS_MOTION_OPTIONS, WavyProgressBar } from '../WavyProgressBar';

interface LocalMusicModuleProps {
  liquidGlass: boolean;
  christmasMode?: boolean;
  tracks: Track[];
  folders: MusicFolder[];
  playlists: Playlist[];
  activeTrack: Track | null;
  isPlaying: boolean;
  isAudioLoading: boolean;
  audioError: string | null;
  currentTime: number;
  duration: number;
  internalVolume: number;
  shuffle: boolean;
  repeatMode: 'off' | 'all' | 'one';
  eq: EQConfig;
  progressBarAnimated: boolean;
  progressBarStyle: ProgressMotionStyle;
  progressBarTip: ProgressTipStyle;
  christmasSeasonActive?: boolean;
  onChristmasLockedAttempt?: () => void;
  onToggleProgressBarAnimated: (next: boolean) => void;
  onChangeProgressBarStyle: (style: ProgressMotionStyle) => void;
  onChangeProgressBarTip: (tip: ProgressTipStyle) => void;
  onSelectTrack: (track: Track) => void;
  onTogglePlay: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onSeek: (sec: number) => void;
  onClearAudioError: () => void;
  onChangeInternalVolume: (vol: number) => void;
  onAddImportedTracks: (newTracks: Track[], folder: MusicFolder, autoPlay?: boolean) => void;
  onMergeSyncedTracks: (
    newTracks: Track[],
    newFolders?: MusicFolder[],
    autoPlayFirst?: boolean
  ) => void;
  onRemoveFolder: (folderId: string) => void;
  onSavePlaylists: (next: Playlist[]) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onChangeEq: (eq: EQConfig) => void;
}

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const LocalMusicModule: React.FC<LocalMusicModuleProps> = ({
  liquidGlass,
  christmasMode = false,
  tracks,
  folders,
  playlists,
  activeTrack,
  isPlaying,
  isAudioLoading,
  audioError,
  currentTime,
  duration,
  internalVolume,
  shuffle,
  repeatMode,
  eq,
  progressBarAnimated,
  progressBarStyle,
  progressBarTip,
  christmasSeasonActive = true,
  onChristmasLockedAttempt,
  onToggleProgressBarAnimated,
  onChangeProgressBarStyle,
  onChangeProgressBarTip,
  onSelectTrack,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
  onSeek,
  onClearAudioError,
  onChangeInternalVolume,
  onAddImportedTracks,
  onMergeSyncedTracks,
  onRemoveFolder,
  onSavePlaylists,
  onToggleShuffle,
  onCycleRepeat,
  onChangeEq,
}) => {
  const [tab, setTab] = useState<'filesHome' | 'tracks' | 'folders' | 'playlists' | 'eq3d'>('filesHome');
  const [filesFilterMode, setFilesFilterMode] = useState<'all' | 'downloads' | 'offline'>('all');
  const [sortOrder, setSortOrder] = useState<'recent' | 'title' | 'duration'>('recent');
  const [showFilesHelp, setShowFilesHelp] = useState(false);
  const [deviceSectionOpen, setDeviceSectionOpen] = useState(true);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [activePlaylistId, setActivePlaylistId] = useState<string | null>(null);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [pickerFallbackHint, setPickerFallbackHint] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [permStatus, setPermStatus] = useState<StoragePermissionStatus | null>(null);
  const [folderPerms, setFolderPerms] = useState<Record<string, FolderPermissionState>>({});

  const [showPopupPlayer, setShowPopupPlayer] = useState(false);
  const [popupShowEq, setPopupShowEq] = useState(true);
  const [popupShowBarMenu, setPopupShowBarMenu] = useState(false);

  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const filesInputRef = useRef<HTMLInputElement | null>(null);
  const tracksRef = useRef<Track[]>(tracks);
  const foldersRef = useRef<MusicFolder[]>(folders);
  const importLockRef = useRef(false);
  tracksRef.current = tracks;
  foldersRef.current = folders;

  const refreshPermissionAndSync = useCallback(
    async (interactive: boolean) => {
      const status = await checkStoragePermissionsStatus();
      setPermStatus(status);

      if (interactive) {
        await requestStorageAccessAndPersistence();
      }

      const handles = await mediaDB.getFolderHandles().catch(() => []);
      if (handles.length === 0 && !status.nativeBridgeAvailable) {
        return;
      }

      if (interactive) {
        setScanning(true);
        setScanProgress('Verificando permisos y buscando archivos nuevos...');
      }

      try {
        const res = await verifyAndRescanSavedFolders({
          existingTracks: tracksRef.current,
          existingFolders: foldersRef.current,
          interactive,
          onProgress: (msg) => setScanProgress(msg),
        });
        setFolderPerms(res.permissionStates);

        if (res.newlyImported.length > 0 || res.newFolders.length > 0) {
          onMergeSyncedTracks(res.newlyImported, res.newFolders, false);
          setStatusMsg(
            `Lista actualizada: ${res.newlyImported.length} canción(es) real(es) nuevas detectadas.`
          );
        } else if (interactive) {
          const pendingCount = Object.values(res.permissionStates).filter(
            (p) => p !== 'granted'
          ).length;
          if (pendingCount > 0) {
            setStatusMsg(
              `${pendingCount} carpeta(s) requieren permiso de lectura. Pulsa "Permitir" en la pestaña Carpetas.`
            );
          } else if (status.nativeBridgeAvailable && !status.nativeAudioPermissionGranted) {
            setStatusMsg(
              'Acepta el permiso de almacenamiento de audio en tu teléfono para listar todas tus carpetas.'
            );
          } else if (res.scannedFolderCount > 0) {
            setStatusMsg(
              `Carpetas verificadas (${res.scannedFolderCount}). No hay archivos nuevos pendientes.`
            );
          }
        }
      } finally {
        setScanning(false);
        setScanProgress(null);
      }
    },
    [onMergeSyncedTracks]
  );

  useEffect(() => {
    void refreshPermissionAndSync(false);
  }, [refreshPermissionAndSync]);

  const handleImportItems = async (params: {
    items: Awaited<ReturnType<typeof collectAudioFilesFromFileList>>['items'];
    folderCoversByDir: Map<string, string>;
    folderId: string;
    folderName: string;
    pathLabel: string;
    hasDirectoryHandle: boolean;
  }) => {
    if (importLockRef.current) return;
    const { items, folderCoversByDir, folderId, folderName, pathLabel, hasDirectoryHandle } = params;

    if (items.length === 0) {
      setScanning(false);
      setScanProgress(null);
      setStatusMsg(
        `No se encontraron archivos de música o audio dentro de "${folderName}".`
      );
      return;
    }

    importLockRef.current = true;
    setScanning(true);
    setPickerFallbackHint(null);
    setScanProgress(`Preparando ${items.length} archivo(s) reales de "${folderName}"...`);

    const folderObj: MusicFolder = {
      id: folderId,
      name: folderName,
      pathLabel,
      trackCount: items.length,
      hasDirectoryHandle,
      addedAt: Date.now(),
    };

    try {
      let firstBatchSent = false;
      const { imported, skippedExisting, matchedExisting } = await importCollectedAudioItems({
        items,
        folderCoversByDir,
        folderId,
        folderName,
        existingTracks: tracksRef.current,
        onProgress: (msg) => setScanProgress(msg),
        onBatchReady: (batch) => {
          if (!firstBatchSent) {
            firstBatchSent = true;
            setSelectedFolderId(folderId);
            onAddImportedTracks(batch, folderObj, true);
          } else {
            onMergeSyncedTracks(batch, [folderObj], false);
          }
        },
      });

      if (imported.length === 0 && skippedExisting > 0) {
        if (matchedExisting.length > 0) {
          onSelectTrack(matchedExisting[0]);
          setShowPopupPlayer(true);
        }
        setStatusMsg(
          `Los ${skippedExisting} archivo(s) de "${folderName}" ya estaban en tu biblioteca real (sin duplicar).`
        );
        setSelectedFolderId(folderId);
        return;
      }

      if (imported.length === 0) {
        setStatusMsg(
          `No se pudieron guardar las pistas de "${folderName}". Verifica los permisos o el espacio disponible.`
        );
        return;
      }

      const withCovers = imported.filter((t) => Boolean(t.coverUrl)).length;
      const skippedNote = skippedExisting > 0 ? ` · ${skippedExisting} ya existentes` : '';
      setStatusMsg(
        `${imported.length} canción(es) reales cargadas desde "${folderName}" (${withCovers} con portada${skippedNote}).`
      );
      setSelectedFolderId(folderId);
      setShowPopupPlayer(true);
    } catch {
      setStatusMsg(
        `Ocurrió un problema al leer algunos archivos de "${folderName}". Intenta nuevamente o selecciona los archivos.`
      );
    } finally {
      importLockRef.current = false;
      setScanning(false);
      setScanProgress(null);
    }
  };

  const triggerFolderInputSync = () => {
    setPickerFallbackHint(null);
    folderInputRef.current?.click();
  };

  const triggerFilesInputSync = () => {
    setPickerFallbackHint(null);
    filesInputRef.current?.click();
  };

  const openMultiFileAudioPicker = () => {
    setPickerFallbackHint(null);
    let inIframe = false;
    try {
      inIframe = window.self !== window.top;
    } catch {
      inIframe = true;
    }

    const win = window as unknown as {
      showOpenFilePicker?: (opts?: {
        multiple?: boolean;
        excludeAcceptAllOption?: boolean;
        types?: Array<{ description?: string; accept: Record<string, string[]> }>;
      }) => Promise<Array<{ getFile: () => Promise<File> }>>;
    };

    if (!inIframe && typeof win.showOpenFilePicker === 'function') {
      void (async () => {
        try {
          const handles = await win.showOpenFilePicker!({
            multiple: true,
            excludeAcceptAllOption: false,
            types: [
              {
                description: 'Todos los formatos de música y audio',
                accept: {
                  'audio/*': ALL_AUDIO_EXTENSIONS.map((ext) => `.${ext}`),
                },
              },
            ],
          });
          const files = await Promise.all(handles.map((h) => h.getFile()));
          const collected = await collectAudioFilesFromFileList(files, 'Archivos de Audio');
          await handleImportItems({
            items: collected.items,
            folderCoversByDir: collected.folderCoversByDir,
            folderId: 'folder-selected-files',
            folderName: 'Archivos Seleccionados',
            pathLabel: '/Almacenamiento/Música',
            hasDirectoryHandle: false,
          });
          void requestStorageAccessAndPersistence();
        } catch (err) {
          if ((err as Error)?.name === 'AbortError') return;
          setPickerFallbackHint(
            'Tu navegador bloqueó el selector directo. Usa el botón alternativo para elegir tus archivos de audio.'
          );
        }
      })();
      return;
    }

    // Llamada síncrona inmediata dentro del clic para conservar el gesto de usuario
    filesInputRef.current?.click();
  };

  const handleScanDirectory = () => {
    setStatusMsg(null);
    setPickerFallbackHint(null);

    const nativeBridge = (
      window as unknown as {
        PrismaTuneStorage?: {
          hasAudioPermission?: () => boolean;
          requestAudioPermission?: () => void;
        };
      }
    ).PrismaTuneStorage;

    // 1. En APK Capacitor Android con puente nativo, leer carpetas y audios reales directo de MediaStore
    if (nativeBridge) {
      if (!nativeBridge.hasAudioPermission?.()) {
        nativeBridge.requestAudioPermission?.();
        setStatusMsg(
          'Acepta el permiso de audio del sistema para escanear automáticamente tus carpetas reales.'
        );
        return;
      }
      const nativeRes = scanAndroidNativeMediaStore(tracksRef.current, foldersRef.current);
      if (nativeRes.tracks.length > 0 || nativeRes.folders.length > 0) {
        onMergeSyncedTracks(nativeRes.tracks, nativeRes.folders, true);
        setStatusMsg(
          `Escaneo nativo completado: ${nativeRes.tracks.length} canción(es) reales en ${nativeRes.folders.length} carpeta(s).`
        );
        setShowPopupPlayer(true);
        return;
      }
    }

    let inIframe = false;
    try {
      inIframe = window.self !== window.top;
    } catch {
      inIframe = true;
    }
    const isMobileUa = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    const supportsWebkitDir =
      typeof document !== 'undefined' && 'webkitdirectory' in document.createElement('input');

    const win = window as unknown as {
      showDirectoryPicker?: (opts?: { mode?: 'read' | 'readwrite' }) => Promise<
        FileSystemDirectoryHandle
      >;
    };

    // 2. En ventana principal de escritorio: File System Access API recursivo (sin await previo)
    if (!inIframe && !isMobileUa && typeof win.showDirectoryPicker === 'function') {
      void (async () => {
        try {
          const dirHandle = await win.showDirectoryPicker!({ mode: 'read' });
          setScanning(true);
          setScanProgress(`Escaneando carpeta "${dirHandle.name}" y sus subcarpetas...`);

          const { items, folderCoversByDir } = await collectAudioFilesFromDirectoryHandle(
            dirHandle,
            (msg) => setScanProgress(msg)
          );

          const existingHandles = await mediaDB.getFolderHandles().catch(() => []);
          const matchedRecord = existingHandles.find((r) => r.name === dirHandle.name);
          const folderId = matchedRecord?.id || `folder-${Date.now()}`;

          await mediaDB
            .saveFolderHandle({
              id: folderId,
              name: dirHandle.name,
              pathLabel: `/${dirHandle.name}`,
              handle: dirHandle,
            })
            .catch(() => {});

          setFolderPerms((prev) => ({ ...prev, [folderId]: 'granted' }));

          await handleImportItems({
            items,
            folderCoversByDir,
            folderId,
            folderName: dirHandle.name,
            pathLabel: `/${dirHandle.name}`,
            hasDirectoryHandle: true,
          });
          void requestStorageAccessAndPersistence();
        } catch (err) {
          setScanning(false);
          setScanProgress(null);
          if ((err as Error)?.name === 'AbortError') return;
          setPickerFallbackHint(
            'El navegador restringió el acceso directo de carpeta. Pulsa uno de estos botones alternativos para cargarla sin bloqueos:'
          );
        }
      })();
      return;
    }

    // 3. En escritorio (incluyendo vista previa en iframe, Safari, Firefox): webkitdirectory SÍNCRONO en el clic
    if (supportsWebkitDir && !isMobileUa) {
      folderInputRef.current?.click();
      return;
    }

    // 4. En navegadores móviles (Android/iOS): abrir selector múltiple SÍNCRONO + nota clara
    setStatusMsg(
      'En navegadores móviles selecciona los archivos de audio dentro de tu carpeta (puedes marcar varios a la vez).'
    );
    filesInputRef.current?.click();
  };

  const handleFolderInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const files = Array.from(inputEl.files || []);
    if (files.length === 0) {
      inputEl.value = '';
      return;
    }

    setScanning(true);
    setScanProgress(`Analizando ${files.length} elemento(s) de la carpeta...`);
    try {
      const collected = await collectAudioFilesFromFileList(files, 'Carpeta Local');
      const existingFolder = foldersRef.current.find((f) => f.name === collected.rootName);
      const folderId = existingFolder?.id || `folder-${Date.now()}`;

      await handleImportItems({
        items: collected.items,
        folderCoversByDir: collected.folderCoversByDir,
        folderId,
        folderName: collected.rootName,
        pathLabel: collected.pathLabel,
        hasDirectoryHandle: false,
      });
      void requestStorageAccessAndPersistence();
    } catch {
      setScanning(false);
      setScanProgress(null);
      setStatusMsg('No se pudo leer la carpeta seleccionada. Intenta con "Archivos".');
    } finally {
      inputEl.value = '';
    }
  };

  const handleFilesInputChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const files = Array.from(inputEl.files || []);
    if (files.length === 0) {
      inputEl.value = '';
      return;
    }

    setScanning(true);
    setScanProgress(`Leyendo ${files.length} archivo(s) seleccionados...`);
    try {
      const collected = await collectAudioFilesFromFileList(files, 'Archivos Seleccionados');
      await handleImportItems({
        items: collected.items,
        folderCoversByDir: collected.folderCoversByDir,
        folderId: 'folder-selected-files',
        folderName: 'Archivos Seleccionados',
        pathLabel: '/Almacenamiento/Música',
        hasDirectoryHandle: false,
      });
      void requestStorageAccessAndPersistence();
    } catch {
      setScanning(false);
      setScanProgress(null);
      setStatusMsg('No se pudieron cargar los archivos seleccionados.');
    } finally {
      inputEl.value = '';
    }
  };

  const handleDropFilesOrFolder = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (scanning) return;

    setScanning(true);
    setScanProgress('Escaneando carpeta o archivos arrastrados...');
    try {
      const collected = await collectAudioFilesFromDataTransfer(e.dataTransfer);
      const existingFolder = foldersRef.current.find((f) => f.name === collected.rootName);
      const folderId = existingFolder?.id || `folder-drop-${Date.now()}`;

      await handleImportItems({
        items: collected.items,
        folderCoversByDir: collected.folderCoversByDir,
        folderId,
        folderName: collected.rootName,
        pathLabel: collected.pathLabel,
        hasDirectoryHandle: false,
      });
    } catch {
      setScanning(false);
      setScanProgress(null);
      setStatusMsg('No se pudo leer la carpeta arrastrada. Usa "Cargar carpeta" o "Archivos".');
    }
  };

  const handleTrackPlayFromView = (track: Track, openPopup = false) => {
    if (activeTrack && track.id === activeTrack.id && !audioError) {
      onTogglePlay();
    } else {
      onSelectTrack(track);
    }
    if (openPopup) {
      setShowPopupPlayer(true);
    }
  };

  const visibleTracks = tracks
    .filter((t) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.artist.toLowerCase().includes(q) ||
        t.album.toLowerCase().includes(q) ||
        (t.fileName?.toLowerCase().includes(q) ?? false);
      if (!matchesSearch) return false;
      if (tab === 'playlists' && activePlaylistId) {
        const pl = playlists.find((p) => p.id === activePlaylistId);
        return pl ? pl.trackIds.includes(t.id) : true;
      }
      if (tab === 'folders' && selectedFolderId) {
        return t.folderId === selectedFolderId;
      }
      if (tab === 'tracks' && filesFilterMode === 'downloads') {
        const inDownloadsFolder =
          t.folderName.toLowerCase().includes('descarga') ||
          t.folderName.toLowerCase().includes('download') ||
          (t.relativePath?.toLowerCase().includes('download') ?? false);
        // Si no hay carpeta llamada Descargas/Downloads, mostrar los archivos más recientes
        const hasAnyDownloadsFolder = tracks.some(
          (x) =>
            x.folderName.toLowerCase().includes('descarga') ||
            x.folderName.toLowerCase().includes('download')
        );
        return hasAnyDownloadsFolder ? inDownloadsFolder : true;
      }
      return true;
    })
    .sort((a, b) => {
      if (sortOrder === 'title') return a.title.localeCompare(b.title);
      if (sortOrder === 'duration') return b.duration - a.duration;
      return b.addedAt - a.addedAt;
    });

  const handleCreatePlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newPlaylistName.trim();
    if (!name) return;
    const next: Playlist = {
      id: `pl-${Date.now()}`,
      name,
      trackIds: activeTrack ? [activeTrack.id] : [],
      createdAt: Date.now(),
    };
    onSavePlaylists([next, ...playlists]);
    setNewPlaylistName('');
    setActivePlaylistId(next.id);
  };

  const handleDeletePlaylist = (playlistId: string) => {
    onSavePlaylists(playlists.filter((p) => p.id !== playlistId));
    if (activePlaylistId === playlistId) setActivePlaylistId(null);
  };

  const toggleTrackInPlaylist = (playlistId: string, trackId: string) => {
    onSavePlaylists(
      playlists.map((pl) => {
        if (pl.id !== playlistId) return pl;
        const exists = pl.trackIds.includes(trackId);
        return {
          ...pl,
          trackIds: exists
            ? pl.trackIds.filter((id) => id !== trackId)
            : [...pl.trackIds, trackId],
        };
      })
    );
  };

  const selectedFolder = folders.find((f) => f.id === selectedFolderId) || null;
  const surface = liquidGlass ? 'glass-surface-subtle' : 'flat-surface-subtle';
  const pendingFolderPermCount = Object.values(folderPerms).filter((p) => p !== 'granted').length;

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDragOver) setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => void handleDropFilesOrFolder(e)}
      className={`relative flex flex-1 flex-col gap-3 px-4 py-3 ${
        isDragOver ? 'ring-2 ring-inset ring-rose-400/70' : ''
      }`}
    >
      {/* Inputs accesibles fuera de pantalla (sin display:none para máxima compatibilidad móvil/WebView) */}
      <input
        ref={folderInputRef}
        type="file"
        multiple
        webkitdirectory=""
        className="pointer-events-none fixed -top-[9999px] left-0 h-1 w-1 opacity-0"
        onChange={handleFolderInputChange}
      />
      <input
        ref={filesInputRef}
        type="file"
        multiple
        accept={AUDIO_FILE_ACCEPT}
        className="pointer-events-none fixed -top-[9999px] left-0 h-1 w-1 opacity-0"
        onChange={handleFilesInputChange}
      />

      {/* Apple-Style Archivos Locales Top Bar */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <button
          type="button"
          onClick={() => {
            const nextOrder =
              sortOrder === 'recent' ? 'title' : sortOrder === 'title' ? 'duration' : 'recent';
            setSortOrder(nextOrder);
            setStatusMsg(
              `Orden cambiado a: ${
                nextOrder === 'recent'
                  ? 'Más recientes'
                  : nextOrder === 'title'
                  ? 'Título A–Z'
                  : 'Duración'
              }`
            );
          }}
          aria-label="Cambiar orden de archivos"
          title="Cambiar orden"
          className={`press-spring flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
            liquidGlass ? 'ios-glass-pill text-white' : 'flat-button text-white'
          }`}
        >
          <ArrowUpDown className="h-4 w-4 text-[#ff2d55]" />
        </button>

        <div className="min-w-0 text-center">
          <h2 className="flex items-center justify-center gap-1.5 truncate font-display text-lg font-semibold text-white">
            {christmasMode && <Snowflake className="h-4 w-4 shrink-0 text-sky-300" />}
            <span className="truncate">Archivos locales</span>
          </h2>
          {tab !== 'filesHome' && (
            <p className="text-[11px] text-slate-400">
              {tracks.length} canción(es) · {folders.length} carpeta(s)
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowFilesHelp((v) => !v)}
          aria-label="Ayuda e información de almacenamiento"
          aria-expanded={showFilesHelp}
          className={`press-spring flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
            showFilesHelp
              ? 'bg-[#ff2d55] text-white'
              : liquidGlass
              ? 'ios-glass-pill text-white'
              : 'flat-button text-white'
          }`}
        >
          <HelpCircle className="h-4 w-4" />
        </button>
      </div>

      {/* Collapsible Help & Storage Status Panel (triggered by ? button) */}
      {showFilesHelp && (
        <div className={`anim-popover-enter flex flex-col gap-2 rounded-2xl p-3.5 text-xs text-slate-200 ${surface}`}>
          <div className="flex items-center justify-between">
            <span className="font-semibold text-white">Almacenamiento y permisos reales</span>
            <button
              type="button"
              onClick={() => void refreshPermissionAndSync(true)}
              disabled={scanning}
              className="press-spring flex items-center gap-1 rounded-full bg-[#ff2d55] px-3 py-1 text-[11px] font-semibold text-white"
            >
              <RefreshCw className={`h-3 w-3 ${scanning ? 'animate-spin' : ''}`} />
              <span>Actualizar</span>
            </button>
          </div>
          {permStatus && (
            <div className="flex items-center gap-2 text-slate-300">
              <CheckCircle2
                className={`h-4 w-4 shrink-0 ${
                  permStatus.persistentStorage || permStatus.nativeAudioPermissionGranted
                    ? 'text-emerald-400'
                    : 'text-[#ff2d55]'
                }`}
              />
              <span>
                {permStatus.nativeBridgeAvailable
                  ? permStatus.nativeAudioPermissionGranted
                    ? 'Permiso nativo de audio concedido'
                    : 'Permiso nativo de audio pendiente'
                  : permStatus.directoryPickerSupported && !permStatus.inCrossOriginIframe
                  ? 'Lectura recursiva de carpetas y subcarpetas activa · IndexedDB persistente'
                  : 'Lectura múltiple de archivos/carpetas activa · IndexedDB persistente'}
              </span>
            </div>
          )}
        </div>
      )}

      {pickerFallbackHint && (
        <div className="anim-popover-enter flex flex-col gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-3 text-xs text-amber-100">
          <div className="flex items-start justify-between gap-2">
            <span>{pickerFallbackHint}</span>
            <button
              type="button"
              onClick={() => setPickerFallbackHint(null)}
              aria-label="Cerrar aviso"
              className="shrink-0 text-amber-200 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={triggerFolderInputSync}
              className="flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#ff2d55] px-3 text-xs font-semibold text-white hover:brightness-110"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span>Elegir carpeta (alternativa)</span>
            </button>
            <button
              type="button"
              onClick={triggerFilesInputSync}
              className="flex min-h-[36px] items-center gap-1.5 rounded-xl bg-white/15 px-3 text-xs font-semibold text-white hover:bg-white/25"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Elegir archivos de audio</span>
            </button>
          </div>
        </div>
      )}

      {/* Estado real de permisos de almacenamiento y carpetas */}
      {(pendingFolderPermCount > 0 ||
        (permStatus?.nativeBridgeAvailable && !permStatus.nativeAudioPermissionGranted)) && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2.5 text-xs text-amber-100">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 text-amber-300" />
            <span>
              {permStatus?.nativeBridgeAvailable && !permStatus.nativeAudioPermissionGranted
                ? 'Falta permiso de almacenamiento de audio en el dispositivo.'
                : `${pendingFolderPermCount} carpeta(s) guardada(s) esperan confirmación de permiso para actualizar archivos nuevos.`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => void refreshPermissionAndSync(true)}
            className="rounded-lg bg-amber-400/25 px-3 py-1.5 font-semibold text-white hover:bg-amber-400/40"
          >
            Verificar permisos
          </button>
        </div>
      )}

      {scanProgress && (
        <div className={`anim-popover-enter flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-rose-200 ${surface}`}>
          <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin text-[#ff2d55]" />
          <span className="truncate">{scanProgress}</span>
        </div>
      )}

      {statusMsg && (
        <div className={`anim-popover-enter flex items-center justify-between rounded-xl px-3 py-2 text-xs text-rose-200 ${surface}`}>
          <span>{statusMsg}</span>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="press-spring ml-2 shrink-0 text-slate-400 hover:text-white"
          >
            Cerrar
          </button>
        </div>
      )}

      {audioError && (
        <div
          role="alert"
          className="anim-popover-enter flex items-start gap-2.5 rounded-2xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2.5 text-xs text-amber-100"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <p className="min-w-0 flex-1 leading-snug">{audioError}</p>
          <div className="flex shrink-0 items-center gap-1.5">
            {tracks.length > 1 && (
              <button
                type="button"
                onClick={onNextTrack}
                className="press-spring flex items-center gap-1 rounded-lg bg-amber-400/25 px-2.5 py-1 font-semibold text-white hover:bg-amber-400/40"
              >
                <SkipForward className="h-3.5 w-3.5" />
                <span>Siguiente</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClearAudioError}
              aria-label="Cerrar aviso de audio"
              className="press-spring rounded-lg p-1 text-amber-200 hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Segmented Quick Tabs (Resumen / Pistas / Carpetas / Listas / EQ 3D) */}
      <div
        className={`grid grid-cols-5 gap-1 rounded-full p-1 ${
          liquidGlass ? 'ios-glass-capsule' : surface
        } ${christmasMode ? 'christmas-shell-frost' : ''}`}
      >
        {(
          [
            { id: 'filesHome', label: 'Archivos' },
            { id: 'tracks', label: 'Pistas' },
            { id: 'folders', label: 'Carpetas' },
            { id: 'playlists', label: 'Listas' },
            { id: 'eq3d', label: 'EQ 3D' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setTab(item.id);
              if (item.id !== 'playlists') setActivePlaylistId(null);
              if (item.id === 'tracks') setFilesFilterMode('all');
            }}
            className={`press-spring min-h-[34px] rounded-full px-1 text-[11px] font-semibold transition-all ${
              tab === item.id
                ? 'ios-glass-segment-active text-[#ff2d55]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* ROOT ARCHIVOS LOCALES VIEW (Inspired by reference screenshot, vibrant Red accents) */}
      {tab === 'filesHome' && (
        <div key="tab-files-home" className="anim-tab-enter flex flex-col gap-3">
          {/* App Storage Locations */}
          <div
            className={`relative flex flex-col ${
              christmasMode
                ? 'christmas-shell-frost overflow-hidden rounded-3xl bg-[#0a1d2f]/48 px-3.5 py-2 backdrop-blur-lg'
                : ''
            }`}
          >
            {christmasMode && <SnowCap className="h-3.5 opacity-85" />}
            <button
              type="button"
              onClick={() => {
                setFilesFilterMode('all');
                setTab('tracks');
              }}
              className={`press-spring group flex min-h-[54px] w-full items-center justify-between gap-3 border-b px-1 py-2 text-left ${
                christmasMode
                  ? 'border-sky-200/18 hover:bg-sky-200/[0.06]'
                  : 'border-white/[0.08] hover:bg-white/[0.04]'
              }`}
            >
              <div className="flex items-center gap-3.5">
                <Folder className="h-[22px] w-[22px] fill-current text-[#ff2d55]" />
                <span className="text-[17px] font-medium text-white">Documentos</span>
              </div>
              <div className="flex items-center gap-2">
                {tracks.length > 0 && (
                  <span className="text-xs font-medium text-slate-400">{tracks.length}</span>
                )}
                <ChevronRight className="h-[18px] w-[18px] text-slate-500 transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setFilesFilterMode('downloads');
                setTab('tracks');
              }}
              className={`press-spring group flex min-h-[54px] w-full items-center justify-between gap-3 border-b px-1 py-2 text-left ${
                christmasMode
                  ? 'border-sky-200/18 hover:bg-sky-200/[0.06]'
                  : 'border-white/[0.08] hover:bg-white/[0.04]'
              }`}
            >
              <div className="flex items-center gap-3.5">
                <FolderDown className="h-[22px] w-[22px] text-[#ff2d55]" />
                <span className="text-[17px] font-medium text-white">Descargas</span>
              </div>
              <ChevronRight className="h-[18px] w-[18px] text-slate-500 transition-transform group-hover:translate-x-0.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedFolderId(null);
                setTab('folders');
              }}
              className={`press-spring group flex min-h-[54px] w-full items-center justify-between gap-3 border-b px-1 py-2 text-left ${
                christmasMode
                  ? 'border-sky-200/18 hover:bg-sky-200/[0.06]'
                  : 'border-white/[0.08] hover:bg-white/[0.04]'
              }`}
            >
              <div className="flex items-center gap-3.5">
                <FolderSync className="h-[22px] w-[22px] text-[#ff2d55]" />
                <span className="text-[17px] font-medium text-white">Carpetas sin conexión</span>
              </div>
              <div className="flex items-center gap-2">
                {folders.length > 0 && (
                  <span className="text-xs font-medium text-slate-400">{folders.length}</span>
                )}
                <ChevronRight className="h-[18px] w-[18px] text-slate-500 transition-transform group-hover:translate-x-0.5" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedFolderId(null);
                setTab('folders');
              }}
              className={`press-spring group flex min-h-[54px] w-full items-center justify-between gap-3 border-b px-1 py-2 text-left ${
                christmasMode
                  ? 'border-sky-200/18 hover:bg-sky-200/[0.06]'
                  : 'border-white/[0.08] hover:bg-white/[0.04]'
              }`}
            >
              <div className="flex items-center gap-3.5">
                <Cloud className="h-[22px] w-[22px] fill-current text-[#ff2d55]" />
                <span className="text-[17px] font-medium text-white">Nube y carpetas</span>
              </div>
              <ChevronRight className="h-[18px] w-[18px] text-slate-500 transition-transform group-hover:translate-x-0.5" />
            </button>

            <p className="mt-2.5 px-1 text-[13px] text-slate-400">
              Abra los archivos ubicados en esta aplicación.
            </p>
          </div>

          {/* ARCHIVOS EN ESTE DISPOSITIVO */}
          <div
            className={`relative mt-2 flex flex-col ${
              christmasMode
                ? 'christmas-shell-frost overflow-hidden rounded-3xl bg-[#0a1d2f]/48 px-3.5 py-2.5 backdrop-blur-lg'
                : ''
            }`}
          >
            {christmasMode && <SnowCap className="h-3.5 opacity-85" />}
            <button
              type="button"
              onClick={() => setDeviceSectionOpen((v) => !v)}
              className="flex min-h-[40px] items-center justify-between px-1 py-1.5 text-left"
            >
              <span className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                ARCHIVOS EN ESTE DISPOSITIVO
              </span>
              {deviceSectionOpen ? (
                <ChevronUp className="h-4 w-4 text-slate-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400" />
              )}
            </button>

            {deviceSectionOpen && (
              <div
                className={`anim-popover-enter flex flex-col border-t ${
                  christmasMode ? 'border-sky-200/18' : 'border-white/[0.08]'
                }`}
              >
                <button
                  type="button"
                  onClick={openMultiFileAudioPicker}
                  disabled={scanning}
                  className={`press-spring flex min-h-[54px] w-full items-center gap-3.5 border-b px-1 py-2 text-left ${
                    christmasMode
                      ? 'border-sky-200/18 hover:bg-sky-200/[0.06]'
                      : 'border-white/[0.08] hover:bg-white/[0.04]'
                  }`}
                >
                  <FileCheck2 className="h-[22px] w-[22px] text-[#ff2d55]" />
                  <span className="text-[17px] font-medium text-white">
                    {scanning ? 'Cargando archivos...' : 'Abrir los archivos...'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleScanDirectory}
                  disabled={scanning}
                  className={`press-spring flex min-h-[54px] w-full items-center gap-3.5 border-b px-1 py-2 text-left ${
                    christmasMode
                      ? 'border-sky-200/18 hover:bg-sky-200/[0.06]'
                      : 'border-white/[0.08] hover:bg-white/[0.04]'
                  }`}
                >
                  <FolderCheck className="h-[22px] w-[22px] text-[#ff2d55]" />
                  <span className="text-[17px] font-medium text-white">
                    {scanning ? 'Escaneando carpeta...' : 'Abrir las carpetas...'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleScanDirectory}
                  disabled={scanning}
                  className={`press-spring flex min-h-[54px] w-full items-center gap-3.5 border-b px-1 py-2 text-left ${
                    christmasMode
                      ? 'border-sky-200/18 hover:bg-sky-200/[0.06]'
                      : 'border-white/[0.08] hover:bg-white/[0.04]'
                  }`}
                >
                  <PlusCircle className="h-[22px] w-[22px] text-[#ff2d55]" />
                  <span className="text-[17px] font-medium text-white">
                    Conectar una carpeta
                  </span>
                </button>
              </div>
            )}

            <p className="mt-3 px-1 text-[13px] leading-relaxed text-slate-400">
              Abra archivos y carpetas ubicados en su dispositivo. También puede conectar una
              carpeta ubicada en su dispositivo para acceder rápidamente a sus archivos. Las
              carpetas conectadas desde su dispositivo permanecerán en su ubicación original, y
              solo aparecerá un enlace a ellas aquí.
            </p>
          </div>
        </div>
      )}

      {/* Playback Mode + Quick Open Popup Player (visible in Tracks/Folders/Playlists) */}
      {tab !== 'filesHome' && (
        <div className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3 py-2 ${surface}`}>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleShuffle}
              className={`press-spring flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium ${
                shuffle ? 'bg-[#ff2d55] text-white shadow-sm' : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>Aleatorio</span>
            </button>
            <button
              type="button"
              onClick={onCycleRepeat}
              className={`press-spring flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium ${
                repeatMode !== 'off' ? 'bg-[#ff2d55] text-white shadow-sm' : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="h-3.5 w-3.5" />
              ) : (
                <Repeat className="h-3.5 w-3.5" />
              )}
              <span>
                {repeatMode === 'off' ? 'Repetir: No' : repeatMode === 'all' ? 'Todo' : 'Una'}
              </span>
            </button>
          </div>

          {activeTrack && (
            <button
              type="button"
              onClick={() => setShowPopupPlayer(true)}
              className="press-spring flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#ff2d55]/20 px-3 py-1 text-xs font-semibold text-rose-200 hover:bg-[#ff2d55]/35"
            >
              <Sliders className="h-3.5 w-3.5 text-[#ff2d55]" />
              <span className="max-w-[140px] truncate">{activeTrack.title}</span>
            </button>
          )}
        </div>
      )}

      {/* Search Bar */}
      {(tab === 'tracks' || tab === 'playlists' || (tab === 'folders' && selectedFolderId)) &&
        tracks.length > 0 && (
          <div className={`flex items-center gap-2 rounded-2xl px-3.5 py-2 ${surface}`}>
            <Search className="h-4 w-4 shrink-0 text-[#ff2d55]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por título, artista, álbum o archivo..."
              className="w-full bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
            />
          </div>
        )}

      {/* TAB: EQ 3D */}
      {tab === 'eq3d' && (
        <div key="tab-eq3d" className="anim-tab-enter">
          <Equalizer3D
            liquidGlass={liquidGlass}
            christmasMode={christmasMode}
            eq={eq}
            isPlaying={isPlaying}
            onChangeEq={onChangeEq}
          />
        </div>
      )}

      {/* TAB: FOLDERS */}
      {tab === 'folders' && !selectedFolder && (
        <div key="folders-root" className="anim-tab-enter flex flex-col gap-2">
          {folders.length === 0 && !scanning ? (
            <div
              className={`relative flex flex-col items-center gap-3 overflow-hidden rounded-3xl p-6 text-center ${surface} ${
                christmasMode ? 'christmas-shell-frost' : ''
              }`}
            >
              {christmasMode && <SnowCap />}
              <FolderOpen className="h-9 w-9 text-rose-300" />
              <div>
                <div className="text-sm font-semibold text-white">Sin carpetas agregadas</div>
                <p className="mt-1 max-w-xs text-xs text-slate-400">
                  Escanea una carpeta real de tu dispositivo (incluyendo sus subcarpetas) para leer
                  todos los archivos de audio, metadatos y carátulas reales.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={handleScanDirectory}
                  className="press-spring flex min-h-[42px] items-center gap-2 rounded-xl bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-500"
                >
                  <FolderPlus className="h-4 w-4" />
                  <span>Cargar carpeta</span>
                </button>
                <button
                  type="button"
                  onClick={openMultiFileAudioPicker}
                  className={`press-spring flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-semibold text-white ${surface}`}
                >
                  <Upload className="h-4 w-4" />
                  <span>Elegir archivos</span>
                </button>
              </div>
            </div>
          ) : (
            folders.map((folder, idx) => {
              const folderTracks = tracks.filter((t) => t.folderId === folder.id);
              const count = folderTracks.length;
              const perm = folderPerms[folder.id];
              return (
                <div
                  key={folder.id}
                  style={{ '--stagger': Math.min(idx, 10) } as React.CSSProperties}
                  className={`anim-card-stagger press-spring flex items-center justify-between gap-2 rounded-2xl p-2.5 hover:bg-white/10 ${surface} ${
                    christmasMode ? 'christmas-shell-frost' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedFolderId(folder.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-500/20 text-rose-300">
                      <FolderOpen className="h-5 w-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold text-white">
                          {folder.name}
                        </span>
                        {perm === 'prompt' && (
                          <span className="shrink-0 rounded-md bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                            Requiere permiso
                          </span>
                        )}
                      </div>
                      <div className="truncate text-xs text-slate-400">
                        {folder.pathLabel} · {count} pista(s) reales
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5" />
                  </button>

                  {perm === 'prompt' && (
                    <button
                      type="button"
                      onClick={() => void refreshPermissionAndSync(true)}
                      className="press-spring rounded-xl bg-amber-500/25 px-2.5 py-2 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/40"
                    >
                      Permitir
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      if (selectedFolderId === folder.id) setSelectedFolderId(null);
                      onRemoveFolder(folder.id);
                    }}
                    aria-label={`Eliminar carpeta ${folder.name}`}
                    className="press-spring flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB: INSIDE SELECTED FOLDER */}
      {tab === 'folders' && selectedFolder && (
        <div key={`folder-${selectedFolder.id}`} className="anim-folder-enter flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setSelectedFolderId(null)}
              className="press-spring flex min-h-[36px] items-center gap-1 rounded-xl bg-white/10 px-3 text-xs font-semibold text-rose-200 hover:bg-white/15"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Carpetas</span>
            </button>
            <div className="flex items-center gap-2">
              <span className="truncate text-xs font-semibold text-white">
                {selectedFolder.name} ({visibleTracks.length})
              </span>
              {selectedFolder.hasDirectoryHandle && (
                <button
                  type="button"
                  onClick={() => void refreshPermissionAndSync(true)}
                  disabled={scanning}
                  className="press-spring flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/20"
                >
                  <RefreshCw className={`h-3 w-3 ${scanning ? 'animate-spin' : ''}`} />
                  <span>Rescanear</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: PLAYLISTS */}
      {tab === 'playlists' && (
        <div key="tab-playlists" className="anim-tab-enter flex flex-col gap-2.5">
          <form onSubmit={handleCreatePlaylist} className="flex gap-2">
            <input
              type="text"
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              placeholder="Nueva lista de reproducción..."
              className={`flex-1 rounded-xl px-3 py-2 text-sm text-white placeholder:text-slate-400 focus:outline-none ${surface}`}
            />
            <button
              type="submit"
              className="flex min-h-[42px] items-center gap-1 rounded-xl bg-rose-600 px-3.5 text-xs font-semibold text-white hover:bg-rose-500"
            >
              <Plus className="h-4 w-4" />
              <span>Crear</span>
            </button>
          </form>

          {playlists.length === 0 ? (
            <div className={`rounded-2xl p-4 text-center text-xs text-slate-400 ${surface}`}>
              Crea tu primera lista personalizada para organizar tus canciones locales.
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {playlists.map((pl) => (
                <div key={pl.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setActivePlaylistId((prev) => (prev === pl.id ? null : pl.id))
                    }
                    className={`flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium transition ${
                      activePlaylistId === pl.id
                        ? 'bg-rose-600 text-white'
                        : `${surface} text-slate-200 hover:bg-white/10`
                    }`}
                  >
                    <ListMusic className="h-3.5 w-3.5" />
                    <span>{pl.name}</span>
                    <span className="font-mono-tabular opacity-75">({pl.trackIds.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeletePlaylist(pl.id)}
                    aria-label={`Eliminar lista ${pl.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TRACK LIST */}
      {(tab === 'tracks' || tab === 'playlists' || (tab === 'folders' && selectedFolder)) && (
        <div
          key={`list-${tab}-${selectedFolder?.id || 'all'}-${activePlaylistId || 'all'}`}
          className={`${selectedFolder ? 'anim-folder-enter' : 'anim-tab-enter'} flex flex-col gap-1.5`}
        >
          {tracks.length === 0 && !scanning ? (
            <div
              className={`relative flex flex-col items-center gap-3 overflow-hidden rounded-3xl p-6 text-center ${surface} ${
                christmasMode ? 'christmas-shell-frost' : ''
              }`}
            >
              {christmasMode && <SnowCap />}
              <Disc3 className="h-10 w-10 text-rose-300" />
              <div>
                <div className="text-sm font-semibold text-white">
                  Aún no has cargado carpetas o archivos
                </div>
                <p className="mt-1 max-w-sm text-xs text-slate-400">
                  Compatible con todos los formatos de música: MP3, WAV, FLAC, M4A, AAC, ALAC, OGG,
                  OPUS, WMA, AIFF, APE, WV, AC3, DTS, AMR, DSF/DFF, MKA, tracker (MOD/XM/IT/S3M) y
                  MIDI, con conversión automática y carátulas reales.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={handleScanDirectory}
                  className="press-spring flex min-h-[42px] items-center gap-2 rounded-xl bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-500"
                >
                  <FolderPlus className="h-4 w-4" />
                  <span>Cargar carpeta</span>
                </button>
                <button
                  type="button"
                  onClick={openMultiFileAudioPicker}
                  className={`press-spring flex min-h-[42px] items-center gap-2 rounded-xl px-4 text-xs font-semibold text-white ${surface}`}
                >
                  <Upload className="h-4 w-4" />
                  <span>Seleccionar Archivos</span>
                </button>
              </div>
            </div>
          ) : visibleTracks.length === 0 && !scanning ? (
            <div className={`rounded-2xl p-6 text-center text-sm text-slate-400 ${surface}`}>
              {selectedFolder
                ? `No se encontraron pistas reales en "${selectedFolder.name}" con ese filtro.`
                : 'No hay pistas que coincidan con tu búsqueda o filtro.'}
            </div>
          ) : (
            visibleTracks.map((track) => {
              const isCurrent = activeTrack?.id === track.id;
              const targetPlaylistId = activePlaylistId || playlists[0]?.id;
              return (
                <div
                  key={track.id}
                  className={`press-spring flex items-center justify-between gap-3 rounded-2xl p-2.5 ${
                    isCurrent
                      ? 'border border-rose-400/50 bg-rose-500/15 shadow-[0_8px_20px_-8px_rgba(244,63,94,0.35)]'
                      : `${surface} hover:bg-white/10`
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleTrackPlayFromView(track, true)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-slate-900">
                      {track.coverUrl ? (
                        <img
                          src={track.coverUrl}
                          alt={`Portada de ${track.title}`}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 text-rose-200/80">
                          <Disc3 className={`h-5 w-5 ${isCurrent && isPlaying ? 'anim-disc-spin' : ''}`} />
                        </div>
                      )}
                      {isCurrent && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-white">
                          {isPlaying ? (
                            <Pause className="h-4 w-4 fill-current" />
                          ) : (
                            <Play className="h-4 w-4 fill-current" />
                          )}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-white">{track.title}</div>
                      <div className="truncate text-xs text-slate-400">
                        {track.artist} · {track.album}
                        {track.relativePath ? ` · ${track.relativePath}` : ''}
                      </div>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-2">
                    <span className="font-mono-tabular text-[10px] font-semibold tracking-wider text-rose-300/80">
                      {getAudioFormatLabel(track.fileName, track.mimeType)}
                    </span>
                    <span className="font-mono-tabular text-xs text-slate-400">
                      {formatDuration(track.duration)}
                    </span>
                    {targetPlaylistId && (
                      <button
                        type="button"
                        onClick={() => toggleTrackInPlaylist(targetPlaylistId, track.id)}
                        title="Agregar o quitar de la lista activa"
                        className={`press-spring flex h-9 w-9 items-center justify-center rounded-xl text-xs ${
                          playlists
                            .find((p) => p.id === targetPlaylistId)
                            ?.trackIds.includes(track.id)
                            ? 'bg-rose-500/25 text-rose-200'
                            : 'text-slate-400 hover:bg-white/10'
                        }`}
                      >
                        <ListMusic className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* REPRODUCTOR EMERGENTE CON ECUALIZADOR 3D */}
      {showPopupPlayer && activeTrack && (
        <div className="anim-backdrop-enter fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-2 backdrop-blur-md sm:items-center sm:p-4">
          <div
            className={`anim-sheet-enter prismatune-scroll relative flex max-h-[92dvh] w-full max-w-2xl flex-col gap-3 overflow-y-auto rounded-3xl p-4 sm:p-5 ${
              liquidGlass ? 'glass-surface' : 'flat-surface'
            } ${christmasMode ? 'christmas-shell-frost' : ''}`}
          >
            {christmasMode && <SnowCap />}
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-rose-300">
                  {isAudioLoading
                    ? `Cargando archivo desde ${activeTrack.folderName}...`
                    : `Reproduciendo desde ${activeTrack.folderName}`}
                </div>
                <div className="truncate font-display text-base font-semibold text-white">
                  {activeTrack.title}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowPopupPlayer(false)}
                aria-label="Minimizar reproductor emergente"
                className="press-spring flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {audioError && (
              <div
                role="alert"
                className="anim-popover-enter flex items-start gap-2.5 rounded-2xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2.5 text-xs text-amber-100"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <p className="min-w-0 flex-1 leading-snug">{audioError}</p>
                <div className="flex shrink-0 items-center gap-1.5">
                  {tracks.length > 1 && (
                    <button
                      type="button"
                      onClick={onNextTrack}
                      className="press-spring flex items-center gap-1 rounded-lg bg-amber-400/25 px-2.5 py-1 font-semibold text-white hover:bg-amber-400/40"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      <span>Siguiente</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onClearAudioError}
                    aria-label="Cerrar aviso"
                    className="press-spring rounded-lg p-1 text-amber-200 hover:bg-white/10"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            <div className={`flex flex-col gap-3 rounded-2xl p-3.5 ${surface}`}>
              <div className="flex items-center gap-3.5">
                <div key={activeTrack.id} className="anim-song-swap flex min-w-0 flex-1 items-center gap-3.5">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-white/15 bg-slate-900 shadow-lg">
                    {activeTrack.coverUrl ? (
                      <img
                        src={activeTrack.coverUrl}
                        alt={`Portada de ${activeTrack.title}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 text-rose-200/80">
                        <Disc3 className={`h-7 w-7 ${isPlaying ? 'anim-disc-spin' : ''}`} />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="truncate font-display text-lg font-semibold text-white">
                      {activeTrack.title}
                    </div>
                    <div className="truncate text-xs text-slate-300">
                      {activeTrack.artist} · {activeTrack.album}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPrevTrack();
                    }}
                    aria-label="Pista anterior"
                    className="press-spring relative z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
                  >
                    <SkipBack className="h-4 w-4 fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onTogglePlay();
                    }}
                    aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
                    className="press-spring relative z-10 flex h-11 w-11 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg hover:bg-rose-500"
                  >
                    {isPlaying ? (
                      <Pause className="h-5 w-5 fill-current" />
                    ) : (
                      <Play className="h-5 w-5 fill-current translate-x-0.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNextTrack();
                    }}
                    aria-label="Siguiente pista"
                    className="press-spring relative z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
                  >
                    <SkipForward className="h-4 w-4 fill-current" />
                  </button>
                </div>
              </div>

              <div className="pt-1.5">
                <WavyProgressBar
                  key={activeTrack.id}
                  value={isAudioLoading ? 0 : currentTime}
                  max={Math.max(1, duration)}
                  disabled={isAudioLoading}
                  isPlaying={isPlaying}
                  animated={progressBarAnimated}
                  motionStyle={progressBarStyle}
                  tipStyle={progressBarTip}
                  accentTheme={christmasMode ? 'christmas' : 'rose'}
                  ariaLabel="Progreso de canción"
                  onChange={onSeek}
                />
                <div className="mt-1 flex items-center justify-between font-mono-tabular text-[11px] text-slate-400">
                  <span>{formatDuration(isAudioLoading ? 0 : currentTime)}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPopupShowBarMenu((v) => !v);
                    }}
                    className={`press-spring flex items-center gap-1 rounded-lg px-2 py-0.5 font-sans text-[10px] font-semibold ${
                      popupShowBarMenu
                        ? 'bg-rose-600 text-white'
                        : 'bg-white/10 text-slate-200 hover:bg-white/20'
                    }`}
                  >
                    <Waves className="h-3 w-3" />
                    <span>
                      {progressBarAnimated
                        ? `${
                            PROGRESS_MOTION_OPTIONS.find((o) => o.id === progressBarStyle)?.label ||
                            'Serpiente'
                          }${
                            progressBarTip === 'house'
                              ? ' · Casita'
                              : progressBarTip === 'tree'
                              ? ' · Árbol'
                              : progressBarTip === 'snowman'
                              ? ' · Muñeco'
                              : progressBarTip === 'ornament'
                              ? ' · Esfera'
                              : ''
                          }`
                        : 'Barra recta'}
                    </span>
                  </button>
                  <span>{formatDuration(duration)}</span>
                </div>
                {popupShowBarMenu && (
                  <div className="anim-popover-enter mt-2">
                    <ProgressStyleSelector
                      compact
                      animated={progressBarAnimated}
                      motionStyle={progressBarStyle}
                      tipStyle={progressBarTip}
                      liquidGlass={liquidGlass}
                      christmasSeasonActive={christmasSeasonActive}
                      onLockedChristmasTip={onChristmasLockedAttempt}
                      onToggleAnimated={onToggleProgressBarAnimated}
                      onChangeStyle={onChangeProgressBarStyle}
                      onChangeTip={onChangeProgressBarTip}
                    />
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-2.5">
                <div className="flex min-w-[180px] flex-1 items-center gap-2">
                  <Volume2 className="h-4 w-4 shrink-0 text-rose-300" />
                  <input
                    type="range"
                    min={0}
                    max={125}
                    value={Math.round(internalVolume * 100)}
                    onChange={(e) => onChangeInternalVolume(Number(e.target.value) / 100)}
                    aria-label="Volumen interno"
                    className="h-1.5 w-full accent-rose-500"
                  />
                  <span className="font-mono-tabular text-xs text-slate-200">
                    {Math.round(internalVolume * 100)}%
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setPopupShowEq((v) => !v)}
                  className={`press-spring flex min-h-[34px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold ${
                    popupShowEq ? 'bg-rose-600 text-white' : 'bg-white/10 text-slate-200 hover:bg-white/15'
                  }`}
                >
                  <Sliders className="h-3.5 w-3.5" />
                  <span>{popupShowEq ? 'Ocultar EQ 3D' : 'Mostrar EQ 3D'}</span>
                </button>
              </div>
            </div>

            {popupShowEq && (
              <div className="anim-popover-enter">
                <Equalizer3D
                  liquidGlass={liquidGlass}
                  christmasMode={christmasMode}
                  eq={eq}
                  isPlaying={isPlaying}
                  compact
                  onChangeEq={onChangeEq}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
