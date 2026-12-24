import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Edit3, FileUp, Music2, Save, Trash2, X } from 'lucide-react';
import {
  findActiveLyricIndex,
  formatLrcTimestamp,
  parseLrcText,
} from '../services/lrcParser';
import { storage } from '../services/storage';
import { Track } from '../types/prismatune';

interface LyricsSheetProps {
  open: boolean;
  liquidGlass: boolean;
  track: Track | null;
  currentTime: number;
  onSeek: (sec: number) => void;
  onClose: () => void;
}

export const LyricsSheet: React.FC<LyricsSheetProps> = ({
  open,
  liquidGlass,
  track,
  currentTime,
  onSeek,
  onClose,
}) => {
  const [rawText, setRawText] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const activeLineRef = useRef<HTMLButtonElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open || !track) return;
    const saved = storage.getTrackLyrics(track.id);
    setRawText(saved?.rawText || '');
    setIsEditing(false);
    setNotice(null);
  }, [open, track]);

  const parsed = useMemo(() => parseLrcText(rawText), [rawText]);
  const activeIdx = useMemo(
    () => findActiveLyricIndex(parsed.lines, currentTime, parsed.isSynced),
    [parsed, currentTime]
  );

  useEffect(() => {
    if (!open || isEditing || !parsed.isSynced || activeIdx < 0) return;
    activeLineRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [open, isEditing, parsed.isSynced, activeIdx]);

  if (!open) return null;

  const handleSave = () => {
    if (!track) return;
    const info = parseLrcText(rawText);
    storage.saveTrackLyrics({
      trackId: track.id,
      rawText,
      isSynced: info.isSynced,
      updatedAt: Date.now(),
    });
    setIsEditing(false);
    setNotice(info.isSynced ? 'Letra sincronizada (.LRC) guardada.' : 'Letra guardada.');
    window.setTimeout(() => setNotice(null), 2200);
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !track) return;
    try {
      const content = await file.text();
      setRawText(content);
      const info = parseLrcText(content);
      storage.saveTrackLyrics({
        trackId: track.id,
        rawText: content,
        isSynced: info.isSynced,
        updatedAt: Date.now(),
      });
      setIsEditing(false);
      setNotice(`Archivo «${file.name}» cargado (${info.lines.length} líneas).`);
      window.setTimeout(() => setNotice(null), 2500);
    } catch {
      setNotice('No se pudo leer el archivo .lrc.');
    }
  };

  return (
    <div
      className="anim-backdrop-enter fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-2 backdrop-blur-md sm:items-center sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label="Letras sincronizadas LRC"
        onClick={(e) => e.stopPropagation()}
        className={`anim-sheet-enter flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-[32px] p-4 sm:p-5 ${
          liquidGlass ? 'glass-surface' : 'flat-surface'
        }`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-white/12 pb-3">
          <div className="min-w-0">
            <h2 className="truncate font-display text-base font-bold text-white">
              {track ? track.title : 'Letras (.LRC)'}
            </h2>
            <p className="truncate text-[11px] text-white/65">
              {track
                ? `${track.artist}${parsed.isSynced ? ' · Sincronizada' : parsed.lines.length > 0 ? ' · Texto simple' : ''}`
                : 'Selecciona una canción'}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {track && (
              <>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  title="Cargar archivo .lrc o .txt"
                  aria-label="Importar archivo LRC"
                  className="press-spring flex h-9 items-center gap-1 rounded-full bg-white/12 px-3 text-xs font-semibold text-white hover:bg-white/22"
                >
                  <FileUp className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">.LRC</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditing((v) => !v)}
                  aria-label={isEditing ? 'Ver letra' : 'Editar letra'}
                  className="press-spring flex h-9 w-9 items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/22"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar letras"
              className="press-spring flex h-9 w-9 items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/22"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".lrc,.txt,text/plain"
            onChange={handleFileImport}
            className="hidden"
          />
        </div>

        {notice && (
          <div className="mt-2 rounded-xl bg-emerald-500/20 px-3 py-1.5 text-[11px] font-medium text-emerald-200">
            {notice}
          </div>
        )}

        <div className="prismatune-scroll mt-3 flex-1 overflow-y-auto pr-1">
          {!track ? (
            <div className="flex flex-col items-center justify-center py-12 text-center text-white/65">
              <Music2 className="mb-2 h-8 w-8 opacity-60" />
              <p className="text-xs">Reproduce una canción local para ver o agregar sus letras.</p>
            </div>
          ) : isEditing ? (
            <div className="flex flex-col gap-3">
              <textarea
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                rows={12}
                placeholder={`Pega una letra o formato .LRC sincronizado:\n[00:12.50] Primera línea...\n[00:18.20] Segunda línea...`}
                className="w-full rounded-2xl border border-white/18 bg-black/40 p-3 font-mono-tabular text-xs leading-relaxed text-white placeholder:text-white/40 focus:border-white/40 focus:outline-none"
              />
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    storage.deleteTrackLyrics(track.id);
                    setRawText('');
                    setIsEditing(false);
                  }}
                  className="flex items-center gap-1.5 rounded-full bg-rose-500/20 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/35"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Borrar</span>
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="flex items-center gap-1.5 rounded-full bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-600"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>Guardar letra</span>
                </button>
              </div>
            </div>
          ) : parsed.lines.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center text-white/70">
              <Music2 className="h-9 w-9 opacity-60" />
              <p className="max-w-xs text-xs">
                Esta canción aún no tiene letra guardada. Importa un archivo <strong>.lrc</strong> local o escríbela.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="press-spring flex items-center gap-1.5 rounded-full bg-white/16 px-4 py-2 text-xs font-semibold text-white hover:bg-white/25"
                >
                  <FileUp className="h-3.5 w-3.5" />
                  <span>Importar .LRC</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="press-spring flex items-center gap-1.5 rounded-full bg-rose-500/80 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Pegar / Escribir</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 py-6 text-center">
              {parsed.lines.map((line, idx) => {
                const isActive = parsed.isSynced && idx === activeIdx;
                const isPast = parsed.isSynced && activeIdx >= 0 && idx < activeIdx;
                return (
                  <button
                    key={`${idx}-${line.timeSec}`}
                    ref={isActive ? activeLineRef : null}
                    type="button"
                    disabled={!parsed.isSynced}
                    onClick={() => parsed.isSynced && onSeek(line.timeSec)}
                    className={`w-full rounded-2xl px-3 py-1.5 transition-all duration-300 ${
                      isActive
                        ? 'scale-[1.03] bg-white/12 font-display text-lg font-bold text-white shadow-[0_0_24px_rgba(255,255,255,0.16)] sm:text-xl'
                        : isPast
                        ? 'text-sm font-medium text-white/45 hover:text-white/75'
                        : 'text-sm font-medium text-white/72 hover:bg-white/6 hover:text-white'
                    }`}
                  >
                    {parsed.isSynced && (
                      <span className="mr-2 font-mono-tabular text-[10px] text-white/40">
                        {formatLrcTimestamp(line.timeSec)}
                      </span>
                    )}
                    <span>{line.text}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
