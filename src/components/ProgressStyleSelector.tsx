import React, { useId } from 'react';
import { Lock, Waves } from 'lucide-react';
import { isChristmasTipStyle } from '../services/christmasSeason';
import { ProgressMotionStyle, ProgressTipStyle } from '../types/prismatune';
import {
  PROGRESS_TIP_OPTIONS,
  ProgressTipOrnamentArt,
  ProgressTipOrnamentDefs,
} from './ProgressTipOrnament';
import { PROGRESS_MOTION_OPTIONS } from './WavyProgressBar';

interface ProgressStyleSelectorProps {
  animated: boolean;
  motionStyle: ProgressMotionStyle;
  tipStyle: ProgressTipStyle;
  liquidGlass: boolean;
  christmasSeasonActive?: boolean;
  onLockedChristmasTip?: () => void;
  onToggleAnimated: (next: boolean) => void;
  onChangeStyle: (style: ProgressMotionStyle) => void;
  onChangeTip: (tip: ProgressTipStyle) => void;
  compact?: boolean;
}

export const ProgressStyleSelector: React.FC<ProgressStyleSelectorProps> = ({
  animated,
  motionStyle,
  tipStyle,
  liquidGlass,
  christmasSeasonActive = true,
  onLockedChristmasTip,
  onToggleAnimated,
  onChangeStyle,
  onChangeTip,
  compact = false,
}) => {
  const iconPrefix = useId().replace(/:/g, '');
  const surface = liquidGlass ? 'glass-surface-subtle' : 'flat-surface-subtle';

  return (
    <div className={`flex flex-col gap-2.5 rounded-2xl p-3 ${surface}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Waves className="h-4 w-4 shrink-0 text-rose-300" />
          <div>
            <div className="text-xs font-semibold text-white">Barra ondulada animada</div>
            {!compact && (
              <div className="text-[11px] text-slate-400">
                {animated
                  ? 'Activa: guarda tu movimiento y adorno al cambiar de pantalla o cerrar'
                  : 'Desactivada: línea recta normal clásica'}
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={animated}
          aria-label="Activar o desactivar barra de progreso ondulada"
          onClick={() => onToggleAnimated(!animated)}
          className={`press-spring relative h-7 w-12 shrink-0 rounded-full border transition-colors duration-200 ${
            animated
              ? 'border-rose-300/45 bg-gradient-to-b from-rose-500 to-rose-700 shadow-[0_0_16px_rgba(244,63,94,0.45),inset_0_1px_0_rgba(255,255,255,0.3)]'
              : 'border-white/15 bg-slate-700/90 shadow-inner'
          }`}
        >
          <span
            className={`block h-5 w-5 rounded-full bg-gradient-to-b from-white to-slate-200 shadow-[0_2px_6px_rgba(0,0,0,0.45)] transition-transform duration-200 ease-[cubic-bezier(0.22,1.25,0.36,1)] ${
              animated ? 'translate-x-6' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {animated && (
        <div className="anim-popover-enter flex flex-col gap-2.5">
          <div>
            <div className="mb-1 text-[11px] font-medium tracking-wide text-slate-300">Tipo de movimiento</div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {PROGRESS_MOTION_OPTIONS.map((opt) => {
                const active = motionStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeStyle(opt.id)}
                    title={opt.description}
                    className={`press-spring min-h-[36px] rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
                      active
                        ? 'border-rose-300/50 bg-gradient-to-b from-rose-500/95 to-rose-700/95 text-white shadow-[0_4px_14px_rgba(225,29,72,0.4),inset_0_1px_0_rgba(255,255,255,0.35)]'
                        : 'border-white/10 bg-white/8 text-slate-200 hover:border-white/25 hover:bg-white/15 hover:text-white'
                    }`}
                  >
                    <span className="block truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between gap-2 text-[11px] font-medium tracking-wide text-slate-300">
              <span>Adorno en la punta (3D)</span>
              {!christmasSeasonActive && (
                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-300/90">
                  <Lock className="h-3 w-3" />
                  Solo 1–25 dic
                </span>
              )}
            </div>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
              {PROGRESS_TIP_OPTIONS.map((opt) => {
                const isChristmasTip = isChristmasTipStyle(opt.id);
                const locked = isChristmasTip && !christmasSeasonActive;
                const active = tipStyle === opt.id && !locked;
                const defId = `sel-${iconPrefix}-${opt.id}`;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-disabled={locked || undefined}
                    onClick={() => {
                      if (locked) {
                        onLockedChristmasTip?.();
                        return;
                      }
                      onChangeTip(opt.id);
                    }}
                    title={
                      locked
                        ? 'Disponible solo en temporada navideña (1 al 25 de diciembre)'
                        : opt.description
                    }
                    className={`press-spring relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-1.5 text-[11px] font-semibold ${
                      locked
                        ? 'cursor-not-allowed border-white/10 bg-white/[0.03] text-slate-500 opacity-60 hover:border-amber-300/30'
                        : active
                        ? 'border-rose-300/60 bg-gradient-to-b from-rose-500/90 to-rose-700/90 text-white shadow-[0_6px_16px_rgba(225,29,72,0.42),inset_0_1px_0_rgba(255,255,255,0.4)]'
                        : 'border-white/10 bg-white/8 text-slate-200 hover:border-white/25 hover:bg-white/15 hover:text-white'
                    }`}
                  >
                    {locked && (
                      <span
                        className="absolute top-1 right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-black/60 text-amber-300"
                        aria-hidden="true"
                      >
                        <Lock className="h-2 w-2" />
                      </span>
                    )}
                    <svg
                      viewBox="-14 -14 28 28"
                      className={`h-6 w-6 overflow-visible ${locked ? 'grayscale opacity-75' : ''}`}
                      aria-hidden="true"
                    >
                      <defs>
                        <ProgressTipOrnamentDefs
                          idPrefix={defId}
                          accentStart="#fda4af"
                          accentEnd="#e11d48"
                        />
                      </defs>
                      <ProgressTipOrnamentArt tipStyle={opt.id} idPrefix={defId} disabled={locked} />
                    </svg>
                    <span className="max-w-full truncate text-[10px]">
                      {opt.id === 'bead'
                        ? 'Bolita'
                        : opt.id === 'house'
                        ? 'Casita'
                        : opt.id === 'tree'
                        ? 'Árbol'
                        : opt.id === 'snowman'
                        ? 'Muñeco'
                        : 'Esfera'}
                    </span>
                  </button>
                );
              })}
            </div>
            {!christmasSeasonActive && (
              <p className="mt-1.5 text-[10px] leading-snug text-amber-200/80">
                Los estilos navideños de la bolita estarán bloqueados hasta el próximo 1 de
                diciembre.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
