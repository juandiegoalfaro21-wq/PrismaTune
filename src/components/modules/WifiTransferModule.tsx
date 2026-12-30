import React, { useCallback, useEffect, useState } from 'react';
import { Check, Copy, DownloadCloud, ExternalLink, RefreshCw, Trash2, Wifi } from 'lucide-react';
import { Track } from '../../types/prismatune';
import { importCollectedAudioItems } from '../../services/localLibraryScanner';

interface WifiInfo {
  lanUrls: string[];
  currentOriginUrl: string;
  inboxCount: number;
  maxFileMB: number;
}

interface InboxItem {
  id: string;
  originalName: string;
  safeName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: number;
}

interface WifiTransferModuleProps {
  liquidGlass: boolean;
  existingTracks?: Track[];
  onImportTracks: (newTracks: Track[], folderName: string) => void;
}

export const WifiTransferModule: React.FC<WifiTransferModuleProps> = ({
  liquidGlass,
  existingTracks = [],
  onImportTracks,
}) => {
  const [info, setInfo] = useState<WifiInfo | null>(null);
  const [items, setItems] = useState<InboxItem[]>([]);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [importingId, setImportingId] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [infoRes, inboxRes] = await Promise.all([
        fetch('/api/wifi-transfer/info'),
        fetch('/api/wifi-transfer/inbox'),
      ]);
      if (infoRes.ok) {
        setInfo((await infoRes.json()) as WifiInfo);
      }
      if (inboxRes.ok) {
        const data = (await inboxRes.json()) as { items?: InboxItem[] };
        setItems(data.items || []);
      }
    } catch {
      setStatus('No se pudo conectar con el servicio local de Transferencia Wi-Fi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, 6000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      window.setTimeout(() => setCopiedUrl(null), 2000);
    } catch {
      // ignore clipboard blocked
    }
  };

  const handleImportItem = async (item: InboxItem) => {
    setImportingId(item.id);
    setStatus(null);
    try {
      const resp = await fetch(`/api/wifi-transfer/file/${encodeURIComponent(item.id)}`);
      if (!resp.ok) {
        setStatus('No se pudo descargar el archivo desde la bandeja.');
        return;
      }
      const blob = await resp.blob();
      const file = new File([blob], item.originalName, { type: item.mimeType || blob.type || 'audio/mpeg' });
      const res = await importCollectedAudioItems({
        items: [
          {
            file,
            dirPath: 'Wi-Fi Transfer',
            subfolderName: 'Wi-Fi Transfer',
            relativePath: `Wi-Fi Transfer/${item.originalName}`,
          },
        ],
        folderCoversByDir: new Map(),
        folderId: 'wifi-transfer',
        folderName: 'Wi-Fi Transfer',
        existingTracks,
      });
      if (res.imported.length > 0) {
        onImportTracks(res.imported, 'Wi-Fi Transfer');
        await fetch(`/api/wifi-transfer/file/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
        setStatus(`«${item.originalName}» agregado a tu biblioteca real.`);
        await refresh();
      } else if (res.skippedExisting > 0) {
        await fetch(`/api/wifi-transfer/file/${encodeURIComponent(item.id)}`, { method: 'DELETE' });
        setStatus(`«${item.originalName}» ya estaba en tu biblioteca.`);
        await refresh();
      } else {
        setStatus('El archivo no se reconoció como audio válido.');
      }
    } catch {
      setStatus('Error al importar el archivo.');
    } finally {
      setImportingId(null);
    }
  };

  const handleDeleteItem = async (id: string) => {
    await fetch(`/api/wifi-transfer/file/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
    await refresh();
  };

  const surface = liquidGlass ? 'glass-surface-subtle' : 'flat-surface-subtle';
  const primaryUrl = info?.lanUrls[0] || info?.currentOriginUrl || `${window.location.origin}/wifi-upload`;

  return (
    <div className="flex flex-col gap-3 text-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-cyan-500/25 text-cyan-200">
            <Wifi className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold">Transferencia Wi-Fi Local</h2>
            <p className="text-[11px] text-white/65">
              Envía música desde otro celular o PC usando el navegador
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          className="press-spring flex items-center gap-1.5 rounded-full bg-white/14 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/24"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Actualizar</span>
        </button>
      </div>

      {/* Real Connection Link Card */}
      <div className={`rounded-3xl p-4 ${surface}`}>
        <div className="text-xs font-semibold text-cyan-200">
          Abre este enlace en tu PC o celular para subir archivos:
        </div>
        <div className="mt-2 flex items-center gap-2 rounded-2xl border border-white/16 bg-black/35 px-3 py-2.5">
          <span className="min-w-0 flex-1 truncate font-mono-tabular text-xs text-white">
            {primaryUrl}
          </span>
          <button
            type="button"
            onClick={() => void copyUrl(primaryUrl)}
            className="press-spring flex shrink-0 items-center gap-1 rounded-full bg-cyan-500/30 px-3 py-1 text-[11px] font-semibold text-cyan-100 hover:bg-cyan-500/45"
          >
            {copiedUrl === primaryUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedUrl === primaryUrl ? 'Copiado' : 'Copiar'}</span>
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-white/65">
          <a
            href="/wifi-upload"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 rounded-full bg-white/12 px-3 py-1 text-white hover:bg-white/20"
          >
            <ExternalLink className="h-3 w-3" />
            <span>Abrir página de subida</span>
          </a>
          <span>Máx. {info?.maxFileMB ?? 150} MB por archivo</span>
        </div>
      </div>

      {status && (
        <div className="rounded-2xl border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-2 text-xs text-emerald-200">
          {status}
        </div>
      )}

      {/* Inbox */}
      <div className={`rounded-3xl p-4 ${surface}`}>
        <div className="mb-2 flex items-center justify-between text-xs font-semibold">
          <span>Bandeja recibida ({items.length})</span>
          <span className="text-[10px] text-white/55">Auto-actualiza cada 6 s</span>
        </div>
        {items.length === 0 ? (
          <div className="py-8 text-center text-xs text-white/60">
            Esperando canciones… Sube archivos desde el enlace de arriba y aparecerán aquí.
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-white/12 bg-white/6 px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-semibold text-white">
                    {item.originalName}
                  </div>
                  <div className="text-[10px] text-white/55">
                    {(item.sizeBytes / (1024 * 1024)).toFixed(2)} MB
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    disabled={importingId === item.id}
                    onClick={() => void handleImportItem(item)}
                    className="press-spring flex items-center gap-1 rounded-full bg-emerald-500 px-3 py-1.5 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                  >
                    <DownloadCloud className="h-3.5 w-3.5" />
                    <span>{importingId === item.id ? 'Importando…' : 'Guardar'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteItem(item.id)}
                    aria-label="Eliminar archivo recibido"
                    className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-500/20 text-rose-200 hover:bg-rose-500/35"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
