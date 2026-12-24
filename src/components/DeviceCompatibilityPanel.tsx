import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  Search,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import {
  ALL_COMPATIBLE_DEVICES,
  DeviceBrand,
  HONOR_DEVICES,
  IPHONE_DEVICES,
  SAMSUNG_DEVICES,
  detectCurrentDeviceProfile,
} from '../services/deviceCompatibility';

interface DeviceCompatibilityPanelProps {
  liquidGlass: boolean;
  powerSaver: boolean;
  onTogglePowerSaver: (next: boolean) => void;
}

type BrandFilter = 'Todos' | DeviceBrand;

export const DeviceCompatibilityPanel: React.FC<DeviceCompatibilityPanelProps> = ({
  liquidGlass,
  powerSaver,
  onTogglePowerSaver,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [brand, setBrand] = useState<BrandFilter>('Todos');
  const [query, setQuery] = useState('');

  const profile = useMemo(() => detectCurrentDeviceProfile(), []);

  const filteredDevices = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_COMPATIBLE_DEVICES.filter((d) => {
      if (brand !== 'Todos' && d.brand !== brand) return false;
      if (!q) return true;
      return (
        d.model.toLowerCase().includes(q) ||
        d.brand.toLowerCase().includes(q) ||
        d.year.toLowerCase().includes(q)
      );
    });
  }, [brand, query]);

  const cardClass = liquidGlass ? 'glass-surface' : 'flat-surface';

  return (
    <section className={`anim-card-stagger flex flex-col gap-3 rounded-3xl p-4 ${cardClass}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-sky-300">
          <Smartphone className="h-4 w-4" />
          <span>Compatibilidad Universal (2020–2026)</span>
        </div>
        <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200">
          {ALL_COMPATIBLE_DEVICES.length} modelos
        </span>
      </div>

      {/* Live detected device info */}
      <div className="flex flex-col gap-1.5 rounded-2xl border border-white/10 bg-black/25 p-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-semibold text-white">
            <Cpu className="h-3.5 w-3.5 text-sky-300" />
            <span>
              Tu equipo: {profile.os} · {profile.browser}
            </span>
          </div>
          <span className="font-mono-tabular text-[11px] text-slate-300">
            {profile.screenInfo}
            {profile.memoryGb ? ` · ${profile.memoryGb} GB RAM` : ''}
            {profile.cores ? ` · ${profile.cores} núcleos` : ''}
          </span>
        </div>
        <div className="text-[11px] text-slate-300">{profile.installTip}</div>
        <div className="mt-1 flex flex-wrap gap-1.5 text-[10px]">
          <span className="rounded-full bg-sky-500/18 px-2 py-0.5 text-sky-200">
            Samsung: {SAMSUNG_DEVICES.length}
          </span>
          <span className="rounded-full bg-indigo-500/18 px-2 py-0.5 text-indigo-200">
            HONOR: {HONOR_DEVICES.length}
          </span>
          <span className="rounded-full bg-rose-500/18 px-2 py-0.5 text-rose-200">
            iPhone: {IPHONE_DEVICES.length}
          </span>
          {profile.isFoldableOrWide && (
            <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-amber-200">
              Pantalla plegable/ancha detectada
            </span>
          )}
        </div>
      </div>

      {/* Auto-optimization switch for older/low-RAM devices */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-sm font-medium text-white">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            <span>Modo Ligero / Universal</span>
          </div>
          <div className="text-[11px] text-slate-400">
            Ideal para Galaxy A01–A04 Core, M01/M02, HONOR 9S/X5 o baterías bajas.
          </div>
        </div>
        <button
          type="button"
          onClick={() => onTogglePowerSaver(!powerSaver)}
          className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
            powerSaver
              ? 'border-emerald-400/50 bg-emerald-500/25 text-emerald-100'
              : 'border-white/15 bg-white/10 text-slate-200 hover:bg-white/20'
          }`}
        >
          {powerSaver ? 'Activo' : 'Activar'}
        </button>
      </div>

      {/* Expandable searchable catalog */}
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex items-center justify-between rounded-2xl border border-white/12 bg-white/5 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-white/10"
      >
        <span>
          {expanded
            ? 'Ocultar lista de dispositivos compatibles'
            : `Ver y buscar los ${ALL_COMPATIBLE_DEVICES.length} dispositivos compatibles`}
        </span>
        {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </button>

      {expanded && (
        <div className="flex flex-col gap-2.5 pt-1">
          <div className="flex flex-wrap gap-1.5">
            {(['Todos', 'Samsung', 'HONOR', 'iPhone'] as BrandFilter[]).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBrand(b)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                  brand === b
                    ? 'bg-sky-500/35 text-white ring-1 ring-sky-300/60'
                    : 'bg-white/8 text-slate-300 hover:bg-white/15'
                }`}
              >
                {b}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar modelo (ej. S24, A01 Core, Magic7, iPhone 16)..."
              className="w-full rounded-xl border border-white/12 bg-black/30 py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-400 focus:border-sky-400/50 focus:outline-none"
            />
          </div>

          <div className="max-h-64 overflow-y-auto rounded-2xl border border-white/10 bg-black/25 p-2">
            {filteredDevices.length === 0 ? (
              <div className="py-4 text-center text-xs text-slate-400">
                No se encontraron modelos para “{query}”.
              </div>
            ) : (
              <div className="flex flex-col gap-1">
                {filteredDevices.map((d) => (
                  <div
                    key={`${d.brand}-${d.year}-${d.model}`}
                    className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-[11px] hover:bg-white/6"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <div className="min-w-0">
                        <div className="truncate font-medium text-white">{d.model}</div>
                        {d.note && <div className="truncate text-[10px] text-slate-400">{d.note}</div>}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-semibold ${
                        d.brand === 'iPhone'
                          ? 'bg-rose-500/20 text-rose-200'
                          : 'bg-emerald-500/18 text-emerald-200'
                      }`}
                    >
                      {d.brand === 'iPhone' ? 'Safari PWA' : `APK · ${d.year}`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <p className="text-[10.5px] leading-relaxed text-slate-400">
            <b>Android (Samsung y HONOR 2020–2026):</b> compatible mediante el APK nativo (Android 7.0 a 15+, incluyendo pantallas plegables Z Fold/Flip y Magic V) y versión web/PWA.{' '}
            <b>iPhone (2020–2025):</b> iOS no instala archivos <code>.apk</code>, por lo que funciona al 100% desde <b>Safari → Compartir → Agregar a pantalla de inicio</b> con soporte de Dynamic Island, notch y Web Audio optimizado.
          </p>
        </div>
      )}
    </section>
  );
};
