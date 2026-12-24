import React, { useEffect, useRef, useState } from 'react';
import {
  Battery,
  CheckCircle2,
  Download,
  HardDrive,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
  Upload,
  Wifi,
} from 'lucide-react';
import { audioEngine, AudioEngineDiagnostics } from '../../services/audioEngine';
import { mediaDB, storage } from '../../services/storage';
import { Track } from '../../types/prismatune';

interface DiagnosticsModuleProps {
  liquidGlass: boolean;
  tracks: Track[];
  isOnline: boolean;
  batteryLevel: number | null;
  isCharging: boolean;
  onBackupRestored: () => void;
}

function formatMB(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const DiagnosticsModule: React.FC<DiagnosticsModuleProps> = ({
  liquidGlass,
  tracks,
  isOnline,
  batteryLevel,
  isCharging,
  onBackupRestored,
}) => {
  const [diag, setDiag] = useState<AudioEngineDiagnostics | null>(null);
  const [audioStats, setAudioStats] = useState<{ count: number; totalBytes: number }>({
    count: 0,
    totalBytes: 0,
  });
  const [missingCount, setMissingCount] = useState<number>(0);
  const [storageQuota, setStorageQuota] = useState<{ usage: number; quota: number } | null>(null);
  const [permissions, setPermissions] = useState<Array<{ name: string; state: string }>>([]);
  const [busy, setBusy] = useState(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);

  const runCheck = async () => {
    setBusy(true);
    setDiag(audioEngine.getDiagnostics());
    const stats = await mediaDB.getAudioStorageStats();
    setAudioStats(stats);

    // Check which track metadata entries actually have a readable blob in IndexedDB
    let missing = 0;
    for (const t of tracks.slice(0, 120)) {
      const ok = await mediaDB.hasAudioBlob(t.id);
      if (!ok && !t.nativeUrl) missing++;
    }
    setMissingCount(missing);

    if (navigator.storage?.estimate) {
      try {
        const est = await navigator.storage.estimate();
        setStorageQuota({ usage: est.usage || 0, quota: est.quota || 0 });
      } catch {
        setStorageQuota(null);
      }
    }

    const permResults: Array<{ name: string; state: string }> = [];
    if (navigator.permissions?.query) {
      for (const p of ['camera', 'microphone', 'notifications'] as PermissionName[]) {
        try {
          const status = await navigator.permissions.query({ name: p });
          permResults.push({ name: p, state: status.state });
        } catch {
          permResults.push({ name: p, state: 'N/D' });
        }
      }
    }
    setPermissions(permResults);
    setBusy(false);
  };

  useEffect(() => {
    void runCheck();
  }, [tracks.length]);

  const handleExportBackup = () => {
    const json = storage.buildBackupJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PrismaTune-Backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBackupNotice('Respaldo JSON descargado correctamente.');
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const res = storage.restoreBackupJSON(text);
      setBackupNotice(res.message);
      if (res.ok) {
        onBackupRestored();
      }
    } catch {
      setBackupNotice('No se pudo leer el archivo seleccionado.');
    }
  };

  const coversCount = tracks.filter((t) => Boolean(t.coverUrl)).length;
  const surface = liquidGlass ? 'glass-surface-subtle' : 'flat-surface-subtle';

  return (
    <div className="flex flex-col gap-3 text-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-teal-500/25 text-teal-200">
            <Stethoscope className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold">Diagnóstico y Respaldo</h2>
            <p className="text-[11px] text-white/65">
              Estado real de audio, carátulas, almacenamiento, permisos y batería
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void runCheck()}
          className="press-spring flex items-center gap-1.5 rounded-full bg-white/14 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/24"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
          <span>Revisar</span>
        </button>
      </div>

      {/* Live Metrics Grid */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className={`rounded-2xl p-3 ${surface}`}>
          <div className="flex items-center gap-1.5 text-[11px] text-white/65">
            <Battery className="h-3.5 w-3.5 text-emerald-300" />
            <span>Batería real</span>
          </div>
          <div className="mt-1 font-mono-tabular text-lg font-bold">
            {batteryLevel !== null ? `${batteryLevel}%` : 'N/D'}
            {isCharging ? ' ⚡' : ''}
          </div>
        </div>

        <div className={`rounded-2xl p-3 ${surface}`}>
          <div className="flex items-center gap-1.5 text-[11px] text-white/65">
            <Wifi className="h-3.5 w-3.5 text-sky-300" />
            <span>Conexión</span>
          </div>
          <div className="mt-1 text-lg font-bold">
            {isOnline ? 'En línea' : 'Offline'}
          </div>
        </div>

        <div className={`rounded-2xl p-3 ${surface}`}>
          <div className="flex items-center gap-1.5 text-[11px] text-white/65">
            <HardDrive className="h-3.5 w-3.5 text-amber-300" />
            <span>Audios guardados</span>
          </div>
          <div className="mt-1 font-mono-tabular text-lg font-bold">
            {audioStats.count} ({formatMB(audioStats.totalBytes)})
          </div>
        </div>

        <div className={`rounded-2xl p-3 ${surface}`}>
          <div className="flex items-center gap-1.5 text-[11px] text-white/65">
            <CheckCircle2 className="h-3.5 w-3.5 text-rose-300" />
            <span>Carátulas / Faltantes</span>
          </div>
          <div className="mt-1 font-mono-tabular text-lg font-bold">
            {coversCount} / {missingCount}
          </div>
        </div>
      </div>

      {/* Audio Engine Detail */}
      <div className={`rounded-3xl p-4 text-xs ${surface}`}>
        <div className="mb-2 font-semibold text-teal-200">Motor de Audio Web</div>
        <div className="grid grid-cols-2 gap-y-1.5 gap-x-4 text-white/80">
          <span>Estado AudioContext:</span>
          <span className="font-mono-tabular font-semibold text-white">{diag?.contextState || '—'}</span>
          <span>Frecuencia de muestreo:</span>
          <span className="font-mono-tabular font-semibold text-white">
            {diag?.sampleRate ? `${diag.sampleRate} Hz` : 'Al reproducir'}
          </span>
          <span>Crossfade activo:</span>
          <span className="font-mono-tabular font-semibold text-white">{diag?.crossfadeSec ?? 0} s</span>
          <span>URLs en caché rápida:</span>
          <span className="font-mono-tabular font-semibold text-white">{diag?.cachedUrlsCount ?? 0}</span>
          {storageQuota && (
            <>
              <span>Espacio total del navegador:</span>
              <span className="font-mono-tabular font-semibold text-white">
                {formatMB(storageQuota.usage)} / {formatMB(storageQuota.quota)}
              </span>
            </>
          )}
        </div>
        {diag?.lastError && (
          <div className="mt-2 rounded-xl bg-rose-500/20 px-3 py-1.5 text-[11px] text-rose-200">
            Último aviso: {diag.lastError}
          </div>
        )}
      </div>

      {/* Permissions */}
      {permissions.length > 0 && (
        <div className={`rounded-3xl p-4 text-xs ${surface}`}>
          <div className="mb-2 flex items-center gap-1.5 font-semibold text-sky-200">
            <ShieldCheck className="h-4 w-4" />
            <span>Permisos del dispositivo</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {permissions.map((p) => (
              <span
                key={p.name}
                className="rounded-full border border-white/15 bg-white/8 px-3 py-1 text-[11px] capitalize"
              >
                {p.name}: <strong>{p.state}</strong>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Backup & Restore JSON */}
      <div className={`rounded-3xl p-4 ${surface}`}>
        <div className="text-xs font-semibold text-white">Respaldo y Restauración (JSON)</div>
        <p className="mt-0.5 text-[11px] text-white/65">
          Exporta o restaura tus ajustes, ecualizador, playlists, letras LRC, calendario, notas y apps personalizadas.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportBackup}
            className="press-spring flex items-center gap-1.5 rounded-full bg-teal-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-teal-400"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Exportar respaldo</span>
          </button>
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="press-spring flex items-center gap-1.5 rounded-full bg-white/14 px-4 py-2 text-xs font-semibold text-white hover:bg-white/24"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Restaurar respaldo</span>
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportBackup}
            className="hidden"
          />
        </div>
        {backupNotice && (
          <div className="mt-2 rounded-xl bg-emerald-500/20 px-3 py-1.5 text-[11px] text-emerald-200">
            {backupNotice}
          </div>
        )}
      </div>
    </div>
  );
};
