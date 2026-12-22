import React, { useState } from 'react';
import { Pin, Plus, Search, StickyNote, Trash2 } from 'lucide-react';
import { storage } from '../../services/storage';
import { NoteItem } from '../../types/prismatune';

interface NotesModuleProps {
  liquidGlass: boolean;
}

const COLOR_STYLES: Record<NoteItem['color'], string> = {
  rose: 'border-rose-400/35 bg-rose-500/12',
  sky: 'border-sky-400/35 bg-sky-500/12',
  emerald: 'border-emerald-400/35 bg-emerald-500/12',
  amber: 'border-amber-400/35 bg-amber-500/12',
};

export const NotesModule: React.FC<NotesModuleProps> = ({ liquidGlass }) => {
  const [notes, setNotes] = useState<NoteItem[]>(() => storage.getNotes());
  const [query, setQuery] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [color, setColor] = useState<NoteItem['color']>('rose');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState(false);

  const surface = liquidGlass ? 'glass-surface-subtle' : 'flat-surface-subtle';

  const persist = (next: NoteItem[]) => {
    setNotes(next);
    storage.saveNotes(next);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !body.trim()) return;
    if (editingId) {
      persist(
        notes.map((n) =>
          n.id === editingId
            ? {
                ...n,
                title: title.trim() || 'Nota sin título',
                body: body.trim(),
                color,
                updatedAt: Date.now(),
              }
            : n
        )
      );
    } else {
      const next: NoteItem = {
        id: `note-${Date.now()}`,
        title: title.trim() || 'Nota rápida',
        body: body.trim(),
        pinned: false,
        color,
        updatedAt: Date.now(),
      };
      persist([next, ...notes]);
    }
    setTitle('');
    setBody('');
    setEditingId(null);
    setShowEditor(false);
  };

  const filtered = notes
    .filter(
      (n) =>
        n.title.toLowerCase().includes(query.trim().toLowerCase()) ||
        n.body.toLowerCase().includes(query.trim().toLowerCase())
    )
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt);

  return (
    <div className="flex flex-1 flex-col gap-3 px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">Notas Rápidas</h2>
          <p className="text-xs text-slate-400">
            {notes.length} notas guardadas en el dispositivo
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingId(null);
            setTitle('');
            setBody('');
            setShowEditor((v) => !v);
          }}
          className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 text-xs font-semibold text-white hover:bg-rose-500"
        >
          <Plus className="h-4 w-4" />
          <span>Nueva Nota</span>
        </button>
      </div>

      {notes.length > 0 && (
        <div className={`flex items-center gap-2 rounded-2xl px-3.5 py-2 ${surface}`}>
          <Search className="h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar notas o letras..."
            className="w-full bg-transparent text-xs text-white placeholder:text-slate-400 focus:outline-none"
          />
        </div>
      )}

      {showEditor && (
        <form onSubmit={handleSave} className={`flex flex-col gap-2.5 rounded-3xl p-4 ${surface}`}>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título de la nota..."
            className="rounded-xl bg-black/35 px-3 py-2 text-sm font-semibold text-white placeholder:text-slate-400 focus:outline-none"
          />
          <textarea
            rows={4}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Escribe ideas, letras de canciones o recordatorios..."
            className="rounded-xl bg-black/35 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(['rose', 'sky', 'emerald', 'amber'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={`Color ${c}`}
                  className={`h-6 w-6 rounded-full border-2 ${
                    c === 'rose'
                      ? 'bg-rose-500'
                      : c === 'sky'
                      ? 'bg-sky-500'
                      : c === 'emerald'
                      ? 'bg-emerald-500'
                      : 'bg-amber-500'
                  } ${color === c ? 'border-white scale-110' : 'border-transparent opacity-60'}`}
                />
              ))}
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowEditor(false)}
                className="min-h-[36px] rounded-xl px-3 text-xs text-slate-300"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="min-h-[36px] rounded-xl bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-500"
              >
                Guardar
              </button>
            </div>
          </div>
        </form>
      )}

      {filtered.length === 0 ? (
        <div className={`flex flex-1 min-h-[200px] flex-col items-center justify-center gap-2 rounded-3xl p-6 text-center ${surface}`}>
          <StickyNote className="h-9 w-9 text-rose-300" />
          <div className="text-sm font-semibold text-white">Sin notas todavía</div>
          <p className="max-w-xs text-xs text-slate-400">
            Crea notas rápidas para guardar letras, ideas musicales o apuntes diarios dentro de PrismaTune.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {filtered.map((note) => (
            <div
              key={note.id}
              className={`flex flex-col justify-between gap-2 rounded-2xl border p-3.5 ${COLOR_STYLES[note.color]}`}
            >
              <button
                type="button"
                onClick={() => {
                  setEditingId(note.id);
                  setTitle(note.title);
                  setBody(note.body);
                  setColor(note.color);
                  setShowEditor(true);
                }}
                className="text-left"
              >
                <div className="font-display text-sm font-semibold text-white">{note.title}</div>
                {note.body && (
                  <p className="mt-1 whitespace-pre-line text-xs text-slate-200/90 line-clamp-4">
                    {note.body}
                  </p>
                )}
              </button>
              <div className="flex items-center justify-between border-t border-white/10 pt-2 text-[11px] text-slate-400">
                <span>{new Date(note.updatedAt).toLocaleDateString('es-ES')}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      persist(
                        notes.map((n) => (n.id === note.id ? { ...n, pinned: !n.pinned } : n))
                      )
                    }
                    aria-label="Fijar nota"
                    className={`rounded-lg p-1.5 ${note.pinned ? 'text-amber-300' : 'text-slate-400 hover:text-white'}`}
                  >
                    <Pin className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => persist(notes.filter((n) => n.id !== note.id))}
                    aria-label="Eliminar nota"
                    className="rounded-lg p-1.5 text-slate-400 hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
