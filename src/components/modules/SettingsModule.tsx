import React, { useEffect, useState } from 'react';
import {
  Bluetooth,
  Code2,
  Download,
  FolderOpen,
  HardDrive,
  Lock,
  Maximize2,
  Shield,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { DeviceCompatibilityPanel } from '../DeviceCompatibilityPanel';
import {
  AppModuleId,
  AppThemeMode,
  AccentColorMode,
  BluetoothDevice,
  EQConfig,
  IconStyleMode,
  MusicFolder,
  PrismaTuneSettings,
} from '../../types/prismatune';
import {
  expand5To31Bands,
  PRO_EQ_PRESETS,
  SOUND_PROFILES,
} from '../../services/proAudioPresets';
import { SnowCap } from '../ChristmasDecorations';
import { Equalizer3D } from '../Equalizer3D';
import { ProgressStyleSelector } from '../ProgressStyleSelector';
import { WavyProgressBar } from '../WavyProgressBar';

interface SettingsModuleProps {
  settings: PrismaTuneSettings;
  folders: MusicFolder[];
  connectedBt: BluetoothDevice | null;
  trackCount: number;
  galleryCount: number;
  isFullscreen: boolean;
  isPlaying: boolean;
  christmasSeasonActive?: boolean;
  onChristmasLockedAttempt?: () => void;
  onUpdateSettings: (patch: Partial<PrismaTuneSettings>) => void;
  onToggleFullscreen: () => void;
  onNavigate: (module: AppModuleId) => void;
  onClearLocalMedia: () => Promise<void>;
  onOpenPinSetup?: () => void;
  onDisablePin?: () => void;
}

export const SettingsModule: React.FC<SettingsModuleProps> = ({
  settings,
  folders,
  connectedBt,
  trackCount,
  galleryCount,
  isFullscreen,
  isPlaying,
  christmasSeasonActive = true,
  onChristmasLockedAttempt,
  onUpdateSettings,
  onToggleFullscreen,
  onNavigate,
  onClearLocalMedia,
  onOpenPinSetup,
  onDisablePin,
}) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const [storageInfo, setStorageInfo] = useState<{ usedMb: string; quotaMb: string } | null>(null);
  const [showAndroidCode, setShowAndroidCode] = useState(false);
  const [clearedMsg, setClearedMsg] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (navigator.storage?.estimate) {
      navigator.storage
        .estimate()
        .then((est) => {
          const used = ((est.usage || 0) / (1024 * 1024)).toFixed(2);
          const quota = ((est.quota || 0) / (1024 * 1024)).toFixed(0);
          setStorageInfo({ usedMb: used, quotaMb: quota });
        })
        .catch(() => {});
    }
  }, [trackCount, galleryCount]);

  const surface = `${settings.liquidGlass ? 'glass-surface-subtle' : 'flat-surface-subtle'}${
    settings.christmasMode ? ' christmas-shell-frost relative overflow-hidden' : ''
  }`;
  const volPercent = settings.muted ? 0 : Math.round(settings.volume * 100);

  const renderSwitch = (checked: boolean, onToggle: () => void, label: string) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`press-spring relative h-7 w-12 shrink-0 rounded-full border transition-colors duration-200 ${
        checked
          ? 'border-rose-300/45 bg-gradient-to-b from-rose-500 to-rose-700 shadow-[0_0_14px_rgba(244,63,94,0.4)]'
          : 'border-white/15 bg-slate-700'
      }`}
    >
      <span
        className={`block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.22,1.25,0.36,1)] ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );

  return (
    <div className="flex flex-1 flex-col gap-3 px-4 py-3">
      <div>
        <h2 className="font-display text-xl font-semibold text-white">Configuración PrismaTune</h2>
        <p className="text-xs text-slate-400">
          Estética Liquid Glass, ecualizador 3D, volumen interno independiente y launcher
        </p>
      </div>

      {/* 1. Apariencia: Interruptor Liquid Glass ON / OFF */}
      <section className={`anim-card-stagger flex flex-col gap-3 rounded-3xl p-4 ${surface}`} style={{ '--stagger': 0 } as React.CSSProperties}>
        {settings.christmasMode && <SnowCap className="h-3.5 opacity-85" />}
        <div className="flex items-center gap-2 text-xs font-semibold text-rose-300">
          <Sparkles className="h-4 w-4" />
          <span>Apariencia del Sistema</span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-white">Modo Liquid Glass</div>
            <div className="text-xs text-slate-400">
              {settings.liquidGlass
                ? 'Activo: cristal translúcido, desenfoque, ondas de audio y volumen 3D'
                : 'Desactivado: interfaz plana oscura de alto contraste'}
            </div>
          </div>
          {renderSwitch(
            settings.liquidGlass,
            () => onUpdateSettings({ liquidGlass: !settings.liquidGlass }),
            'Activar o desactivar modo Liquid Glass'
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-3">
          <div>
            <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
              <span>Modo Navideño</span>
              {!christmasSeasonActive && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/30 bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-200">
                  <Lock className="h-2.5 w-2.5" />
                  Bloqueado
                </span>
              )}
            </div>
            <div className="text-xs text-slate-400">
              {!christmasSeasonActive
                ? 'Solo disponible en temporada navideña (1 al 25 de diciembre). Espera al próximo año.'
                : settings.christmasMode
                ? 'Activo automáticamente por temporada navideña (1 al 25 de diciembre)'
                : 'Desactivado temporalmente (disponible del 1 al 25 de diciembre)'}
            </div>
          </div>
          {christmasSeasonActive ? (
            renderSwitch(
              settings.christmasMode,
              () => onUpdateSettings({ christmasMode: !settings.christmasMode }),
              'Activar o desactivar Modo Navideño'
            )
          ) : (
            <button
              type="button"
              role="switch"
              aria-checked={false}
              aria-disabled={true}
              aria-label="Modo Navideño bloqueado fuera de temporada"
              onClick={() => onChristmasLockedAttempt?.()}
              className="press-spring relative flex h-7 w-12 shrink-0 cursor-not-allowed items-center rounded-full border border-white/10 bg-slate-800/90 opacity-65 hover:border-amber-300/40"
            >
              <span className="flex h-5 w-5 translate-x-1 items-center justify-center rounded-full bg-slate-400 text-slate-900 shadow-sm">
                <Lock className="h-2.5 w-2.5" />
              </span>
            </button>
          )}
        </div>

        <div className="flex flex-col gap-2.5 border-t border-white/10 pt-3">
          <ProgressStyleSelector
            animated={settings.progressBarAnimated}
            motionStyle={settings.progressBarStyle}
            tipStyle={settings.progressBarTip}
            liquidGlass={settings.liquidGlass}
            christmasSeasonActive={christmasSeasonActive}
            onLockedChristmasTip={onChristmasLockedAttempt}
            onToggleAnimated={(progressBarAnimated) => onUpdateSettings({ progressBarAnimated })}
            onChangeStyle={(progressBarStyle) => onUpdateSettings({ progressBarStyle })}
            onChangeTip={(progressBarTip) => onUpdateSettings({ progressBarTip })}
          />
          <div className="rounded-xl bg-black/25 px-3 py-2">
            <div className="mb-1 text-[11px] text-slate-400">Vista previa en vivo:</div>
            <WavyProgressBar
              value={58}
              max={100}
              isPlaying={true}
              animated={settings.progressBarAnimated}
              motionStyle={settings.progressBarStyle}
              tipStyle={settings.progressBarTip}
              accentTheme={settings.christmasMode ? 'christmas' : 'rose'}
              ariaLabel="Vista previa de barra de progreso"
              onChange={() => {}}
            />
          </div>
        </div>

        {/* Icon Style & Accent Color Personalization */}
        <div className="flex flex-col gap-2 border-t border-white/10 pt-3">
          <div className="text-xs font-semibold text-white">Estilo de íconos</div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'liquid', label: 'Liquid Glass' },
                { id: 'ios27', label: 'iOS 27' },
                { id: 'christmas3d', label: christmasSeasonActive ? '3D Navideño' : '3D Navideño (1–25 dic)' },
              ] as Array<{ id: IconStyleMode; label: string }>
            ).map((opt) => {
              const locked = opt.id === 'christmas3d' && !christmasSeasonActive;
              const active = settings.iconStyle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    if (locked) {
                      onChristmasLockedAttempt?.();
                      return;
                    }
                    onUpdateSettings({ iconStyle: opt.id });
                  }}
                  className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                    active
                      ? 'bg-rose-500 text-white'
                      : locked
                      ? 'bg-white/5 text-white/40'
                      : 'bg-white/10 text-white/80 hover:bg-white/18'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-white/10 pt-3">
          <div className="text-xs font-semibold text-white">Color de acento / Aurora</div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: 'cover', label: 'Auto carátula', dot: 'bg-gradient-to-tr from-amber-400 via-rose-500 to-cyan-400' },
                { id: 'rose', label: 'Rosa', dot: 'bg-rose-500' },
                { id: 'amber', label: 'Ámbar', dot: 'bg-amber-400' },
                { id: 'cyan', label: 'Cian', dot: 'bg-cyan-400' },
                { id: 'emerald', label: 'Esmeralda', dot: 'bg-emerald-400' },
                { id: 'violet', label: 'Violeta', dot: 'bg-violet-400' },
              ] as Array<{ id: AccentColorMode; label: string; dot: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onUpdateSettings({ accentColor: opt.id })}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold ${
                  settings.accentColor === opt.id
                    ? 'bg-white/25 text-white ring-1 ring-white/40'
                    : 'bg-white/8 text-white/75 hover:bg-white/16'
                }`}
              >
                <span className={`h-2.5 w-2.5 rounded-full ${opt.dot}`} />
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-3">
          <div>
            <div className="text-sm font-medium text-white">Modo Ahorro / Rendimiento Ligero</div>
            <div className="text-xs text-slate-400">
              Reduce desenfoques y pausa partículas si la batería está baja
            </div>
          </div>
          {renderSwitch(
            settings.powerSaver,
            () => onUpdateSettings({ powerSaver: !settings.powerSaver }),
            'Activar modo ahorro'
          )}
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium text-white">Vibración háptica suave</div>
            <div className="text-xs text-slate-400">
              Respuesta táctil ligera al cambiar carátulas y botones
            </div>
          </div>
          {renderSwitch(
            settings.hapticsEnabled,
            () => onUpdateSettings({ hapticsEnabled: !settings.hapticsEnabled }),
            'Activar vibración háptica'
          )}
        </div>
      </section>

      {/* 2. Volumen Interno Independiente y Rueda */}
      <section className={`anim-card-stagger flex flex-col gap-3 rounded-3xl p-4 ${surface}`} style={{ '--stagger': 1 } as React.CSSProperties}>
        <div className="flex items-center gap-2 text-xs font-semibold text-rose-300">
          <Volume2 className="h-4 w-4" />
          <span>Volumen Interno Independiente</span>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <div>
              <span className="font-semibold text-white">Volumen interno de PrismaTune</span>
              <div className="text-[11px] text-slate-400">
                Ganancia DSP propia (0% a 125%), no altera el volumen del teléfono
              </div>
            </div>
            <span className="font-mono-tabular text-sm font-semibold text-rose-300">
              {volPercent}%
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onUpdateSettings({ muted: !settings.muted })}
              aria-label={settings.muted ? 'Activar audio interno' : 'Silenciar audio interno'}
              className="press-spring flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
            >
              {settings.muted || settings.volume === 0 ? (
                <VolumeX className="h-4 w-4 text-rose-300" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={125}
              value={Math.round(settings.volume * 100)}
              onChange={(e) =>
                onUpdateSettings({ volume: Number(e.target.value) / 100, muted: false })
              }
              aria-label="Deslizador de volumen interno de PrismaTune"
              className="w-full accent-rose-600"
            />
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium text-white">
              Capturar botones físicos de volumen (+/-)
            </div>
            <div className="text-xs text-slate-400">
              Al subir o bajar volumen dentro de la app ajusta solo PrismaTune y no el sistema
            </div>
          </div>
          {renderSwitch(
            settings.interceptVolumeKeys,
            () => onUpdateSettings({ interceptVolumeKeys: !settings.interceptVolumeKeys }),
            'Capturar botones de volumen para control interno'
          )}
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium text-white">Clic táctil de rueda roja</div>
            <div className="text-xs text-slate-400">
              Pulso sonoro al girar o presionar el control circular
            </div>
          </div>
          {renderSwitch(
            settings.wheelSounds,
            () => onUpdateSettings({ wheelSounds: !settings.wheelSounds }),
            'Sonidos de rueda táctil'
          )}
        </div>
        <div className="flex flex-col gap-1.5 border-t border-white/10 pt-3">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <div>
              <span className="font-semibold text-white">Crossfade entre canciones</span>
              <div className="text-[11px] text-slate-400">
                Mezcla suave de salida y entrada (0 = desactivado)
              </div>
            </div>
            <span className="font-mono-tabular text-sm font-semibold text-rose-300">
              {settings.crossfadeSec} s
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={8}
            step={1}
            value={settings.crossfadeSec}
            onChange={(e) => onUpdateSettings({ crossfadeSec: Number(e.target.value) })}
            className="w-full accent-rose-500"
          />
        </div>
      </section>

      {/* 3. Ecualizador 3D Completo */}
      <section className={`anim-card-stagger rounded-3xl p-4 ${surface}`} style={{ '--stagger': 2 } as React.CSSProperties}>
        <Equalizer3D
          liquidGlass={settings.liquidGlass}
          christmasMode={settings.christmasMode}
          eq={settings.eq}
          isPlaying={isPlaying}
          compact
          onChangeEq={(eq: EQConfig) => onUpdateSettings({ eq })}
        />
      </section>

      {/* 4. Modo Launcher y Kiosco Inmersivo */}
      <section className={`anim-card-stagger flex flex-col gap-3 rounded-3xl p-4 ${surface}`} style={{ '--stagger': 3 } as React.CSSProperties}>
        <div className="flex items-center gap-2 text-xs font-semibold text-rose-300">
          <Shield className="h-4 w-4" />
          <span>Sistema y Modo Launcher (Kiosco)</span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium text-white">
              Retener botón Atrás en PrismaTune
            </div>
            <div className="text-xs text-slate-400">
              Al salir de cualquier módulo regresa al inicio de PrismaTune sin salir del sistema
            </div>
          </div>
          {renderSwitch(
            settings.launcherLock,
            () => onUpdateSettings({ launcherLock: !settings.launcherLock }),
            'Retener botón Atrás en PrismaTune'
          )}
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium text-white">Mantener pantalla encendida</div>
            <div className="text-xs text-slate-400">
              Usa Wake Lock API para reproducción continua tipo centro multimedia
            </div>
          </div>
          {renderSwitch(
            settings.wakeLock,
            () => onUpdateSettings({ wakeLock: !settings.wakeLock }),
            'Mantener pantalla encendida'
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
          <div>
            <div className="text-sm font-medium text-white">
              Bloqueo por PIN en Aplicaciones
            </div>
            <div className="text-xs text-slate-400">
              {settings.appsPinEnabled
                ? 'Activo: requiere tu PIN de 4 dígitos para abrir la sección oculta'
                : 'Opcional: protege la sección de Aplicaciones con PIN (SHA-256)'}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {settings.appsPinEnabled && onDisablePin && (
              <button
                type="button"
                onClick={onDisablePin}
                className="rounded-full bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/35"
              >
                Desactivar
              </button>
            )}
            {onOpenPinSetup && (
              <button
                type="button"
                onClick={onOpenPinSetup}
                className="rounded-full bg-white/15 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/25"
              >
                {settings.appsPinEnabled ? 'Cambiar PIN' : 'Configurar PIN'}
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={() => onNavigate('diagnostics')}
            className="press-spring flex min-h-[38px] items-center gap-2 rounded-xl bg-teal-500/20 px-3.5 text-xs font-semibold text-teal-200 hover:bg-teal-500/35"
          >
            <span>Abrir Diagnóstico y Respaldo JSON</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            onClick={onToggleFullscreen}
            className={`press-spring flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 text-xs font-semibold text-white ${
              settings.liquidGlass ? 'glass-button-3d' : 'flat-button'
            }`}
          >
            <Maximize2 className="h-4 w-4 text-rose-300" />
            <span>{isFullscreen ? 'Salir de Kiosco Pantalla Completa' : 'Activar Pantalla Completa'}</span>
          </button>

          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={install}
              className="press-spring flex min-h-[40px] items-center gap-2 rounded-xl bg-rose-600 px-3.5 text-xs font-semibold text-white hover:bg-rose-500"
            >
              <Download className="h-4 w-4" />
              <span>Instalar PWA en inicio</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowAndroidCode((v) => !v)}
            className="press-spring flex min-h-[40px] items-center gap-2 rounded-xl bg-white/10 px-3.5 text-xs font-medium text-slate-200 hover:bg-white/15"
          >
            <Code2 className="h-4 w-4" />
            <span>{showAndroidCode ? 'Ocultar config Android/Capacitor' : 'Android HOME & Capacitor'}</span>
          </button>
        </div>

        {showAndroidCode && (
          <div className="anim-popover-enter rounded-2xl bg-black/45 p-3 text-xs text-slate-300">
            <p className="font-semibold text-white">
              Configuración nativa incluida en el repositorio:
            </p>
            <ul className="mt-1.5 space-y-1 text-[11px] text-slate-300">
              <li>
                • <code className="text-rose-300">capacitor.config.ts</code>: empaquetado Android/iOS y navegación interna para Spotify y SoundCloud.
              </li>
              <li>
                • <code className="text-rose-300">android-launcher/AndroidManifest.xml</code>: registra <code className="text-white">android.intent.category.HOME</code> para elegir PrismaTune como pantalla de inicio del teléfono, junto con permisos de Bluetooth, Cámara y Media.
              </li>
              <li>
                • <code className="text-rose-300">android-launcher/MainActivity.kt</code>: modo inmersivo sticky, botón físico Atrás hacia PrismaTune Home e intercepción de <code className="text-white">KEYCODE_VOLUME_UP/DOWN</code> para volumen interno.
              </li>
            </ul>
          </div>
        )}
      </section>

      {/* 5. Bluetooth y Carpetas de Música */}
      <section className={`anim-card-stagger flex flex-col gap-2.5 rounded-3xl p-4 ${surface}`} style={{ '--stagger': 4 } as React.CSSProperties}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-rose-300">
            <Bluetooth className="h-4 w-4" />
            <span>Bluetooth y Carpetas Recordadas</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('bluetooth')}
          className="press-spring flex min-h-[44px] items-center justify-between rounded-2xl bg-white/5 px-3.5 py-2.5 text-left hover:bg-white/10"
        >
          <div>
            <div className="text-sm font-medium text-white">Audífonos Bluetooth</div>
            <div className="text-xs text-slate-400">
              {connectedBt
                ? `Conectado: ${connectedBt.name}${
                    connectedBt.battery !== null ? ` (${connectedBt.battery}%)` : ''
                  }`
                : 'Ningún dispositivo activo'}
            </div>
          </div>
          <span className="text-xs font-semibold text-rose-300">Administrar</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('music')}
          className="press-spring flex min-h-[44px] items-center justify-between rounded-2xl bg-white/5 px-3.5 py-2.5 text-left hover:bg-white/10"
        >
          <div className="flex items-center gap-2.5">
            <FolderOpen className="h-4 w-4 text-rose-300" />
            <div>
              <div className="text-sm font-medium text-white">Carpetas de música</div>
              <div className="text-xs text-slate-400">
                {folders.length > 0
                  ? folders.map((f) => f.name).join(', ')
                  : 'Sin carpetas agregadas aún'}
              </div>
            </div>
          </div>
          <span className="text-xs font-semibold text-rose-300">Explorar</span>
        </button>
      </section>

      {/* 5b. Modos Especiales, Temas y Accesibilidad */}
      <section className={`anim-card-stagger flex flex-col gap-3 rounded-3xl p-4 ${surface}`} style={{ '--stagger': 4 } as React.CSSProperties}>
        <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
          <Sparkles className="h-4 w-4" />
          <span>Modos Especiales, Temas & Accesibilidad</span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {SOUND_PROFILES.map((prof) => {
            const active = (settings.soundProfile || 'auto') === prof.id;
            return (
              <button
                key={prof.id}
                type="button"
                title={prof.desc}
                onClick={() => {
                  const def = PRO_EQ_PRESETS[prof.preset];
                  onUpdateSettings({
                    soundProfile: prof.id,
                    powerSaver: prof.id === 'powersave' ? true : settings.powerSaver,
                    eq: {
                      ...settings.eq,
                      preset: prof.preset,
                      bands: [...def.bands5] as [number, number, number, number, number],
                      graphicBands31: expand5To31Bands(def.bands5),
                      preampDb: def.preampDb,
                      bassBoostDb: prof.bassBoostDb ?? def.bassBoostDb ?? 0,
                      reverbMix: prof.reverbMix ?? def.reverbMix ?? 0,
                      virtualizer: prof.virtualizer ?? def.virtualizer ?? 0,
                    },
                  });
                }}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                  active
                    ? 'bg-amber-400 text-slate-950 shadow'
                    : 'border border-white/12 bg-white/6 text-slate-200 hover:bg-white/14'
                }`}
              >
                {prof.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-2.5 text-xs">
          <span className="text-slate-400">Tema:</span>
          {(
            [
              { id: 'dark', label: 'Oscuro' },
              { id: 'light', label: 'Claro Glass' },
              { id: 'walkman', label: 'Walkman' },
              { id: 'futuristic', label: 'Futurista' },
            ] as { id: AppThemeMode; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onUpdateSettings({ themeMode: t.id })}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                (settings.themeMode || 'dark') === t.id
                  ? 'bg-cyan-400 text-slate-950'
                  : 'bg-white/8 text-slate-300 hover:bg-white/15'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-white/10 pt-2.5 text-xs">
          <button
            type="button"
            onClick={() => onUpdateSettings({ largeText: !settings.largeText })}
            className={`rounded-xl border px-3 py-2 font-semibold ${
              settings.largeText
                ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                : 'border-white/12 bg-white/5 text-slate-300'
            }`}
          >
            Texto Grande {settings.largeText ? 'ON' : 'OFF'}
          </button>
          <button
            type="button"
            onClick={() => onUpdateSettings({ highContrast: !settings.highContrast })}
            className={`rounded-xl border px-3 py-2 font-semibold ${
              settings.highContrast
                ? 'border-yellow-400/50 bg-yellow-500/20 text-yellow-200'
                : 'border-white/12 bg-white/5 text-slate-300'
            }`}
          >
            Alto Contraste {settings.highContrast ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Honest Hardware & Codec Capability Indicators */}
        <div className="flex flex-wrap gap-1.5 border-t border-white/10 pt-2.5 text-[10px]">
          <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 font-semibold text-emerald-200">
            MP3 · AAC · FLAC · WAV · Opus · OGG · MIDI (Activo)
          </span>
          <span className="rounded-full bg-sky-500/20 px-2.5 py-0.5 font-semibold text-sky-200">
            Audio Espacial Virtual DSP (Activo)
          </span>
          <span className="rounded-full bg-amber-500/18 px-2.5 py-0.5 font-semibold text-amber-200">
            Dolby Atmos / DSD / FM Física (Según hardware y licencia del equipo)
          </span>
        </div>
      </section>

      {/* 5b. Compatibilidad Universal de Dispositivos (2020–2026) */}
      <DeviceCompatibilityPanel
        liquidGlass={settings.liquidGlass}
        powerSaver={Boolean(settings.powerSaver)}
        onTogglePowerSaver={(next) => onUpdateSettings({ powerSaver: next })}
      />

      {/* 6. Almacenamiento */}
      <section className={`anim-card-stagger flex flex-col gap-2.5 rounded-3xl p-4 ${surface}`} style={{ '--stagger': 5 } as React.CSSProperties}>
        <div className="flex items-center gap-2 text-xs font-semibold text-rose-300">
          <HardDrive className="h-4 w-4" />
          <span>Almacenamiento Local</span>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-300">
          <span>
            {trackCount} pistas · {galleryCount} fotos/videos guardados
          </span>
          {storageInfo && (
            <span className="font-mono-tabular text-slate-200">
              {storageInfo.usedMb} MB / {storageInfo.quotaMb} MB
            </span>
          )}
        </div>

        {clearedMsg && <div className="anim-popover-enter text-xs text-emerald-300">{clearedMsg}</div>}

        {confirmClear ? (
          <div className="anim-popover-enter flex flex-col gap-2 rounded-2xl border border-rose-400/40 bg-rose-950/40 p-3">
            <p className="text-xs font-medium text-rose-100">
              ¿Seguro que deseas borrar la música importada y la galería guardada en este dispositivo?
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="press-spring flex min-h-[38px] flex-1 items-center justify-center rounded-xl bg-white/12 px-3 text-xs font-semibold text-white hover:bg-white/20"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={async () => {
                  setConfirmClear(false);
                  await onClearLocalMedia();
                  setClearedMsg('Archivos locales importados y galería borrados.');
                }}
                className="press-spring flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-500"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Confirmar borrado</span>
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setClearedMsg(null);
              setConfirmClear(true);
            }}
            className="press-spring flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-rose-600/20 px-3 text-xs font-semibold text-rose-200 hover:bg-rose-600/35"
          >
            <Trash2 className="h-4 w-4" />
            <span>Limpiar música importada y galería</span>
          </button>
        )}
      </section>
    </div>
  );
};
