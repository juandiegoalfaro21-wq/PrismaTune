import React from 'react';
import {
  AlertTriangle,
  Bluetooth,
  Calculator,
  Calendar,
  Camera,
  Disc3,
  FolderPlus,
  Grid,
  Headphones,
  Music2,
  Pause,
  Play,
  Settings,
  SkipForward,
  Snowflake,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import {
  AppModuleId,
  BluetoothDevice,
  ProgressMotionStyle,
  ProgressTipStyle,
  Track,
} from '../types/prismatune';
import { ChristmasVillageScene, SnowCap } from './ChristmasDecorations';
import { ProgressStyleSelector } from './ProgressStyleSelector';
import { PROGRESS_TIP_OPTIONS } from './ProgressTipOrnament';
import { PROGRESS_MOTION_OPTIONS, WavyProgressBar } from './WavyProgressBar';
import ultrapodStageScene from '../assets/images/ultrapod_stage_scene_1797433402669.jpg';
import ultrapodPinkCrystalIcon from '../assets/images/ultrapod_pink_crystal_icon_1797433400687.jpg';

interface HomePlayerScreenProps {
  liquidGlass: boolean;
  christmasMode?: boolean;
  track: Track | null;
  isPlaying: boolean;
  isAudioLoading?: boolean;
  audioError?: string | null;
  canSkip?: boolean;
  currentTime: number;
  duration: number;
  internalVolume: number;
  internalMuted: boolean;
  connectedBt: BluetoothDevice | null;
  progressBarAnimated: boolean;
  progressBarStyle: ProgressMotionStyle;
  progressBarTip: ProgressTipStyle;
  christmasSeasonActive?: boolean;
  onChristmasLockedAttempt?: () => void;
  onToggleProgressBarAnimated: (next: boolean) => void;
  onChangeProgressBarStyle: (style: ProgressMotionStyle) => void;
  onChangeProgressBarTip: (tip: ProgressTipStyle) => void;
  onSeek: (sec: number) => void;
  onTogglePlay: () => void;
  onNextTrack?: () => void;
  onClearAudioError?: () => void;
  onChangeInternalVolume: (vol: number) => void;
  onToggleInternalMute: () => void;
  onNavigate: (module: AppModuleId) => void;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const HomePlayerScreen: React.FC<HomePlayerScreenProps> = ({
  liquidGlass,
  christmasMode = false,
  track,
  isPlaying,
  isAudioLoading = false,
  audioError = null,
  canSkip = false,
  currentTime,
  duration,
  internalVolume,
  internalMuted,
  connectedBt,
  progressBarAnimated,
  progressBarStyle,
  progressBarTip,
  christmasSeasonActive = true,
  onChristmasLockedAttempt,
  onToggleProgressBarAnimated,
  onChangeProgressBarStyle,
  onChangeProgressBarTip,
  onSeek,
  onTogglePlay,
  onNextTrack,
  onClearAudioError,
  onChangeInternalVolume,
  onToggleInternalMute,
  onNavigate,
}) => {
  const [showBarMenu, setShowBarMenu] = React.useState(false);
  const volPercent = internalMuted ? 0 : Math.round(internalVolume * 100);
  const activeStyleLabel =
    PROGRESS_MOTION_OPTIONS.find((o) => o.id === progressBarStyle)?.label || 'Serpiente';
  const activeTipShort =
    progressBarTip === 'bead'
      ? ''
      : ` · ${
          progressBarTip === 'house'
            ? 'Casita'
            : progressBarTip === 'tree'
            ? 'Árbol'
            : progressBarTip === 'snowman'
            ? 'Muñeco'
            : 'Esfera'
        }`;

  const quickDock: { id: AppModuleId; label: string; icon: React.ReactNode }[] = [
    { id: 'music', label: 'Música', icon: <Music2 className="h-4 w-4" /> },
    { id: 'spotify', label: 'Streaming', icon: <Disc3 className="h-4 w-4" /> },
    { id: 'bluetooth', label: 'Audífonos', icon: <Bluetooth className="h-4 w-4" /> },
    { id: 'camera', label: 'Cámara', icon: <Camera className="h-4 w-4" /> },
    { id: 'calculator', label: 'Calc', icon: <Calculator className="h-4 w-4" /> },
    { id: 'calendar', label: 'Agenda', icon: <Calendar className="h-4 w-4" /> },
    { id: 'launcher', label: 'Todo', icon: <Grid className="h-4 w-4" /> },
    { id: 'settings', label: 'Ajustes', icon: <Settings className="h-4 w-4" /> },
  ];

  return (
    <div className="flex flex-1 flex-col justify-between gap-2.5 px-4 py-2.5">
      {/* Upper Decorative Acoustic Stage Scene + Central Rose Crystal Emblem */}
      <div
        className={`relative overflow-hidden rounded-3xl transition-all ${
          liquidGlass ? 'glass-surface' : 'flat-surface'
        } ${christmasMode ? 'christmas-shell-frost' : ''}`}
      >
        {christmasMode && <SnowCap />}
        <div
          className={`relative w-full overflow-hidden ${
            christmasMode
              ? 'h-36 bg-[#07111e] sm:h-40'
              : 'h-28 sm:h-32'
          }`}
        >
          {christmasMode ? (
            <ChristmasVillageScene compact />
          ) : (
            <>
              <img
                src={ultrapodStageScene}
                alt="Escena acústica decorativa PrismaTune"
                referrerPolicy="no-referrer"
                className={`h-full w-full object-cover contrast-[1.06] saturate-[1.05] transition-opacity duration-300 ${
                  liquidGlass ? 'opacity-92' : 'opacity-45 grayscale-[35%]'
                }`}
              />
              {liquidGlass && (
                <div
                  aria-hidden="true"
                  className="glass-specular-sheen pointer-events-none absolute inset-0 opacity-50"
                />
              )}
            </>
          )}
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#090b10] via-[#090b10]/20 to-black/35"
            aria-hidden="true"
          />

          <div className="absolute top-3 left-4 right-4 flex items-center justify-between text-xs text-slate-200">
            <span className="flex items-center gap-1.5 font-display font-semibold tracking-wide text-white/95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]">
              {christmasMode && <Snowflake className="h-3.5 w-3.5 text-sky-200" />}
              <span>{christmasMode ? 'PrismaTune · Navidad' : 'PrismaTune OS'}</span>
            </span>
            <button
              type="button"
              onClick={() => onNavigate('bluetooth')}
              className="flex items-center gap-1.5 text-slate-200/95 transition hover:text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)]"
            >
              <Headphones className="h-3.5 w-3.5 text-rose-300" />
              <span className="max-w-[140px] truncate">
                {connectedBt
                  ? connectedBt.battery !== null
                    ? `${connectedBt.name} · ${connectedBt.battery}%`
                    : connectedBt.name
                  : 'Altavoz local'}
              </span>
            </button>
          </div>
        </div>

        {/* Central Rose-Pink Crystal Music + Microphone Emblem */}
        <div className="relative -mt-10 flex flex-col items-center px-4 pb-3">
          <button
            type="button"
            onClick={() => onNavigate('music')}
            aria-label="Abrir reproductor de música local"
            className={`press-spring group relative h-18 w-18 overflow-hidden rounded-[22px] ${
              christmasMode
                ? 'border-2 border-sky-200/85 shadow-[0_14px_32px_-6px_rgba(56,189,248,0.62),0_4px_12px_rgba(0,0,0,0.7)]'
                : liquidGlass
                ? 'border border-rose-200/60 shadow-[0_14px_32px_-6px_rgba(225,29,72,0.62),0_4px_12px_rgba(0,0,0,0.7)]'
                : 'border border-rose-500/40 bg-[#1a1d26]'
            }`}
          >
            <img
              src={ultrapodPinkCrystalIcon}
              alt="Icono cristal rosa de música y micrófono PrismaTune"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover contrast-[1.05] saturate-[1.08] transition-transform duration-300 ease-[cubic-bezier(0.22,1.25,0.36,1)] group-hover:scale-108"
            />
            {(liquidGlass || christmasMode) && (
              <>
                <span
                  className="pointer-events-none absolute inset-x-1.5 top-0.5 h-3 rounded-full bg-gradient-to-b from-white/45 to-transparent"
                  aria-hidden="true"
                />
                <span
                  className="pointer-events-none absolute inset-0 rounded-[22px] ring-1 ring-inset ring-white/35"
                  aria-hidden="true"
                />
              </>
            )}
          </button>

          <p className="mt-1.5 text-xs font-medium text-slate-300">
            {track ? `Biblioteca · ${track.folderName}` : 'Centro Multimedia · Archivos locales'}
          </p>
        </div>
      </div>

      {/* Now Playing Card (Real Track or Honest Empty State) */}
      <div
        className={`relative overflow-hidden rounded-3xl p-3.5 transition-all ${
          liquidGlass ? 'glass-surface' : 'flat-surface'
        } ${christmasMode ? 'christmas-shell-frost' : ''}`}
      >
        {christmasMode && <SnowCap />}
        <div className="flex items-center gap-3">
          <div key={track?.id || 'empty-track'} className="anim-song-swap flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('music')}
              className="press-spring relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-white/20 bg-slate-900 shadow-[0_8px_18px_-6px_rgba(0,0,0,0.75)]"
              aria-label="Abrir biblioteca de música local"
            >
              {track?.coverUrl ? (
                <img
                  src={track.coverUrl}
                  alt={`Portada de ${track.title}`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-rose-600/35 via-slate-900 to-slate-950 text-rose-200">
                  <Disc3 className={`h-7 w-7 opacity-90 ${isPlaying && track ? 'anim-disc-spin' : ''}`} />
                </div>
              )}
              {liquidGlass && (
                <span
                  className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/20"
                  aria-hidden="true"
                />
              )}
            </button>

            <div className="min-w-0 flex-1">
              <h1 className="font-display truncate text-base font-semibold text-white sm:text-lg">
                {track ? track.title : 'Sin canciones cargadas'}
              </h1>
              <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-300">
                {track ? (
                  <>
                    <span className="truncate">{track.artist}</span>
                    <span aria-hidden="true">·</span>
                    <span className="shrink-0 font-medium text-rose-300">
                      {isAudioLoading
                        ? 'Cargando...'
                        : audioError
                        ? 'Error de archivo'
                        : isPlaying
                        ? 'Reproduciendo'
                        : 'En pausa'}
                    </span>
                  </>
                ) : (
                  <span className="truncate text-slate-400">
                    Todos los formatos de música compatibles
                  </span>
                )}
              </div>
            </div>
          </div>

          {track ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onTogglePlay();
              }}
              aria-label={isPlaying ? 'Pausar canción' : 'Reproducir canción'}
              className={`press-spring flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white ${
                liquidGlass ? 'glass-button-3d' : 'flat-button'
              }`}
            >
              {isPlaying ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="h-4 w-4 fill-current translate-x-0.5" />
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onNavigate('music');
              }}
              className="press-spring flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-500"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span>Cargar</span>
            </button>
          )}
        </div>

        {audioError && (
          <div
            role="alert"
            className="anim-popover-enter mt-2.5 flex items-start gap-2 rounded-2xl border border-amber-400/35 bg-amber-500/15 px-3 py-2 text-xs text-amber-100"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <p className="min-w-0 flex-1 leading-snug">{audioError}</p>
            <div className="flex shrink-0 items-center gap-1">
              {canSkip && onNextTrack && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onNextTrack();
                  }}
                  className="press-spring flex items-center gap-1 rounded-lg bg-amber-400/25 px-2 py-1 text-[11px] font-semibold text-white hover:bg-amber-400/40"
                >
                  <SkipForward className="h-3 w-3" />
                  <span>Siguiente</span>
                </button>
              )}
              {onClearAudioError && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClearAudioError();
                  }}
                  aria-label="Cerrar aviso"
                  className="press-spring rounded-lg p-1 text-amber-200 hover:bg-white/10"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Interactive Wavy / Straight Progress Bar + Timestamps & Effect Selector */}
        <div className="mt-3">
          <WavyProgressBar
            key={track?.id || 'no-track'}
            value={track && !isAudioLoading ? currentTime : 0}
            max={Math.max(1, duration)}
            disabled={!track || isAudioLoading}
            isPlaying={isPlaying}
            animated={progressBarAnimated}
            motionStyle={progressBarStyle}
            tipStyle={progressBarTip}
            accentTheme={christmasMode ? 'christmas' : 'rose'}
            ariaLabel="Posición de reproducción"
            onChange={onSeek}
          />
          <div className="mt-1 flex items-center justify-between font-mono-tabular text-[11px] text-slate-400">
            <span>{formatTime(track && !isAudioLoading ? currentTime : 0)}</span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setShowBarMenu((v) => !v);
              }}
              aria-expanded={showBarMenu}
              title={
                PROGRESS_TIP_OPTIONS.find((t) => t.id === progressBarTip)?.label || 'Estilo de barra'
              }
              className={`press-spring flex items-center gap-1 rounded-lg px-2 py-0.5 font-sans text-[10px] font-semibold ${
                showBarMenu
                  ? 'bg-rose-600 text-white'
                  : progressBarAnimated
                  ? 'bg-white/10 text-rose-200 hover:bg-white/20'
                  : 'bg-white/8 text-slate-300 hover:bg-white/15'
              }`}
            >
              <Waves className="h-3 w-3" />
              <span>{progressBarAnimated ? `${activeStyleLabel}${activeTipShort}` : 'Recta'}</span>
            </button>
            <span>{formatTime(track ? duration : 0)}</span>
          </div>
          {showBarMenu && (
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

        {/* Dedicated Internal App Volume & Gain Slider */}
        <div className="mt-2.5 flex items-center gap-2.5 border-t border-white/10 pt-2.5">
          <button
            type="button"
            onClick={onToggleInternalMute}
            aria-label={internalMuted ? 'Activar audio interno' : 'Silenciar audio interno'}
            className="press-spring flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-slate-100 hover:bg-white/20"
          >
            {internalMuted || internalVolume === 0 ? (
              <VolumeX className="h-4 w-4 text-rose-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-rose-300" />
            )}
          </button>

          <div className="flex flex-1 flex-col gap-0.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-medium text-slate-300">Volumen interno · App</span>
              <span className="font-mono-tabular font-semibold text-white">
                {volPercent}%
                {volPercent > 100 ? ' (Gain+)' : ''}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={125}
              value={Math.round(internalVolume * 100)}
              onChange={(e) => onChangeInternalVolume(Number(e.target.value) / 100)}
              aria-label="Volumen interno de PrismaTune independiente del sistema"
              className="h-1.5 w-full cursor-pointer accent-rose-500"
            />
          </div>
        </div>
      </div>

      {/* Compact Quick Launcher Dock */}
      <div className="grid grid-cols-4 gap-2">
        {quickDock.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onNavigate(item.id)}
            style={{ '--stagger': idx } as React.CSSProperties}
            className={`anim-card-stagger press-spring group flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-2xl px-2 py-1.5 text-[11px] font-medium text-slate-200 ${
              liquidGlass
                ? 'glass-surface-subtle hover:border-white/28 hover:bg-white/14'
                : 'flat-surface-subtle hover:bg-[#232732]'
            }`}
          >
            <span className="text-rose-300 transition-transform duration-200 ease-[cubic-bezier(0.22,1.25,0.36,1)] group-hover:scale-115">
              {item.icon}
            </span>
            <span className="max-w-full truncate">{item.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
