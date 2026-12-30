import React, { useRef, useState } from 'react';
import {
  Camera,
  Download,
  Heart,
  Image as ImageIcon,
  Play,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { GalleryItem } from '../../types/prismatune';

interface GalleryModuleProps {
  liquidGlass: boolean;
  items: GalleryItem[];
  onToggleFavorite: (id: string) => void;
  onDeleteItem: (id: string) => void;
  onImportMedia: (item: GalleryItem) => void;
  onOpenCamera: () => void;
}

function formatBytes(bytes?: number): string {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const GalleryModule: React.FC<GalleryModuleProps> = ({
  liquidGlass,
  items,
  onToggleFavorite,
  onDeleteItem,
  onImportMedia,
  onOpenCamera,
}) => {
  const [filter, setFilter] = useState<'all' | 'photo' | 'video' | 'favorite'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);

  const filtered = items.filter((item) => {
    if (filter === 'photo') return item.kind === 'photo';
    if (filter === 'video') return item.kind === 'video';
    if (filter === 'favorite') return item.favorite;
    return true;
  });

  const activeItem = items.find((i) => i.id === selectedId) || null;
  const surface = liquidGlass ? 'glass-surface-subtle' : 'flat-surface-subtle';

  const handleImportFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const MAX_BYTES = 15 * 1024 * 1024;
    const files = Array.from(e.target.files || []);
    setImportError(null);
    const rejected: string[] = [];
    files.forEach((file) => {
      if (file.size > MAX_BYTES) {
        rejected.push(file.name);
        return;
      }
      const isVideo = file.type.startsWith('video/');
      const reader = new FileReader();
      reader.onerror = () => {
        setImportError(`No se pudo leer "${file.name}".`);
      };
      reader.onloadend = () => {
        if (typeof reader.result !== 'string') return;
        onImportMedia({
          id: `${isVideo ? 'video' : 'photo'}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind: isVideo ? 'video' : 'photo',
          title: file.name.replace(/\.[^/.]+$/, ''),
          createdAt: Date.now(),
          dataUrl: reader.result,
          favorite: false,
          sizeBytes: file.size,
        });
      };
      reader.readAsDataURL(file);
    });
    if (rejected.length > 0) {
      setImportError(
        `Archivo(s) mayores a 15 MB omitidos para evitar saturar el almacenamiento local: ${rejected.join(', ')}.`
      );
    }
    e.target.value = '';
  };

  return (
    <div className="flex flex-1 flex-col gap-3 px-4 py-3">
      <input
        ref={importRef}
        type="file"
        multiple
        accept="image/*,video/*"
        className="hidden"
        onChange={handleImportFiles}
      />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">Galería Local</h2>
          <p className="text-xs text-slate-400">
            {items.length} archivos · Fotos y videos guardados en el dispositivo
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className={`press-spring flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-white ${surface}`}
          >
            <Upload className="h-4 w-4" />
            <span>Importar</span>
          </button>
          <button
            type="button"
            onClick={onOpenCamera}
            className={`press-spring flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white ${
              liquidGlass ? 'glass-button-3d' : 'flat-button'
            }`}
          >
            <Camera className="h-4 w-4 text-rose-300" />
            <span>Cámara</span>
          </button>
        </div>
      </div>

      {importError && (
        <div className="rounded-2xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2 text-xs text-amber-100">
          {importError}
        </div>
      )}

      {/* Filter Segmented Bar */}
      <div className={`grid grid-cols-4 gap-1 rounded-xl p-1 ${surface}`}>
        {(
          [
            { id: 'all', label: 'Todo' },
            { id: 'photo', label: 'Fotos' },
            { id: 'video', label: 'Videos' },
            { id: 'favorite', label: 'Favoritos' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`press-spring min-h-[36px] rounded-lg text-xs font-semibold transition-all duration-200 ${
              filter === tab.id ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-300 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Media Grid */}
      {filtered.length === 0 ? (
        <div
          key={`empty-${filter}`}
          className={`anim-tab-enter flex flex-1 min-h-[240px] flex-col items-center justify-center gap-2 rounded-3xl p-6 text-center ${surface}`}
        >
          <ImageIcon className="h-9 w-9 text-slate-400" />
          <p className="text-sm font-medium text-white">Galería vacía en esta categoría</p>
          <p className="max-w-xs text-xs text-slate-400">
            Toma una fotografía o video con la Cámara PrismaTune o importa archivos desde tu teléfono.
          </p>
        </div>
      ) : (
        <div key={filter} className="anim-tab-enter grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {filtered.map((item, idx) => (
            <div
              key={item.id}
              style={{ '--stagger': Math.min(idx, 12) } as React.CSSProperties}
              className={`anim-card-stagger group relative aspect-square overflow-hidden rounded-2xl ${surface}`}
            >
              <button
                type="button"
                onClick={() => setSelectedId(item.id)}
                className="h-full w-full text-left"
              >
                {item.kind === 'photo' ? (
                  <img
                    src={item.dataUrl}
                    alt={item.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="relative h-full w-full bg-black">
                    <video
                      src={item.dataUrl}
                      className="h-full w-full object-cover opacity-85"
                      muted
                    />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white">
                        <Play className="h-4 w-4 fill-current translate-x-0.5" />
                      </span>
                    </div>
                  </div>
                )}
              </button>

              <button
                type="button"
                onClick={() => onToggleFavorite(item.id)}
                aria-label="Marcar favorito"
                className="press-spring absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm"
              >
                <Heart
                  className={`h-4 w-4 transition-transform duration-200 ${
                    item.favorite ? 'scale-110 fill-rose-500 text-rose-500' : 'text-white'
                  }`}
                />
              </button>

              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-2.5">
                <div className="truncate text-xs font-medium text-white">{item.title}</div>
                <div className="text-[10px] text-slate-300">
                  {item.kind === 'video' ? `Video · ${item.durationSec ?? 0}s` : 'Foto'}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lightbox Detail Modal */}
      {activeItem && (
        <div className="anim-backdrop-enter fixed inset-0 z-50 flex flex-col justify-between bg-black/90 p-4 backdrop-blur-md">
          <div className="anim-sheet-enter flex flex-1 flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate font-display text-base font-semibold text-white">
                  {activeItem.title}
                </div>
                <div className="text-xs text-slate-400">
                  {new Date(activeItem.createdAt).toLocaleString('es-ES')} ·{' '}
                  {formatBytes(activeItem.sizeBytes)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Cerrar visor"
                className="press-spring flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="my-4 flex flex-1 items-center justify-center overflow-hidden rounded-2xl">
              {activeItem.kind === 'photo' ? (
                <img
                  src={activeItem.dataUrl}
                  alt={activeItem.title}
                  className="max-h-full max-w-full rounded-xl object-contain"
                />
              ) : (
                <video
                  src={activeItem.dataUrl}
                  controls
                  autoPlay
                  className="max-h-full max-w-full rounded-xl"
                />
              )}
            </div>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => onToggleFavorite(activeItem.id)}
                className="press-spring flex min-h-[44px] items-center gap-2 rounded-xl bg-white/10 px-4 text-xs font-semibold text-white hover:bg-white/20"
              >
                <Heart
                  className={`h-4 w-4 ${
                    activeItem.favorite ? 'fill-rose-500 text-rose-500' : 'text-white'
                  }`}
                />
                <span>{activeItem.favorite ? 'Favorito' : 'Marcar favorito'}</span>
              </button>
              <a
                href={activeItem.dataUrl}
                download={`${activeItem.title}.${activeItem.kind === 'video' ? 'webm' : 'jpg'}`}
                className="press-spring flex min-h-[44px] items-center gap-2 rounded-xl bg-white/10 px-4 text-xs font-semibold text-white hover:bg-white/20"
              >
                <Download className="h-4 w-4" />
                <span>Guardar</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  onDeleteItem(activeItem.id);
                  setSelectedId(null);
                }}
                className="press-spring flex min-h-[44px] items-center gap-2 rounded-xl bg-rose-600/80 px-4 text-xs font-semibold text-white hover:bg-rose-600"
              >
                <Trash2 className="h-4 w-4" />
                <span>Eliminar</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
