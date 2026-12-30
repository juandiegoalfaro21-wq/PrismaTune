import React, { useEffect, useRef, useState } from 'react';
import {
  Battery,
  Bluetooth,
  Car,
  ChevronLeft,
  ChevronRight,
  Clock,
  Disc3,
  Film,
  FolderPlus,
  Headphones,
  LayoutGrid,
  Library,
  Lock,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  MoreHorizontal,
  Music2,
  Radio,
  Scissors,
  Search,
  Sliders,
  Snowflake,
  Sparkles,
  Stethoscope,
  TreePine,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import { AppModuleId, BluetoothDevice } from '../types/prismatune';

interface FloatingTopBarProps {
  activeModule: AppModuleId;
  liquidGlass: boolean;
  christmasMode: boolean;
  christmasSeasonActive: boolean;
  isOnline: boolean;
  batteryLevel: number | null;
  isCharging: boolean;
  connectedBt: BluetoothDevice | null;
  isFullscreen: boolean;
  internalVolume: number;
  internalMuted: boolean;
  searchQuery: string;
  canGoBack: boolean;
  canGoForward: boolean;
  onGoBack: () => void;
  onGoForward: () => void;
  onSearchChange: (q: string) => void;
  onNavigate: (module: AppModuleId) => void;
  onChangeInternalVolume: (next: number) => void;
  onToggleInternalMute: () => void;
  onToggleChristmas: () => void;
  onToggleLiquidGlass: () => void;
  onToggleFullscreen: () => void;
  onOpenAmbientClock?: () => void;
  onOpenQueue?: () => void;
}

export const FloatingTopBar: React.FC<FloatingTopBarProps> = ({
  activeModule,
  liquidGlass,
  christmasMode,
  christmasSeasonActive,
  isOnline,
  batteryLevel,
  isCharging,
  connectedBt,
  isFullscreen,
  internalVolume,
  internalMuted,
  searchQuery,
  canGoBack,
  canGoForward,
  onGoBack,
  onGoForward,
  onSearchChange,
  onNavigate,
  onChangeInternalVolume,
  onToggleInternalMute,
  onToggleChristmas,
  onToggleLiquidGlass,
  onToggleFullscreen,
  onOpenAmbientClock,
  onOpenQueue,
}) => {
  const [showVolPopover, setShowVolPopover] = useState(false);
  const [showMenuPopover, setShowMenuPopover] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [isListeningVoice, setIsListeningVoice] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showVolPopover && !showMenuPopover) return;
    const onPointerDown = (e: PointerEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setShowVolPopover(false);
        setShowMenuPopover(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowVolPopover(false);
        setShowMenuPopover(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showVolPopover, showMenuPopover]);

  const startVoiceSearch = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      setVoiceNote('Búsqueda por voz no disponible en este navegador.');
      window.setTimeout(() => setVoiceNote(null), 2600);
      return;
    }
    try {
      const rec = new Rec();
      rec.lang = 'es-CR';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setIsListeningVoice(true);
      setVoiceNote('Escuchando… di el nombre de la canción o app');
      rec.onresult = (e) => {
        const transcript = e.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          onSearchChange(transcript);
          setMobileSearchOpen(true);
        }
        setVoiceNote(transcript ? `Buscando: «${transcript}»` : null);
        window.setTimeout(() => setVoiceNote(null), 2000);
      };
      rec.onerror = () => {
        setIsListeningVoice(false);
        setVoiceNote('No se pudo usar el micrófono.');
        window.setTimeout(() => setVoiceNote(null), 2200);
      };
      rec.onend = () => {
        setIsListeningVoice(false);
      };
      rec.start();
    } catch {
      setIsListeningVoice(false);
      setVoiceNote('No se pudo iniciar el micrófono.');
      window.setTimeout(() => setVoiceNote(null), 2200);
    }
  };

  const volPercent = internalMuted ? 0 : Math.round(internalVolume * 100);
  const isAppsView = activeModule === 'launcher';

  const renderBatteryBadge = () => {
    if (batteryLevel === null) {
      return (
        <span
          className="flex items-center gap-1 font-mono-tabular text-[11px] text-white/60"
          title="Batería real no disponible en este navegador"
        >
          <Battery className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">N/D</span>
        </span>
      );
    }
    const isLow = batteryLevel <= 20;
    const isMedium = batteryLevel > 20 && batteryLevel < 50;
    const color = isCharging
      ? 'text-emerald-300'
      : isLow
      ? 'text-rose-400'
      : isMedium
      ? 'text-amber-300'
      : 'text-emerald-300';
    const fillBg = isCharging
      ? 'bg-emerald-400'
      : isLow
      ? 'bg-rose-500'
      : isMedium
      ? 'bg-amber-400'
      : 'bg-emerald-400';

    return (
      <span
        className={`flex items-center gap-1 font-mono-tabular text-[11px] font-semibold ${color}`}
        title={`Batería real: ${batteryLevel}%${isCharging ? ' (Cargando)' : ''}`}
        aria-label={`Batería ${batteryLevel}%${isCharging ? ' cargando' : ''}`}
      >
        <span className="relative flex h-3 w-5 items-center rounded-[3px] border border-current/75 p-[1px]">
          <span
            className={`h-full rounded-[1.5px] transition-[width] duration-300 ${fillBg}`}
            style={{ width: `${Math.max(8, Math.min(100, batteryLevel))}%` }}
          />
          {isCharging && (
            <Zap className="absolute top-1/2 left-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 fill-white text-slate-950" />
          )}
        </span>
        <span className="text-white/90">{batteryLevel}%</span>
      </span>
    );
  };

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-40 flex flex-col items-center px-3 pt-2.5 sm:px-5 sm:pt-3.5">
      <div
        ref={barRef}
        className={`pointer-events-auto relative flex h-12 w-full max-w-[980px] items-center justify-between gap-1.5 rounded-full px-2 sm:h-[52px] sm:gap-2.5 sm:px-2.5 ${
          liquidGlass
            ? 'liquid-glass-topbar'
            : 'border border-white/15 bg-[#14161e]/92 shadow-2xl'
        }`}
      >
        {/* Left: Brand Prism + Back/Forward Nav */}
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            title="PrismaTune · Inicio Cover Flow"
            aria-label="Inicio PrismaTune"
            className={`press-spring flex h-8 w-8 items-center justify-center rounded-full sm:h-9 sm:w-9 ${
              activeModule === 'home'
                ? 'bg-white/24 text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.55)]'
                : 'bg-white/10 text-white/85 hover:bg-white/20'
            }`}
          >
            <Music2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            disabled={!canGoBack}
            onClick={onGoBack}
            aria-label="Atrás"
            className="press-spring hidden h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white/90 hover:bg-white/22 disabled:opacity-35 sm:flex"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={!canGoForward}
            onClick={onGoForward}
            aria-label="Adelante"
            className="press-spring hidden h-8 w-8 items-center justify-center rounded-full bg-white/10 text-white/90 hover:bg-white/22 disabled:opacity-35 sm:flex"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Center Recessed Search Bar (Desktop/Tablet inline, Mobile toggle button) */}
        <div className="liquid-glass-search-inset hidden h-8.5 flex-1 max-w-[390px] items-center gap-2 rounded-full px-3 transition focus-within:border-white/40 sm:flex">
          <Search className="h-3.5 w-3.5 shrink-0 text-white/65" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={
              isAppsView
                ? 'Buscar aplicación o herramienta...'
                : 'Buscar canciones, artistas o álbumes...'
            }
            className="w-full bg-transparent text-xs font-medium text-white placeholder:text-white/55 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Limpiar búsqueda"
              className="text-white/60 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={startVoiceSearch}
            title="Buscar por voz"
            aria-label="Buscar por voz"
            className={`press-spring flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
              isListeningVoice ? 'bg-rose-500 text-white animate-pulse' : 'text-white/70 hover:bg-white/15 hover:text-white'
            }`}
          >
            {isListeningVoice ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
          </button>
        </div>

        {/* Right Controls: Search (mobile), Volume, Radio, EQ, Add Music, Hidden Apps, Battery, Menu */}
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
          <button
            type="button"
            onClick={() => setMobileSearchOpen((v) => !v)}
            aria-label="Buscar"
            className={`press-spring flex h-8 w-8 items-center justify-center rounded-full sm:hidden ${
              mobileSearchOpen ? 'bg-white/25 text-white' : 'text-white/85 hover:bg-white/15'
            }`}
          >
            <Search className="h-4 w-4" />
          </button>

          {/* Internal App Volume Popover Trigger */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowMenuPopover(false);
                setShowVolPopover((v) => !v);
              }}
              title="Volumen interno de PrismaTune (independiente del teléfono)"
              aria-label="Volumen interno"
              className={`press-spring flex h-8 items-center gap-1 rounded-full px-2 text-[11px] font-mono-tabular font-semibold ${
                showVolPopover
                  ? 'bg-white/26 text-white'
                  : 'text-white/88 hover:bg-white/16 hover:text-white'
              }`}
            >
              {internalMuted || internalVolume === 0 ? (
                <VolumeX className="h-4 w-4 text-rose-300" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
              <span className="hidden md:inline">{volPercent}%</span>
            </button>

            {showVolPopover && (
              <div
                className={`anim-popover-enter fixed sm:absolute top-16 sm:top-12 right-3 sm:right-0 z-50 w-64 rounded-3xl p-4 ${
                  liquidGlass ? 'liquid-glass-bottom-dock' : 'flat-surface'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-semibold text-white">Volumen interno</div>
                    <div className="text-[10px] text-white/65">
                      Independiente del volumen del teléfono
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs font-bold text-white">
                    {volPercent}%
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={onToggleInternalMute}
                    aria-label={internalMuted ? 'Activar sonido' : 'Silenciar'}
                    className="press-spring flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/16 text-white hover:bg-white/25"
                  >
                    {internalMuted || internalVolume === 0 ? (
                      <VolumeX className="h-4 w-4 text-rose-300" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={125}
                    value={Math.round(internalVolume * 100)}
                    onChange={(e) => onChangeInternalVolume(Number(e.target.value) / 100)}
                    aria-label="Deslizador de volumen interno"
                    className="w-full accent-white"
                  />
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('radio')}
            title="Radio FM en vivo"
            aria-label="Abrir Radio FM"
            className={`press-spring flex h-8 w-8 items-center justify-center rounded-full sm:h-9 sm:w-9 ${
              activeModule === 'radio'
                ? 'bg-white/26 text-white'
                : 'text-white/85 hover:bg-white/16 hover:text-white'
            }`}
          >
            <Radio className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('eq3d')}
            title="Ecualizador 3D"
            aria-label="Abrir Ecualizador 3D"
            className={`press-spring hidden h-8 w-8 items-center justify-center rounded-full sm:flex sm:h-9 sm:w-9 ${
              activeModule === 'eq3d'
                ? 'bg-white/26 text-white'
                : 'text-white/85 hover:bg-white/16 hover:text-white'
            }`}
          >
            <Sliders className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('music')}
            title="Cargar carpetas y archivos de música"
            aria-label="Cargar música local"
            className={`press-spring flex h-8 w-8 items-center justify-center rounded-full sm:h-9 sm:w-9 ${
              activeModule === 'music'
                ? 'bg-white/26 text-white'
                : 'text-white/85 hover:bg-white/16 hover:text-white'
            }`}
          >
            <FolderPlus className="h-4 w-4" />
          </button>

          {/* Discreet Hidden Apps Carousel Trigger */}
          <button
            type="button"
            onClick={() => onNavigate(isAppsView ? 'home' : 'launcher')}
            title={isAppsView ? 'Volver al reproductor Cover Flow' : 'Aplicaciones y Sistema'}
            aria-label="Abrir sección oculta de aplicaciones"
            aria-pressed={isAppsView}
            className={`press-spring flex h-8 w-8 items-center justify-center rounded-full sm:h-9 sm:w-9 ${
              isAppsView
                ? 'bg-white/30 text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.65)]'
                : 'text-white/85 hover:bg-white/16 hover:text-white'
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>

          {/* Real Device Battery Indicator */}
          <div className="mx-0.5 hidden items-center border-l border-white/18 pl-2 sm:flex">
            {renderBatteryBadge()}
          </div>

          {/* Overflow System Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowVolPopover(false);
                setShowMenuPopover((v) => !v);
              }}
              aria-label="Menú del sistema PrismaTune"
              aria-expanded={showMenuPopover}
              className={`press-spring flex h-8 w-8 items-center justify-center rounded-full sm:h-9 sm:w-9 ${
                showMenuPopover ? 'bg-white/26 text-white' : 'text-white/85 hover:bg-white/16'
              }`}
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>

            {showMenuPopover && (
              <div
                className={`anim-popover-enter fixed sm:absolute top-16 sm:top-12 right-3 sm:right-0 z-50 w-64 rounded-3xl p-2 ${
                  liquidGlass ? 'liquid-glass-bottom-dock' : 'flat-surface'
                }`}
              >
                {/* Compact real status strip (Battery + Wi-Fi + Bluetooth) */}
                <div className="mb-1 flex items-center justify-between border-b border-white/15 px-3 pt-1.5 pb-2 text-[11px] text-white/80">
                  <span className="flex items-center gap-1.5">
                    {isOnline ? (
                      <Wifi className="h-3.5 w-3.5 text-emerald-300" />
                    ) : (
                      <WifiOff className="h-3.5 w-3.5 text-amber-300" />
                    )}
                    <span>{isOnline ? 'En línea' : 'Sin conexión'}</span>
                  </span>
                  {renderBatteryBadge()}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowMenuPopover(false);
                    onNavigate('library');
                  }}
                  className="press-spring flex min-h-[40px] w-full items-center gap-2.5 rounded-2xl px-3 text-left text-xs font-medium text-white hover:bg-white/15"
                >
                  <Library className="h-4 w-4 text-rose-300" />
                  <span>Biblioteca Musical</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMenuPopover(false);
                    onNavigate('eq3d');
                  }}
                  className="press-spring flex min-h-[40px] w-full items-center gap-2.5 rounded-2xl px-3 text-left text-xs font-medium text-white hover:bg-white/15"
                >
                  <Sliders className="h-4 w-4 text-fuchsia-300" />
                  <span>Ecualizador 3D</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMenuPopover(false);
                    onNavigate('bluetooth');
                  }}
                  className="press-spring flex min-h-[40px] w-full items-center justify-between rounded-2xl px-3 text-left text-xs font-medium text-white hover:bg-white/15"
                >
                  <span className="flex items-center gap-2.5 truncate">
                    {connectedBt ? (
                      <Headphones className="h-4 w-4 shrink-0 text-sky-300" />
                    ) : (
                      <Bluetooth className="h-4 w-4 shrink-0 text-sky-300" />
                    )}
                    <span className="truncate">
                      {connectedBt ? connectedBt.name : 'Bluetooth'}
                    </span>
                  </span>
                  {connectedBt?.battery !== null && connectedBt?.battery !== undefined && (
                    <span className="font-mono-tabular text-[11px] text-white/70">
                      {connectedBt.battery}%
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMenuPopover(false);
                    onNavigate('clickwheel');
                  }}
                  className="press-spring flex min-h-[38px] w-full items-center gap-2.5 rounded-2xl px-3 text-left text-xs font-medium text-white hover:bg-white/15"
                >
                  <Disc3 className="h-4 w-4 text-rose-300" />
                  <span>Consola Click Wheel clásica</span>
                </button>
                {onOpenAmbientClock && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenuPopover(false);
                      onOpenAmbientClock();
                    }}
                    className="press-spring flex min-h-[38px] w-full items-center gap-2.5 rounded-2xl px-3 text-left text-xs font-medium text-white hover:bg-white/15"
                  >
                    <Clock className="h-4 w-4 text-amber-200" />
                    <span>Reloj ambiental / Visualizador</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setShowMenuPopover(false);
                    onNavigate('carmode');
                  }}
                  className="press-spring flex min-h-[38px] w-full items-center gap-2.5 rounded-2xl px-3 text-left text-xs font-medium text-white hover:bg-white/15"
                >
                  <Car className="h-4 w-4 text-emerald-300" />
                  <span>Modo Coche</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMenuPopover(false);
                    onNavigate('video');
                  }}
                  className="press-spring flex min-h-[38px] w-full items-center gap-2.5 rounded-2xl px-3 text-left text-xs font-medium text-white hover:bg-white/15"
                >
                  <Film className="h-4 w-4 text-indigo-300" />
                  <span>Reproductor de Video Local</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMenuPopover(false);
                    onNavigate('cutter');
                  }}
                  className="press-spring flex min-h-[38px] w-full items-center gap-2.5 rounded-2xl px-3 text-left text-xs font-medium text-white hover:bg-white/15"
                >
                  <Scissors className="h-4 w-4 text-pink-300" />
                  <span>Cortador de tonos</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMenuPopover(false);
                    onNavigate('wifi');
                  }}
                  className="press-spring flex min-h-[38px] w-full items-center gap-2.5 rounded-2xl px-3 text-left text-xs font-medium text-white hover:bg-white/15"
                >
                  <Wifi className="h-4 w-4 text-cyan-300" />
                  <span>Transferencia Wi-Fi Local</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMenuPopover(false);
                    onNavigate('diagnostics');
                  }}
                  className="press-spring flex min-h-[38px] w-full items-center gap-2.5 rounded-2xl px-3 text-left text-xs font-medium text-white hover:bg-white/15"
                >
                  <Stethoscope className="h-4 w-4 text-teal-300" />
                  <span>Diagnóstico del sistema</span>
                </button>
                {onOpenQueue && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowMenuPopover(false);
                      onOpenQueue();
                    }}
                    className="press-spring flex min-h-[38px] w-full items-center gap-2.5 rounded-2xl px-3 text-left text-xs font-medium text-white hover:bg-white/15"
                  >
                    <Library className="h-4 w-4 text-sky-300" />
                    <span>Cola de reproducción</span>
                  </button>
                )}

                <div className="my-1 border-t border-white/14" />

                <button
                  type="button"
                  aria-disabled={!christmasSeasonActive || undefined}
                  onClick={() => {
                    onToggleChristmas();
                    setShowMenuPopover(false);
                  }}
                  className={`press-spring flex min-h-[40px] w-full items-center justify-between rounded-2xl px-3 text-left text-xs font-medium ${
                    !christmasSeasonActive
                      ? 'cursor-not-allowed text-white/55 hover:bg-white/5'
                      : 'text-white hover:bg-white/15'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {!christmasSeasonActive ? (
                      <Lock className="h-4 w-4 text-amber-300/85" />
                    ) : christmasMode ? (
                      <TreePine className="h-4 w-4 text-emerald-300" />
                    ) : (
                      <Snowflake className="h-4 w-4 text-sky-300" />
                    )}
                    <span>Modo Navideño</span>
                  </span>
                  <span
                    className={`text-[11px] font-semibold ${
                      !christmasSeasonActive ? 'text-amber-300/85' : 'text-white'
                    }`}
                  >
                    {!christmasSeasonActive ? '1–25 dic' : christmasMode ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onToggleLiquidGlass();
                    setShowMenuPopover(false);
                  }}
                  className="press-spring flex min-h-[40px] w-full items-center justify-between rounded-2xl px-3 text-left text-xs font-medium text-white hover:bg-white/15"
                >
                  <span className="flex items-center gap-2.5">
                    <Sparkles className="h-4 w-4 text-amber-200" />
                    <span>Liquid Glass Real</span>
                  </span>
                  <span className="text-[11px] font-semibold text-white">
                    {liquidGlass ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onToggleFullscreen();
                    setShowMenuPopover(false);
                  }}
                  className="press-spring flex min-h-[40px] w-full items-center gap-2.5 rounded-2xl px-3 text-left text-xs font-medium text-white hover:bg-white/15"
                >
                  {isFullscreen ? (
                    <Minimize2 className="h-4 w-4 text-white/80" />
                  ) : (
                    <Maximize2 className="h-4 w-4 text-white/80" />
                  )}
                  <span>{isFullscreen ? 'Salir pantalla completa' : 'Pantalla completa'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Expandable Mobile Search Pill */}
      {mobileSearchOpen && (
        <div
          className={`anim-popover-enter pointer-events-auto mt-2 flex w-full max-w-[980px] items-center gap-2 rounded-full px-3.5 py-2 sm:hidden ${
            liquidGlass ? 'liquid-glass-topbar' : 'border border-white/15 bg-[#151822]'
          }`}
        >
          <Search className="h-4 w-4 shrink-0 text-white/75" />
          <input
            type="search"
            autoFocus
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={
              isAppsView
                ? 'Buscar aplicación...'
                : 'Buscar canciones, artistas...'
            }
            className="w-full bg-transparent text-xs font-medium text-white placeholder:text-white/60 focus:outline-none"
          />
          <button
            type="button"
            onClick={startVoiceSearch}
            aria-label="Buscar por voz"
            className={`press-spring flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
              isListeningVoice ? 'bg-rose-500 text-white animate-pulse' : 'text-white/75 hover:bg-white/15'
            }`}
          >
            <Mic className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (searchQuery) onSearchChange('');
              else setMobileSearchOpen(false);
            }}
            aria-label="Cerrar búsqueda"
            className="text-white/70 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {voiceNote && (
        <div className="pointer-events-none mt-2 rounded-full border border-white/25 bg-black/55 px-3.5 py-1.5 text-[11px] font-medium text-white backdrop-blur-xl">
          {voiceNote}
        </div>
      )}
    </header>
  );
};
