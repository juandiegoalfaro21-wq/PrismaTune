import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Save, Trash2, X } from 'lucide-react';
import { getResolvedTrackCover } from '../../services/colorExtractor';
import { Track } from '../../types/prismatune';

interface TagEditorModalProps {
  open: boolean;
  liquidGlass: boolean;
  track: Track | null;
  onSave: (updated: Track) => void;
  onClose: () => void;
}

async function cropImageFileToSquareDataUrl(file: File, size = 512): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas no disponible');
    const minSide = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const sx = ((img.naturalWidth || img.width) - minSide) / 2;
    const sy = ((img.naturalHeight || img.height) - minSide) / 2;
    ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
    return canvas.toDataURL('image/jpeg', 0.88);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export const TagEditorModal: React.FC<TagEditorModalProps> = ({
  open,
  liquidGlass,
  track,
  onSave,
  onClose,
}) => {
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [album, setAlbum] = useState('');
  const [genre, setGenre] = useState('');
  const [coverUrl, setCoverUrl] = useState<string | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [coverError, setCoverError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open || !track) return;
    setTitle(track.title);
    setArtist(track.artist);
    setAlbum(track.album);
    setGenre(track.genre || '');
    setCoverUrl(track.coverUrl);
    setCoverError(null);
  }, [open, track]);

  if (!open || !track) return null;

  const handlePickCover = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    setCoverError(null);
    try {
      const square = await cropImageFileToSquareDataUrl(file, 512);
      setCoverUrl(square);
    } catch {
      setCoverError('No se pudo cargar la imagen. Elige un archivo JPG, PNG o WebP válido.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const updated: Track = {
      ...track,
      title: title.trim() || track.title,
      artist: artist.trim() || 'Artista desconocido',
      album: album.trim() || 'Sin álbum',
      genre: genre.trim() || undefined,
      coverUrl,
      hasEmbeddedCover: Boolean(coverUrl),
    };
    onSave(updated);
    onClose();
  };

  return (
    <div
      className="anim-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className={`anim-sheet-enter w-full max-w-md rounded-[32px] p-5 text-white ${
          liquidGlass ? 'glass-surface' : 'flat-surface'
        }`}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-base font-bold">Editar información y carátula</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar editor"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-white/12 text-white hover:bg-white/22"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-4 flex items-center gap-4">
          <img
            src={coverUrl || getResolvedTrackCover(track)}
            alt={title}
            className="h-24 w-24 shrink-0 rounded-2xl border border-white/25 object-cover shadow-lg"
          />
          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
              className="press-spring flex items-center gap-1.5 rounded-full bg-white/16 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/26 disabled:opacity-50"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span>{busy ? 'Recortando…' : 'Cambiar carátula (1:1)'}</span>
            </button>
            {coverUrl && (
              <button
                type="button"
                onClick={() => setCoverUrl(undefined)}
                className="flex items-center gap-1.5 rounded-full bg-rose-500/20 px-3 py-1.5 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/35"
              >
                <Trash2 className="h-3 w-3" />
                <span>Quitar carátula personalizada</span>
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              onChange={handlePickCover}
              className="hidden"
            />
            {coverError && (
              <p className="text-[11px] leading-snug text-rose-300">{coverError}</p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-[11px] text-white/75">
            <span>Título</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-2xl border border-white/18 bg-black/35 px-3.5 py-2 text-xs text-white focus:border-white/40 focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] text-white/75">
            <span>Artista</span>
            <input
              type="text"
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              className="rounded-2xl border border-white/18 bg-black/35 px-3.5 py-2 text-xs text-white focus:border-white/40 focus:outline-none"
            />
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1 text-[11px] text-white/75">
              <span>Álbum</span>
              <input
                type="text"
                value={album}
                onChange={(e) => setAlbum(e.target.value)}
                className="rounded-2xl border border-white/18 bg-black/35 px-3.5 py-2 text-xs text-white focus:border-white/40 focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 text-[11px] text-white/75">
              <span>Género</span>
              <input
                type="text"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                placeholder="Ej. Pop, Rock..."
                className="rounded-2xl border border-white/18 bg-black/35 px-3.5 py-2 text-xs text-white placeholder:text-white/35 focus:border-white/40 focus:outline-none"
              />
            </label>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-white/12 px-4 py-2 text-xs font-semibold text-white hover:bg-white/22"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="press-spring flex items-center gap-1.5 rounded-full bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-600"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Guardar cambios</span>
          </button>
        </div>
      </form>
    </div>
  );
};
