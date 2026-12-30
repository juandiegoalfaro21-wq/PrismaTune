import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bluetooth,
  Calculator,
  Calendar,
  Camera,
  Car,
  ChevronLeft,
  ChevronRight,
  Compass,
  Disc3,
  Download,
  Film,
  FlaskConical,
  GalleryHorizontalEnd,
  Globe,
  Grid,
  Home,
  Image as ImageIcon,
  Library,
  Lock,
  Mic,
  Music2,
  Plus,
  Podcast,
  Radio,
  Scissors,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Snowflake,
  Sparkles,
  Stethoscope,
  StickyNote,
  Timer,
  Trash2,
  TreePine,
  Wifi,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { APP_COLOR_PALETTES, CoverPalette } from '../services/colorExtractor';
import { AppModuleId, BluetoothDevice, CustomAppShortcut, IconStyleMode } from '../types/prismatune';
import { SnowCap } from './ChristmasDecorations';

interface AppLauncherGridProps {
  liquidGlass: boolean;
  christmasMode: boolean;
  christmasSeasonActive?: boolean;
  iconStyle?: IconStyleMode;
  trackCount: number;
  galleryCount: number;
  eventCount: number;
  notesCount: number;
  connectedBt: BluetoothDevice | null;
  launcherLock: boolean;
  customApps: CustomAppShortcut[];
  externalQuery?: string;
  onAddCustomApp: (app: CustomAppShortcut) => void;
  onRemoveCustomApp: (id: string) => void;
  onSelectApp: (id: AppModuleId) => void;
  onToggleChristmas: () => void;
  onPreviewPaletteChange?: (palette: CoverPalette) => void;
}

interface LauncherCardItem {
  key: string;
  kind: 'builtin' | 'custom';
  id: AppModuleId;
  customApp?: CustomAppShortcut;
  title: string;
  subtitle: string;
  gradient: string;
  accentGlow: string;
  icon: React.ReactNode;
  palette: CoverPalette;
}

function normalizeAppUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export const AppLauncherGrid: React.FC<AppLauncherGridProps> = ({
  liquidGlass,
  christmasMode,
  christmasSeasonActive = true,
  iconStyle = 'liquid',
  trackCount,
  galleryCount,
  eventCount,
  notesCount,
  connectedBt,
  launcherLock,
  customApps,
  externalQuery = '',
  onAddCustomApp,
  onRemoveCustomApp,
  onSelectApp,
  onToggleChristmas,
  onPreviewPaletteChange,
}) => {
  const [localQuery, setLocalQuery] = useState('');
  const [viewMode, setViewMode] = useState<'carousel' | 'grid'>('carousel');
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIosModal, setShowIosModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [activeCustomApp, setActiveCustomApp] = useState<CustomAppShortcut | null>(null);

  const combinedQuery = (externalQuery || localQuery).trim().toLowerCase();

  const builtInItems: LauncherCardItem[] = useMemo(
    () => [
      {
        key: 'radio',
        kind: 'builtin',
        id: 'radio',
        title: 'Radio FM',
        subtitle: 'Emisoras en vivo',
        gradient: 'from-cyan-500/70 via-sky-600/55 to-blue-950/90',
        accentGlow: 'rgba(6, 182, 212, 0.5)',
        icon: <Radio className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.radio,
      },
      {
        key: 'music',
        kind: 'builtin',
        id: 'music',
        title: 'Archivos y Carpetas',
        subtitle: `${trackCount} pistas · Todos los formatos`,
        gradient: 'from-pink-500/70 via-rose-600/55 to-rose-950/90',
        accentGlow: 'rgba(236, 72, 153, 0.5)',
        icon: <Music2 className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.music,
      },
      {
        key: 'eq3d',
        kind: 'builtin',
        id: 'eq3d',
        title: 'Ecualizador 3D',
        subtitle: '5 bandas y audio espacial',
        gradient: 'from-fuchsia-500/70 via-purple-600/55 to-rose-950/90',
        accentGlow: 'rgba(192, 38, 211, 0.5)',
        icon: <Sliders className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.eq3d,
      },
      {
        key: 'library',
        kind: 'builtin',
        id: 'library',
        title: 'Biblioteca Musical',
        subtitle: `${trackCount} pistas · Listas y álbumes`,
        gradient: 'from-rose-500/70 via-red-600/55 to-rose-950/90',
        accentGlow: 'rgba(244, 63, 94, 0.5)',
        icon: <Library className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.library,
      },
      {
        key: 'spotify',
        kind: 'builtin',
        id: 'spotify',
        title: 'Spotify',
        subtitle: 'Reproductor integrado',
        gradient: 'from-emerald-500/75 via-teal-600/55 to-emerald-950/92',
        accentGlow: 'rgba(29, 185, 84, 0.52)',
        icon: <Disc3 className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.spotify,
      },
      {
        key: 'soundcloud',
        kind: 'builtin',
        id: 'soundcloud',
        title: 'SoundCloud',
        subtitle: 'Streaming sin salir',
        gradient: 'from-orange-500/75 via-amber-600/55 to-orange-950/92',
        accentGlow: 'rgba(255, 102, 0, 0.52)',
        icon: <Radio className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.soundcloud,
      },
      {
        key: 'bluetooth',
        kind: 'builtin',
        id: 'bluetooth',
        title: 'Bluetooth',
        subtitle: connectedBt
          ? connectedBt.battery !== null
            ? `${connectedBt.name} · ${connectedBt.battery}%`
            : `${connectedBt.name} · Conectado`
          : 'Audio inalámbrico real',
        gradient: 'from-sky-400/70 via-blue-600/55 to-slate-950/92',
        accentGlow: 'rgba(56, 189, 248, 0.5)',
        icon: <Bluetooth className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.bluetooth,
      },
      {
        key: 'camera',
        kind: 'builtin',
        id: 'camera',
        title: 'Cámara',
        subtitle: 'Foto y video HD real',
        gradient: 'from-indigo-400/70 via-indigo-600/55 to-slate-950/92',
        accentGlow: 'rgba(99, 102, 241, 0.48)',
        icon: <Camera className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.camera,
      },
      {
        key: 'gallery',
        kind: 'builtin',
        id: 'gallery',
        title: 'Galería',
        subtitle: `${galleryCount} elementos guardados`,
        gradient: 'from-teal-400/70 via-cyan-600/55 to-slate-950/92',
        accentGlow: 'rgba(20, 184, 166, 0.48)',
        icon: <ImageIcon className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.gallery,
      },
      {
        key: 'recorder',
        kind: 'builtin',
        id: 'recorder',
        title: 'Grabadora de Voz',
        subtitle: 'Notas de audio reales',
        gradient: 'from-red-500/70 via-rose-700/55 to-neutral-950/92',
        accentGlow: 'rgba(239, 68, 68, 0.5)',
        icon: <Mic className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.recorder,
      },
      {
        key: 'calculator',
        kind: 'builtin',
        id: 'calculator',
        title: 'Calculadora',
        subtitle: 'Estándar y científica',
        gradient: 'from-amber-400/72 via-orange-600/55 to-stone-950/92',
        accentGlow: 'rgba(245, 158, 11, 0.5)',
        icon: <Calculator className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.calculator,
      },
      {
        key: 'calendar',
        kind: 'builtin',
        id: 'calendar',
        title: 'Calendario',
        subtitle: `${eventCount} eventos guardados`,
        gradient: 'from-rose-500/70 via-orange-600/52 to-neutral-950/92',
        accentGlow: 'rgba(225, 29, 72, 0.48)',
        icon: <Calendar className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.calendar,
      },
      {
        key: 'clock',
        kind: 'builtin',
        id: 'clock',
        title: 'Reloj y Timer',
        subtitle: 'Cronómetro y alarma',
        gradient: 'from-violet-500/70 via-indigo-600/55 to-slate-950/92',
        accentGlow: 'rgba(139, 92, 246, 0.48)',
        icon: <Timer className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.clock,
      },
      {
        key: 'notes',
        kind: 'builtin',
        id: 'notes',
        title: 'Notas Rápidas',
        subtitle: `${notesCount} notas guardadas`,
        gradient: 'from-yellow-400/70 via-amber-600/55 to-stone-950/92',
        accentGlow: 'rgba(234, 179, 8, 0.48)',
        icon: <StickyNote className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.notes,
      },
      {
        key: 'compass',
        kind: 'builtin',
        id: 'compass',
        title: 'Brújula y Luz',
        subtitle: 'Orientación y linterna',
        gradient: 'from-lime-400/68 via-emerald-600/55 to-neutral-950/92',
        accentGlow: 'rgba(132, 204, 22, 0.46)',
        icon: <Compass className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.compass,
      },
      {
        key: 'connect',
        kind: 'builtin',
        id: 'connect',
        title: 'Conectar Hub',
        subtitle: 'Radio · BT · Streaming',
        gradient: 'from-orange-500/68 via-rose-600/52 to-neutral-950/92',
        accentGlow: 'rgba(249, 115, 22, 0.48)',
        icon: <Globe className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.connect,
      },
      {
        key: 'clickwheel',
        kind: 'builtin',
        id: 'clickwheel',
        title: 'Consola Click Wheel',
        subtitle: 'Modo clásico PrismaTune',
        gradient: 'from-rose-600/75 via-red-700/55 to-neutral-950/92',
        accentGlow: 'rgba(225, 29, 72, 0.52)',
        icon: <Disc3 className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.clickwheel,
      },
      {
        key: 'home',
        kind: 'builtin',
        id: 'home',
        title: 'Cover Flow Música',
        subtitle: 'Pantalla principal flotante',
        gradient: 'from-amber-400/75 via-rose-500/55 to-neutral-950/92',
        accentGlow: 'rgba(245, 146, 28, 0.52)',
        icon: <Home className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.home,
      },
      {
        key: 'video',
        kind: 'builtin',
        id: 'video',
        title: 'Video Local',
        subtitle: 'MP4, WebM y MOV',
        gradient: 'from-indigo-500/75 via-blue-700/55 to-slate-950/92',
        accentGlow: 'rgba(99, 102, 241, 0.5)',
        icon: <Film className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.video,
      },
      {
        key: 'carmode',
        kind: 'builtin',
        id: 'carmode',
        title: 'Modo Coche',
        subtitle: 'Botones gigantes y alto contraste',
        gradient: 'from-emerald-500/75 via-green-700/55 to-slate-950/92',
        accentGlow: 'rgba(16, 185, 129, 0.5)',
        icon: <Car className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.carmode,
      },
      {
        key: 'cutter',
        kind: 'builtin',
        id: 'cutter',
        title: 'Cortador de Tonos',
        subtitle: 'Recorta y exporta WAV real',
        gradient: 'from-pink-500/75 via-fuchsia-700/55 to-slate-950/92',
        accentGlow: 'rgba(236, 72, 153, 0.5)',
        icon: <Scissors className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.cutter,
      },
      {
        key: 'wifi',
        kind: 'builtin',
        id: 'wifi',
        title: 'Transferencia Wi-Fi',
        subtitle: 'Recibe música desde PC o móvil',
        gradient: 'from-cyan-500/75 via-teal-700/55 to-slate-950/92',
        accentGlow: 'rgba(6, 182, 212, 0.5)',
        icon: <Wifi className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.wifi,
      },
      {
        key: 'studio',
        kind: 'builtin',
        id: 'studio',
        title: 'Estudio Musical',
        subtitle: 'Piano, 10 voces, ritmos, afinador',
        gradient: 'from-violet-500/75 via-fuchsia-700/55 to-slate-950/92',
        accentGlow: 'rgba(168, 85, 247, 0.52)',
        icon: <Music2 className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.studio,
      },
      {
        key: 'prismalabs',
        kind: 'builtin',
        id: 'prismalabs',
        title: 'Prisma Labs',
        subtitle: '15 experiencias IA, 360°, AR y DSP',
        gradient: 'from-fuchsia-500/80 via-violet-700/60 to-slate-950/92',
        accentGlow: 'rgba(217, 70, 239, 0.58)',
        icon: <FlaskConical className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.prismalabs,
      },
      {
        key: 'discover',
        kind: 'builtin',
        id: 'discover',
        title: 'Descubrir & IA',
        subtitle: 'Asistente IA, BPM, acordes y géneros',
        gradient: 'from-amber-500/75 via-rose-700/55 to-slate-950/92',
        accentGlow: 'rgba(245, 158, 11, 0.5)',
        icon: <Sparkles className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.discover,
      },
      {
        key: 'podcasts',
        kind: 'builtin',
        id: 'podcasts',
        title: 'Podcasts & Audio',
        subtitle: 'Feeds RSS reales y audiolibros',
        gradient: 'from-orange-500/75 via-amber-800/55 to-slate-950/92',
        accentGlow: 'rgba(249, 115, 22, 0.5)',
        icon: <Podcast className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.podcasts,
      },
      {
        key: 'stats',
        kind: 'builtin',
        id: 'stats',
        title: 'Estadísticas',
        subtitle: 'Top artistas, ficha técnica y M3U8',
        gradient: 'from-sky-500/75 via-indigo-700/55 to-slate-950/92',
        accentGlow: 'rgba(56, 189, 248, 0.5)',
        icon: <BarChart3 className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.stats,
      },
      {
        key: 'diagnostics',
        kind: 'builtin',
        id: 'diagnostics',
        title: 'Diagnóstico',
        subtitle: 'Audio, batería, permisos y backup',
        gradient: 'from-teal-500/75 via-emerald-700/55 to-slate-950/92',
        accentGlow: 'rgba(20, 184, 166, 0.48)',
        icon: <Stethoscope className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.diagnostics,
      },
      {
        key: 'settings',
        kind: 'builtin',
        id: 'settings',
        title: 'Configuración',
        subtitle: liquidGlass ? 'Liquid Glass activo' : 'Modo plano oscuro',
        gradient: 'from-slate-400/65 via-slate-600/55 to-slate-950/92',
        accentGlow: 'rgba(148, 163, 184, 0.42)',
        icon: <Settings className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.settings,
      },
    ],
    [trackCount, galleryCount, eventCount, notesCount, connectedBt, liquidGlass]
  );

  const customItems: LauncherCardItem[] = useMemo(
    () =>
      customApps.map((c) => ({
        key: c.id,
        kind: 'custom',
        id: 'launcher',
        customApp: c,
        title: c.name,
        subtitle: c.subtitle,
        gradient: 'from-rose-500/70 via-pink-600/50 to-slate-950/92',
        accentGlow: 'rgba(255, 45, 85, 0.48)',
        icon: <Globe className="h-12 w-12" />,
        palette: APP_COLOR_PALETTES.library,
      })),
    [customApps]
  );

  const allItems = useMemo(() => {
    const combined = [...builtInItems, ...customItems];
    if (!combinedQuery) return combined;
    return combined.filter(
      (item) =>
        item.title.toLowerCase().includes(combinedQuery) ||
        item.subtitle.toLowerCase().includes(combinedQuery)
    );
  }, [builtInItems, customItems, combinedQuery]);

  // 3D Cover Flow carousel state
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [dragPx, setDragPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [stageWidth, setStageWidth] = useState(900);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{ x: number; pointerId: number; moved: boolean } | null>(null);
  const suppressClickRef = useRef(false);
  const suppressTimerRef = useRef<number | null>(null);
  const wheelLockRef = useRef(0);

  useEffect(() => {
    return () => {
      if (suppressTimerRef.current !== null) {
        window.clearTimeout(suppressTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => setStageWidth(Math.max(320, el.clientWidth));
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [viewMode]);

  const stepPx = Math.min(234, Math.max(142, stageWidth * 0.24));

  useEffect(() => {
    setFocusedIndex((prev) =>
      allItems.length === 0 ? 0 : Math.max(0, Math.min(allItems.length - 1, prev))
    );
  }, [allItems.length]);

  const fractionalIndex = focusedIndex - dragPx / Math.max(120, stepPx);
  const liveCenterIndex =
    allItems.length === 0
      ? 0
      : Math.max(0, Math.min(allItems.length - 1, Math.round(fractionalIndex)));
  const focusedItem = allItems[liveCenterIndex] || null;

  // Sync aurora background color with centered app card in real time!
  useEffect(() => {
    if (viewMode === 'carousel' && focusedItem && onPreviewPaletteChange) {
      onPreviewPaletteChange(focusedItem.palette);
    }
  }, [focusedItem, onPreviewPaletteChange, viewMode]);

  const commitIndex = useCallback(
    (nextIdx: number) => {
      if (allItems.length === 0) return;
      setFocusedIndex(Math.max(0, Math.min(allItems.length - 1, nextIdx)));
    },
    [allItems.length]
  );

  const openItem = useCallback(
    (item: LauncherCardItem) => {
      if (item.kind === 'custom' && item.customApp) {
        setActiveCustomApp(item.customApp);
      } else {
        onSelectApp(item.id);
      }
    },
    [onSelectApp]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragStartRef.current = { x: e.clientX, pointerId: e.pointerId, moved: false };
    setIsDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    const dx = e.clientX - start.x;
    if (Math.abs(dx) > 6) start.moved = true;
    const dampedLeft = focusedIndex === 0 && dx > 0 ? dx * 0.3 : dx;
    const damped =
      focusedIndex === allItems.length - 1 && dx < 0 ? dx * 0.3 : dampedLeft;
    setDragPx(damped);
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const start = dragStartRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const didMove = start.moved;
    dragStartRef.current = null;
    setIsDragging(false);
    setDragPx(0);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    if (didMove) {
      suppressClickRef.current = true;
      if (suppressTimerRef.current !== null) window.clearTimeout(suppressTimerRef.current);
      suppressTimerRef.current = window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 120);
    }
    if (didMove && Math.abs(dx) > 38) {
      const steps = Math.max(1, Math.round(Math.abs(dx) / Math.max(130, stepPx * 0.92)));
      commitIndex(focusedIndex + (dx < 0 ? steps : -steps));
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(delta) < 12) return;
    const now = performance.now();
    if (now - wheelLockRef.current < 150) return;
    wheelLockRef.current = now;
    if (delta > 0) commitIndex(focusedIndex + 1);
    else commitIndex(focusedIndex - 1);
  };

  useEffect(() => {
    if (viewMode !== 'carousel') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'ArrowRight') commitIndex(focusedIndex + 1);
      else if (e.key === 'ArrowLeft') commitIndex(focusedIndex - 1);
      else if (e.key === 'Enter' && focusedItem) openItem(focusedItem);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [commitIndex, focusedIndex, focusedItem, openItem, viewMode]);

  const handleCreateCustomApp = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    const normalized = normalizeAppUrl(newUrl);
    if (!name || !normalized) {
      setFormError('Escribe un nombre y una dirección web válida.');
      return;
    }
    try {
      const parsed = new URL(normalized);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        setFormError('Solo se admiten enlaces http o https.');
        return;
      }
      onAddCustomApp({
        id: `custom-${Date.now()}`,
        name,
        url: parsed.toString(),
        subtitle: newSubtitle.trim() || parsed.hostname,
        addedAt: Date.now(),
      });
      setNewName('');
      setNewUrl('');
      setNewSubtitle('');
      setFormError(null);
      setShowAddModal(false);
    } catch {
      setFormError('La URL ingresada no es válida.');
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-3 px-4 pt-2 pb-28 sm:pb-32">
      {/* Compact Header & Controls */}
      <div className="mx-auto flex w-full max-w-[960px] flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 className="font-display text-xl font-bold text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)] sm:text-2xl">
            Aplicaciones
          </h2>
          <p className="text-xs text-white/72">
            {launcherLock
              ? `${allItems.length} herramientas · Modo Launcher activo`
              : `${allItems.length} integradas · Desliza y toca para abrir`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Carousel / Grid View Toggle */}
          <div className="liquid-glass-embedded-pill flex items-center rounded-full p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('carousel')}
              aria-pressed={viewMode === 'carousel'}
              className={`press-spring flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold ${
                viewMode === 'carousel'
                  ? 'bg-white/24 text-white shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.45)]'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              <GalleryHorizontalEnd className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Carrusel</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-pressed={viewMode === 'grid'}
              className={`press-spring flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold ${
                viewMode === 'grid'
                  ? 'bg-white/24 text-white shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.45)]'
                  : 'text-white/70 hover:text-white'
              }`}
            >
              <Grid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Lista</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setShowAddModal(true);
            }}
            className="press-spring flex h-9 items-center gap-1.5 rounded-full border border-white/25 bg-white/16 px-3.5 text-xs font-semibold text-white backdrop-blur-xl hover:bg-white/26"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Agregar</span>
          </button>

          <button
            type="button"
            onClick={onToggleChristmas}
            aria-pressed={christmasMode}
            aria-disabled={!christmasSeasonActive || undefined}
            title={
              !christmasSeasonActive
                ? 'Modo Navideño bloqueado: solo disponible del 1 al 25 de diciembre'
                : christmasMode
                ? 'Desactivar Modo Navideño'
                : 'Activar Modo Navideño'
            }
            className={`press-spring flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold ${
              !christmasSeasonActive
                ? 'cursor-not-allowed border border-white/12 bg-white/[0.06] text-white/55 hover:border-amber-300/35 hover:text-amber-200'
                : christmasMode
                ? 'border border-sky-200/55 bg-gradient-to-r from-emerald-600/85 to-rose-600/85 text-white shadow-[0_0_16px_rgba(52,211,153,0.38)]'
                : 'border border-white/20 bg-white/12 text-white hover:bg-white/20'
            }`}
          >
            {!christmasSeasonActive ? (
              <Lock className="h-3.5 w-3.5 text-amber-300/85" />
            ) : christmasMode ? (
              <TreePine className="h-3.5 w-3.5 text-amber-200" />
            ) : (
              <Snowflake className="h-3.5 w-3.5 text-sky-200" />
            )}
            <span className="hidden sm:inline">
              {!christmasSeasonActive ? '1–25 dic' : christmasMode ? 'Navidad ON' : 'Navidad'}
            </span>
          </button>

          {!isInstalled && (isInstallable || isIOS) && (
            <button
              type="button"
              onClick={() => (isInstallable ? install() : setShowIosModal(true))}
              className="press-spring flex h-9 items-center gap-1.5 rounded-full border border-white/25 bg-white/14 px-3 text-xs font-semibold text-white hover:bg-white/24"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Instalar</span>
            </button>
          )}

          {launcherLock && (
            <span className="hidden items-center gap-1 text-xs font-medium text-sky-200 lg:flex">
              <ShieldCheck className="h-4 w-4" />
              <span>Kiosco</span>
            </span>
          )}
        </div>
      </div>

      {/* Inline filter bar when in Grid mode or when no external query */}
      {viewMode === 'grid' && !externalQuery && (
        <div className="mx-auto flex w-full max-w-[960px] items-center gap-2 rounded-full border border-white/20 bg-black/28 px-3.5 py-2 backdrop-blur-xl">
          <Search className="h-4 w-4 shrink-0 text-white/65" />
          <input
            type="search"
            value={localQuery}
            onChange={(e) => setLocalQuery(e.target.value)}
            placeholder="Filtrar aplicaciones..."
            className="w-full bg-transparent text-xs text-white placeholder:text-white/55 focus:outline-none"
          />
          {localQuery && (
            <button
              type="button"
              onClick={() => setLocalQuery('')}
              aria-label="Limpiar filtro"
              className="text-white/65 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* VIEW 1: 3D COVER FLOW APPS CAROUSEL (Matches Music Home Screen!) */}
      {viewMode === 'carousel' ? (
        <div className="flex flex-1 flex-col items-center justify-center select-none">
          {allItems.length === 0 ? (
            <p className="text-sm text-white/75">No se encontraron aplicaciones para esa búsqueda.</p>
          ) : (
            <>
              <div
                ref={stageRef}
                role="region"
                aria-roledescription="carrusel"
                aria-label="Carrusel de aplicaciones PrismaTune"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={finishDrag}
                onPointerCancel={finishDrag}
                onWheel={handleWheel}
                className="coverflow-stage-perspective relative flex h-[315px] w-full max-w-[1140px] touch-pan-y items-center justify-center overflow-visible sm:h-[370px] [@media(orientation:landscape)_and_(max-height:540px)]:h-[205px]"
              >
                {allItems.length > 1 && focusedIndex > 0 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      commitIndex(focusedIndex - 1);
                    }}
                    aria-label="Aplicación anterior"
                    className="press-spring hidden md:flex absolute left-2 lg:left-6 z-40 h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/28 text-white backdrop-blur-xl hover:bg-white/22"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                )}

                {allItems.length > 1 && focusedIndex < allItems.length - 1 && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      commitIndex(focusedIndex + 1);
                    }}
                    aria-label="Siguiente aplicación"
                    className="press-spring hidden md:flex absolute right-2 lg:right-6 z-40 h-11 w-11 items-center justify-center rounded-full border border-white/25 bg-black/28 text-white backdrop-blur-xl hover:bg-white/22"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                )}

                {allItems.map((item, idx) => {
                  const offset = idx - fractionalIndex;
                  const absOffset = Math.abs(offset);
                  if (absOffset > 3.2) return null;

                  const isCenter = absOffset < 0.45;
                  const translateX =
                    absOffset <= 1
                      ? offset * stepPx
                      : Math.sign(offset) * (stepPx + (absOffset - 1) * (stepPx * 0.62));
                  const translateZ = -Math.min(absOffset, 3) * 112;
                  const rotateY = Math.max(-34, Math.min(34, -offset * 22));
                  const scale = Math.max(0.62, 1 - Math.min(absOffset, 3) * 0.145);
                  const opacity = Math.max(0.24, 1 - absOffset * 0.28);
                  const blurPx = absOffset < 0.35 ? 0 : Math.min(5.5, (absOffset - 0.25) * 2.1);
                  const zIndex = Math.round(30 - absOffset * 6);

                  return (
                    <div
                      key={item.key}
                      style={{
                        transform: `translate3d(${translateX.toFixed(1)}px, 0, ${translateZ.toFixed(1)}px) rotateY(${rotateY.toFixed(1)}deg) scale(${scale.toFixed(3)})`,
                        opacity,
                        filter: blurPx > 0.1 ? `blur(${blurPx.toFixed(1)}px)` : 'none',
                        zIndex,
                        transition: isDragging
                          ? 'filter 180ms ease, opacity 180ms ease'
                          : 'transform 560ms cubic-bezier(0.22, 1.12, 0.36, 1), opacity 420ms ease, filter 420ms ease',
                      }}
                      className="absolute"
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isDragging || suppressClickRef.current) return;
                          if (idx === focusedIndex) {
                            openItem(item);
                          } else {
                            commitIndex(idx);
                          }
                        }}
                        style={{
                          boxShadow: isCenter
                            ? `inset 0 1.5px 1px rgba(255,255,255,0.62), 0 34px 68px -14px rgba(0,0,0,0.72), 0 0 54px -14px ${item.accentGlow}`
                            : undefined,
                        }}
                        className={`group relative flex h-[288px] w-[216px] flex-col items-center justify-between overflow-hidden rounded-[26px] bg-gradient-to-br ${item.gradient} p-6 text-center backdrop-blur-2xl sm:h-[340px] sm:w-[254px] [@media(orientation:landscape)_and_(max-height:540px)]:h-[192px] [@media(orientation:landscape)_and_(max-height:540px)]:w-[144px] [@media(orientation:landscape)_and_(max-height:540px)]:p-3 ${
                          isCenter
                            ? 'coverflow-card-active cursor-pointer'
                            : 'coverflow-card-side cursor-pointer'
                        }`}
                      >
                        {liquidGlass && (
                          <span
                            aria-hidden="true"
                            className="glass-specular-sheen pointer-events-none absolute inset-0 opacity-70"
                          />
                        )}
                        {christmasMode && isCenter && <SnowCap className="h-3.5 opacity-95" />}

                        <div
                          className={`mt-8 flex h-24 w-24 items-center justify-center bg-white/15 text-white transition-transform duration-300 ease-[cubic-bezier(0.22,1.2,0.36,1)] group-hover:scale-108 sm:h-28 sm:w-28 ${
                            iconStyle === 'christmas3d' && christmasSeasonActive
                              ? 'icon-style-christmas3d'
                              : iconStyle === 'ios27'
                              ? 'icon-style-ios27'
                              : 'icon-style-liquid'
                          }`}
                        >
                          {item.icon}
                        </div>

                        <div className="relative z-10 w-full">
                          <div className="font-display text-lg font-bold tracking-tight text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)] sm:text-xl">
                            {item.title}
                          </div>
                          <div className="mt-1 text-xs font-medium text-white/82">
                            {item.subtitle}
                          </div>
                          {isCenter && (
                            <div className="mt-3 inline-flex items-center rounded-full border border-white/35 bg-white/18 px-3.5 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
                              Abrir
                            </div>
                          )}
                        </div>
                      </button>

                      {item.kind === 'custom' && item.customApp && isCenter && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onRemoveCustomApp(item.customApp!.id);
                          }}
                          aria-label={`Quitar ${item.title}`}
                          className="press-spring absolute top-3 right-3 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-black/45 text-white/85 hover:bg-rose-500/70 hover:text-white"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-2 flex items-center gap-2 text-xs text-white/75">
                <span className="font-mono-tabular">
                  {focusedIndex + 1} / {allItems.length}
                </span>
                <span aria-hidden="true">·</span>
                <span>Toca la tarjeta central para abrir</span>
              </div>
            </>
          )}
        </div>
      ) : (
        /* VIEW 2: Classic Responsive Liquid Glass Grid */
        <div className="mx-auto grid w-full max-w-[960px] grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {allItems.map((item, idx) => (
            <div
              key={item.key}
              style={{ '--stagger': Math.min(idx, 12) } as React.CSSProperties}
              className="anim-card-stagger relative"
            >
              <button
                type="button"
                onClick={() => openItem(item)}
                className={`press-spring group relative flex min-h-[112px] w-full flex-col items-start justify-between overflow-hidden rounded-2xl p-3.5 text-left ${
                  liquidGlass ? 'glass-surface-subtle hover:bg-white/14' : 'flat-surface-subtle hover:bg-[#232732]'
                } ${christmasMode ? 'christmas-shell-frost' : ''}`}
              >
                {christmasMode && <SnowCap className="opacity-90" />}
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${item.gradient} border border-white/28 text-white shadow-[0_8px_18px_-6px_rgba(0,0,0,0.55)] transition-transform duration-200 group-hover:scale-108`}
                >
                  <span className="scale-[0.5]">{item.icon}</span>
                </div>
                <div className="mt-2.5 w-full">
                  <div className="truncate font-display text-sm font-semibold text-white">
                    {item.title}
                  </div>
                  <div className="truncate text-[11px] text-white/70">{item.subtitle}</div>
                </div>
              </button>

              {item.kind === 'custom' && item.customApp && (
                <button
                  type="button"
                  onClick={() => onRemoveCustomApp(item.customApp!.id)}
                  aria-label={`Quitar ${item.title}`}
                  className="press-spring absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/45 text-white/80 hover:bg-rose-500/70 hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add Custom App Modal */}
      {showAddModal && (
        <div className="anim-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
          <form
            onSubmit={handleCreateCustomApp}
            className={`anim-sheet-enter w-full max-w-sm rounded-3xl p-5 ${
              liquidGlass ? 'liquid-glass-bottom-dock' : 'flat-surface'
            }`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-white">
                Agregar aplicación web
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-white/75">
              Agrega cualquier sitio o servicio web para abrirlo y usarlo directo dentro de PrismaTune.
            </p>
            <div className="mt-3 flex flex-col gap-2.5">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nombre (ej. YouTube Music, Podcast...)"
                className="rounded-2xl border border-white/20 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder:text-white/55 focus:outline-none"
              />
              <input
                type="text"
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="URL (ej. https://...)"
                className="rounded-2xl border border-white/20 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder:text-white/55 focus:outline-none"
              />
              <input
                type="text"
                value={newSubtitle}
                onChange={(e) => setNewSubtitle(e.target.value)}
                placeholder="Descripción corta (opcional)"
                className="rounded-2xl border border-white/20 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder:text-white/55 focus:outline-none"
              />
              {formError && <p className="text-xs text-amber-300">{formError}</p>}
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="press-spring min-h-[42px] flex-1 rounded-2xl bg-white/12 text-xs font-semibold text-white"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="press-spring min-h-[42px] flex-1 rounded-2xl bg-[#ff2d55] text-xs font-semibold text-white hover:brightness-110"
              >
                Guardar App
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Embedded Custom App Viewer Modal */}
      {activeCustomApp && (
        <div className="anim-backdrop-enter fixed inset-0 z-50 flex flex-col bg-black/92 backdrop-blur-md">
          <div className="flex h-12 items-center justify-between border-b border-white/15 bg-black/65 px-4">
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-white">{activeCustomApp.name}</div>
              <div className="truncate text-[10px] text-white/60">{activeCustomApp.url}</div>
            </div>
            <button
              type="button"
              onClick={() => setActiveCustomApp(null)}
              className="press-spring flex h-9 items-center gap-1.5 rounded-full bg-white/15 px-3 text-xs font-semibold text-white"
            >
              <X className="h-4 w-4" />
              <span>Cerrar</span>
            </button>
          </div>
          {(() => {
            let safeUrl: string | null = null;
            try {
              const parsed = new URL(activeCustomApp.url);
              if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
                safeUrl = parsed.toString();
              }
            } catch {
              safeUrl = null;
            }
            return safeUrl ? (
              <iframe
                src={safeUrl}
                title={activeCustomApp.name}
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                className="h-full w-full flex-1 border-0 bg-white"
              />
            ) : (
              <div className="flex flex-1 items-center justify-center p-6 text-center text-sm text-amber-200">
                Dirección no válida. Solo se permiten enlaces http o https.
              </div>
            );
          })()}
        </div>
      )}

      {showIosModal && (
        <div className="anim-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div
            className={`anim-sheet-enter w-full max-w-sm rounded-3xl p-6 ${
              liquidGlass ? 'liquid-glass-bottom-dock' : 'flat-surface'
            }`}
          >
            <h3 className="font-display text-lg font-semibold text-white">
              Instalar PrismaTune en iOS
            </h3>
            <p className="mt-2 text-sm text-white/85">
              1. Toca el botón <strong>Compartir</strong> en Safari.
              <br />
              2. Selecciona <strong>Añadir a pantalla de inicio</strong> para usarlo en modo
              pantalla completa.
            </p>
            <button
              type="button"
              onClick={() => setShowIosModal(false)}
              className="press-spring mt-4 min-h-[44px] w-full rounded-xl bg-[#ff2d55] py-2.5 text-sm font-semibold text-white"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
