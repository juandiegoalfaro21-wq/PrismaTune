import React, { useState } from 'react';
import {
  Bluetooth,
  Calculator,
  Calendar,
  Camera,
  Compass,
  Disc3,
  Download,
  Globe,
  Home,
  Image as ImageIcon,
  Library,
  Lock,
  Mic,
  Music2,
  Plus,
  Radio,
  Search,
  Settings,
  ShieldCheck,
  Sliders,
  Snowflake,
  StickyNote,
  Timer,
  Trash2,
  TreePine,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { AppModuleId, BluetoothDevice, CustomAppShortcut } from '../types/prismatune';
import { SnowCap } from './ChristmasDecorations';

interface AppLauncherGridProps {
  liquidGlass: boolean;
  christmasMode: boolean;
  christmasSeasonActive?: boolean;
  trackCount: number;
  galleryCount: number;
  eventCount: number;
  notesCount: number;
  connectedBt: BluetoothDevice | null;
  launcherLock: boolean;
  customApps: CustomAppShortcut[];
  onAddCustomApp: (app: CustomAppShortcut) => void;
  onRemoveCustomApp: (id: string) => void;
  onSelectApp: (id: AppModuleId) => void;
  onToggleChristmas: () => void;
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
  trackCount,
  galleryCount,
  eventCount,
  notesCount,
  connectedBt,
  launcherLock,
  customApps,
  onAddCustomApp,
  onRemoveCustomApp,
  onSelectApp,
  onToggleChristmas,
}) => {
  const [query, setQuery] = useState('');
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIosModal, setShowIosModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [activeCustomApp, setActiveCustomApp] = useState<CustomAppShortcut | null>(null);

  const apps: {
    id: AppModuleId;
    title: string;
    subtitle: string;
    accent: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'library',
      title: 'Biblioteca',
      subtitle: `${trackCount} pistas · Apple Music`,
      accent: 'from-rose-500/40 to-red-700/25 text-rose-200',
      icon: <Library className="h-6 w-6" />,
    },
    {
      id: 'home',
      title: 'Reproductor Inicio',
      subtitle: 'Consola y Click Wheel',
      accent: 'from-rose-500/35 to-rose-700/20 text-rose-200',
      icon: <Home className="h-6 w-6" />,
    },
    {
      id: 'music',
      title: 'Archivos y Carpetas',
      subtitle: `${trackCount} pistas · Escáner real`,
      accent: 'from-pink-500/35 to-rose-600/20 text-pink-200',
      icon: <Music2 className="h-6 w-6" />,
    },
    {
      id: 'eq3d',
      title: 'Ecualizador 3D',
      subtitle: 'Estudio 3D y espacial',
      accent: 'from-fuchsia-500/35 to-rose-600/20 text-fuchsia-200',
      icon: <Sliders className="h-6 w-6" />,
    },
    {
      id: 'connect',
      title: 'Conectar Hub',
      subtitle: 'Radio · BT · Streaming',
      accent: 'from-red-500/35 to-rose-700/25 text-rose-200',
      icon: <Globe className="h-6 w-6" />,
    },
    {
      id: 'spotify',
      title: 'Spotify In-App',
      subtitle: 'Reproductor integrado',
      accent: 'from-emerald-500/30 to-emerald-800/20 text-emerald-200',
      icon: <Disc3 className="h-6 w-6" />,
    },
    {
      id: 'soundcloud',
      title: 'SoundCloud In-App',
      subtitle: 'Streaming sin salir',
      accent: 'from-orange-500/30 to-amber-700/20 text-orange-200',
      icon: <Radio className="h-6 w-6" />,
    },
    {
      id: 'radio',
      title: 'Radio FM',
      subtitle: 'Costa Rica en vivo',
      accent: 'from-cyan-500/30 to-blue-700/20 text-cyan-200',
      icon: <Radio className="h-6 w-6" />,
    },
    {
      id: 'recorder',
      title: 'Grabadora de Voz',
      subtitle: 'Notas de audio reales',
      accent: 'from-rose-500/30 to-red-800/20 text-rose-200',
      icon: <Mic className="h-6 w-6" />,
    },
    {
      id: 'bluetooth',
      title: 'Bluetooth',
      subtitle: connectedBt
        ? connectedBt.battery !== null
          ? `${connectedBt.name} (${connectedBt.battery}%)`
          : `${connectedBt.name} · Conectado`
        : 'Sin conectar',
      accent: 'from-sky-500/30 to-blue-700/20 text-sky-200',
      icon: <Bluetooth className="h-6 w-6" />,
    },
    {
      id: 'camera',
      title: 'Cámara',
      subtitle: 'Foto y video HD',
      accent: 'from-indigo-500/30 to-slate-700/20 text-indigo-200',
      icon: <Camera className="h-6 w-6" />,
    },
    {
      id: 'gallery',
      title: 'Galería',
      subtitle: `${galleryCount} elementos`,
      accent: 'from-teal-500/30 to-cyan-700/20 text-teal-200',
      icon: <ImageIcon className="h-6 w-6" />,
    },
    {
      id: 'clock',
      title: 'Reloj y Timer',
      subtitle: 'Cronómetro y alarma',
      accent: 'from-violet-500/30 to-indigo-800/20 text-violet-200',
      icon: <Timer className="h-6 w-6" />,
    },
    {
      id: 'notes',
      title: 'Notas Rápidas',
      subtitle: `${notesCount} notas guardadas`,
      accent: 'from-yellow-500/30 to-amber-700/20 text-yellow-200',
      icon: <StickyNote className="h-6 w-6" />,
    },
    {
      id: 'calculator',
      title: 'Calculadora',
      subtitle: 'Estándar y científica',
      accent: 'from-amber-500/30 to-yellow-700/20 text-amber-200',
      icon: <Calculator className="h-6 w-6" />,
    },
    {
      id: 'calendar',
      title: 'Calendario',
      subtitle: `${eventCount} eventos`,
      accent: 'from-red-500/30 to-rose-800/20 text-red-200',
      icon: <Calendar className="h-6 w-6" />,
    },
    {
      id: 'compass',
      title: 'Brújula y Luz',
      subtitle: 'Orientación y linterna',
      accent: 'from-lime-500/30 to-emerald-800/20 text-lime-200',
      icon: <Compass className="h-6 w-6" />,
    },
    {
      id: 'settings',
      title: 'Configuración',
      subtitle: liquidGlass ? 'Liquid Glass activo' : 'Modo plano oscuro',
      accent: 'from-slate-500/30 to-slate-800/30 text-slate-200',
      icon: <Settings className="h-6 w-6" />,
    },
  ];

  const q = query.trim().toLowerCase();
  const filtered = apps.filter(
    (app) =>
      app.title.toLowerCase().includes(q) || app.subtitle.toLowerCase().includes(q)
  );
  const filteredCustom = customApps.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.subtitle.toLowerCase().includes(q) ||
      c.url.toLowerCase().includes(q)
  );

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
    <div className="flex flex-1 flex-col gap-3 px-4 py-3">
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-semibold text-white">
              Aplicaciones ({apps.length + customApps.length})
            </h2>
            <p className="text-xs text-slate-400">
              {launcherLock
                ? 'Modo Launcher activo · Abre, agrega o usa tus apps aquí'
                : 'Todas tus herramientas y accesos integrados'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setShowAddModal(true);
              }}
              className="press-spring flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#ff2d55] px-3.5 py-1.5 text-xs font-semibold text-white shadow-[0_6px_18px_-4px_rgba(255,45,85,0.6)] hover:brightness-110"
            >
              <Plus className="h-4 w-4" />
              <span>Agregar App</span>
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
              className={`press-spring flex min-h-[38px] items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${
                !christmasSeasonActive
                  ? 'cursor-not-allowed border border-white/10 bg-white/[0.05] text-slate-400 hover:border-amber-300/30 hover:text-amber-200'
                  : christmasMode
                  ? 'border border-sky-200/50 bg-gradient-to-r from-emerald-600 to-rose-600 text-white shadow-[0_0_16px_rgba(52,211,153,0.35)]'
                  : 'border border-white/15 bg-white/10 text-slate-200 hover:bg-white/15'
              }`}
            >
              {!christmasSeasonActive ? (
                <Lock className="h-3.5 w-3.5 text-amber-300/85" />
              ) : christmasMode ? (
                <TreePine className="h-4 w-4 text-amber-200" />
              ) : (
                <Snowflake className="h-4 w-4 text-sky-300" />
              )}
              <span className="hidden sm:inline">
                {!christmasSeasonActive ? 'Navidad' : christmasMode ? 'Navidad ON' : 'Navidad'}
              </span>
            </button>

            {launcherLock && (
              <span className="hidden items-center gap-1 text-xs font-medium text-sky-300 md:flex">
                <ShieldCheck className="h-4 w-4" />
                <span>Kiosco</span>
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div
            className={`flex flex-1 items-center gap-2 rounded-2xl px-3.5 py-2.5 transition-shadow focus-within:ring-1 focus-within:ring-[#ff2d55]/60 ${
              liquidGlass ? 'glass-surface-subtle' : 'flat-surface-subtle'
            } ${christmasMode ? 'christmas-shell-frost' : ''}`}
          >
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar aplicación, herramienta o acceso..."
              className="w-full bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          {!isInstalled && (isInstallable || isIOS) && (
            <button
              type="button"
              onClick={() => (isInstallable ? install() : setShowIosModal(true))}
              className={`press-spring flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-semibold text-white ${
                liquidGlass ? 'glass-button-3d' : 'flat-button'
              }`}
            >
              <Download className="h-4 w-4 text-[#ff2d55]" />
              <span className="whitespace-nowrap">Instalar App</span>
            </button>
          )}
        </div>
      </div>

      {/* Custom User-Added Apps */}
      {filteredCustom.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
            Aplicaciones agregadas ({filteredCustom.length})
          </h3>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {filteredCustom.map((cApp) => (
              <div
                key={cApp.id}
                className={`group relative flex min-h-[100px] flex-col justify-between overflow-hidden rounded-2xl p-3.5 ${
                  liquidGlass ? 'glass-surface-subtle' : 'flat-surface-subtle'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setActiveCustomApp(cApp)}
                  className="flex flex-1 flex-col items-start justify-between text-left"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/25 bg-gradient-to-br from-[#ff2d55]/40 to-rose-800/25 text-rose-100">
                    <Globe className="h-5 w-5" />
                  </div>
                  <div className="mt-2.5 w-full">
                    <div className="truncate font-display text-sm font-semibold text-white">
                      {cApp.name}
                    </div>
                    <div className="truncate text-[11px] text-slate-400">{cApp.subtitle}</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveCustomApp(cApp.id)}
                  aria-label={`Quitar ${cApp.name}`}
                  className="press-spring absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/40 text-slate-400 hover:bg-rose-500/30 hover:text-rose-200"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Built-In Apps Grid */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
        {filtered.map((app, idx) => (
          <button
            key={app.id}
            type="button"
            onClick={() => onSelectApp(app.id)}
            style={{ '--stagger': Math.min(idx, 12) } as React.CSSProperties}
            className={`anim-card-stagger press-spring group relative flex min-h-[100px] flex-col items-start justify-between overflow-hidden rounded-2xl p-3.5 text-left ${
              liquidGlass
                ? 'glass-surface-subtle hover:border-white/28 hover:bg-white/12'
                : 'flat-surface-subtle hover:bg-[#232732]'
            } ${christmasMode ? 'christmas-shell-frost' : ''}`}
          >
            {christmasMode && <SnowCap className="opacity-90" />}
            <div
              className={`relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br ${app.accent} border border-white/25 shadow-[inset_0_1px_1px_rgba(255,255,255,0.48),0_8px_18px_-6px_rgba(0,0,0,0.65)] transition-transform duration-200 ease-[cubic-bezier(0.22,1.25,0.36,1)] group-hover:scale-110`}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-1 top-0.5 h-3.5 rounded-full bg-gradient-to-b from-white/35 to-transparent"
              />
              <span className="relative z-10 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
                {app.icon}
              </span>
            </div>
            <div className="mt-2.5 w-full">
              <div className="truncate font-display text-sm font-semibold text-white">
                {app.title}
              </div>
              <div className="truncate text-[11px] text-slate-400">{app.subtitle}</div>
            </div>
          </button>
        ))}
      </div>

      {/* Add Custom App Modal */}
      {showAddModal && (
        <div className="anim-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
          <form
            onSubmit={handleCreateCustomApp}
            className={`anim-sheet-enter w-full max-w-sm rounded-3xl p-5 ${
              liquidGlass ? 'ios-glass-capsule' : 'flat-surface'
            }`}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-white">
                Agregar aplicación web
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Agrega cualquier sitio o servicio web para abrirlo y usarlo directo dentro de PrismaTune.
            </p>
            <div className="mt-3 flex flex-col gap-2.5">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nombre (ej. YouTube Music, Podcast...)"
                className="rounded-2xl border border-white/15 bg-white/[0.07] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 focus:outline-none"
              />
              <input
                type="text"
                value={newUrl}
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="URL (ej. https://...)"
                className="rounded-2xl border border-white/15 bg-white/[0.07] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 focus:outline-none"
              />
              <input
                type="text"
                value={newSubtitle}
                onChange={(e) => setNewSubtitle(e.target.value)}
                placeholder="Descripción corta (opcional)"
                className="rounded-2xl border border-white/15 bg-white/[0.07] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 focus:outline-none"
              />
              {formError && <p className="text-xs text-amber-300">{formError}</p>}
            </div>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="press-spring min-h-[42px] flex-1 rounded-2xl bg-white/10 text-xs font-semibold text-slate-200"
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
        <div className="anim-backdrop-enter fixed inset-0 z-50 flex flex-col bg-black/90 backdrop-blur-md">
          <div className="flex h-12 items-center justify-between border-b border-white/15 bg-black/60 px-4">
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-white">{activeCustomApp.name}</div>
              <div className="truncate text-[10px] text-slate-400">{activeCustomApp.url}</div>
            </div>
            <button
              type="button"
              onClick={() => setActiveCustomApp(null)}
              className="press-spring flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-3 text-xs font-semibold text-white"
            >
              <X className="h-4 w-4" />
              <span>Cerrar</span>
            </button>
          </div>
          <iframe
            src={activeCustomApp.url}
            title={activeCustomApp.name}
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
            className="h-full w-full flex-1 border-0 bg-white"
          />
        </div>
      )}

      {showIosModal && (
        <div className="anim-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div
            className={`anim-sheet-enter w-full max-w-sm rounded-3xl p-6 ${
              liquidGlass ? 'glass-surface' : 'flat-surface'
            }`}
          >
            <h3 className="font-display text-lg font-semibold text-white">
              Instalar PrismaTune en iOS
            </h3>
            <p className="mt-2 text-sm text-slate-300">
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
