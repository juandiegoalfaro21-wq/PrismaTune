import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, Pencil, Plus, Trash2 } from 'lucide-react';
import { CalendarEvent, EventCategory } from '../../types/prismatune';

interface CalendarModuleProps {
  liquidGlass: boolean;
  events: CalendarEvent[];
  onSaveEvents: (next: CalendarEvent[]) => void;
}

const WEEK_DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MONTH_NAMES = [
  'Enero',
  'Febrero',
  'Marzo',
  'Abril',
  'Mayo',
  'Junio',
  'Julio',
  'Agosto',
  'Septiembre',
  'Octubre',
  'Noviembre',
  'Diciembre',
];

const CATEGORY_LABELS: Record<EventCategory, { label: string; colorClass: string }> = {
  personal: { label: 'Personal', colorClass: 'text-sky-300' },
  musica: { label: 'Música', colorClass: 'text-rose-300' },
  trabajo: { label: 'Trabajo', colorClass: 'text-amber-300' },
  recordatorio: { label: 'Recordatorio', colorClass: 'text-emerald-300' },
};

function toISODate(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export const CalendarModule: React.FC<CalendarModuleProps> = ({
  liquidGlass,
  events,
  onSaveEvents,
}) => {
  const now = new Date();
  const todayStr = toISODate(now.getFullYear(), now.getMonth(), now.getDate());

  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [time, setTime] = useState('10:00');
  const [category, setCategory] = useState<EventCategory>('musica');
  const [note, setNote] = useState('');

  const surface = liquidGlass ? 'glass-surface-subtle' : 'flat-surface-subtle';

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const offset = (firstDayOfMonth + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const dayEvents = events
    .filter((e) => e.date === selectedDate)
    .sort((a, b) => a.time.localeCompare(b.time));

  const openNewForm = () => {
    setEditingId(null);
    setTitle('');
    setTime('10:00');
    setCategory('musica');
    setNote('');
    setShowForm(true);
  };

  const openEditForm = (ev: CalendarEvent) => {
    setEditingId(ev.id);
    setTitle(ev.title);
    setTime(ev.time);
    setCategory(ev.category);
    setNote(ev.note);
    setShowForm(true);
  };

  const handleSaveEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    if (editingId) {
      onSaveEvents(
        events.map((ev) =>
          ev.id === editingId
            ? { ...ev, title: title.trim(), time, category, note: note.trim() }
            : ev
        )
      );
    } else {
      const nextEvent: CalendarEvent = {
        id: `evt-${Date.now()}`,
        title: title.trim(),
        date: selectedDate,
        time,
        category,
        note: note.trim(),
      };
      onSaveEvents([...events, nextEvent]);
    }
    setEditingId(null);
    setTitle('');
    setNote('');
    setShowForm(false);
  };

  const handleDeleteEvent = (id: string) => {
    onSaveEvents(events.filter((e) => e.id !== id));
    if (editingId === id) {
      setEditingId(null);
      setShowForm(false);
    }
  };

  return (
    <div className="flex flex-1 flex-col gap-3 px-4 py-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">Calendario</h2>
          <p className="text-xs text-slate-400">
            {MONTH_NAMES[viewMonth]} {viewYear} · {events.length} eventos guardados
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setViewYear(now.getFullYear());
              setViewMonth(now.getMonth());
              setSelectedDate(todayStr);
            }}
            className={`min-h-[38px] rounded-xl px-3 text-xs font-medium text-slate-200 ${surface}`}
          >
            Hoy
          </button>
          <button
            type="button"
            onClick={() => (showForm && !editingId ? setShowForm(false) : openNewForm())}
            className="flex min-h-[38px] items-center gap-1 rounded-xl bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-500"
          >
            <Plus className="h-4 w-4" />
            <span>Evento</span>
          </button>
        </div>
      </div>

      {/* Month Grid */}
      <div className={`rounded-3xl p-3.5 ${liquidGlass ? 'glass-surface' : 'flat-surface'}`}>
        <div className="mb-2.5 flex items-center justify-between">
          <button
            type="button"
            onClick={prevMonth}
            aria-label="Mes anterior"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="font-display text-sm font-semibold text-white">
            {MONTH_NAMES[viewMonth]} {viewYear}
          </span>
          <button
            type="button"
            onClick={nextMonth}
            aria-label="Mes siguiente"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-400">
          {WEEK_DAYS.map((d) => (
            <div key={d} className="py-1">
              {d}
            </div>
          ))}
        </div>

        <div className="mt-1 grid grid-cols-7 gap-1">
          {Array.from({ length: offset }).map((_, idx) => (
            <div key={`empty-${idx}`} />
          ))}
          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const day = idx + 1;
            const iso = toISODate(viewYear, viewMonth, day);
            const hasEvents = events.some((ev) => ev.date === iso);
            const isSelected = iso === selectedDate;
            const isToday = iso === todayStr;

            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelectedDate(iso)}
                className={`relative flex min-h-[40px] flex-col items-center justify-center rounded-xl font-mono-tabular text-xs transition ${
                  isSelected
                    ? 'bg-rose-600 font-bold text-white'
                    : isToday
                    ? 'border border-rose-400/60 bg-white/10 font-semibold text-white'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <span>{day}</span>
                {hasEvents && (
                  <span
                    className={`mt-0.5 h-1 w-3 rounded-full ${
                      isSelected ? 'bg-white' : 'bg-rose-400'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Add / Edit Event Form */}
      {showForm && (
        <form
          onSubmit={handleSaveEvent}
          className={`flex flex-col gap-2.5 rounded-3xl p-4 ${surface}`}
        >
          <div className="text-xs font-semibold text-white">
            {editingId ? `Editar evento (${selectedDate})` : `Nuevo evento para ${selectedDate}`}
          </div>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Título del evento..."
            className="rounded-xl bg-black/35 px-3 py-2 text-sm text-white placeholder:text-slate-400 focus:outline-none"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="rounded-xl bg-black/35 px-3 py-2 font-mono-tabular text-xs text-white focus:outline-none"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as EventCategory)}
              className="rounded-xl bg-black/35 px-3 py-2 text-xs text-white focus:outline-none"
            >
              <option value="musica">Música</option>
              <option value="personal">Personal</option>
              <option value="trabajo">Trabajo</option>
              <option value="recordatorio">Recordatorio</option>
            </select>
          </div>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Nota opcional..."
            className="rounded-xl bg-black/35 px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="min-h-[38px] rounded-xl px-3 text-xs text-slate-300 hover:text-white"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[38px] rounded-xl bg-rose-600 px-4 text-xs font-semibold text-white hover:bg-rose-500"
            >
              {editingId ? 'Actualizar Evento' : 'Guardar Evento'}
            </button>
          </div>
        </form>
      )}

      {/* Day Agenda */}
      <div className="flex flex-col gap-2">
        <div className="text-xs font-semibold text-slate-300">
          Agenda del {selectedDate} ({dayEvents.length})
        </div>
        {dayEvents.length === 0 ? (
          <div className={`rounded-2xl p-4 text-center text-xs text-slate-400 ${surface}`}>
            No hay eventos programados para este día.
          </div>
        ) : (
          dayEvents.map((ev) => (
            <div
              key={ev.id}
              className={`flex items-start justify-between gap-2 rounded-2xl p-3.5 ${surface}`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-xs">
                  <span className="flex items-center gap-1 font-mono-tabular font-semibold text-white">
                    <Clock className="h-3.5 w-3.5 text-rose-300" />
                    {ev.time}
                  </span>
                  <span aria-hidden="true" className="text-slate-500">
                    ·
                  </span>
                  <span className={`font-medium ${CATEGORY_LABELS[ev.category].colorClass}`}>
                    {CATEGORY_LABELS[ev.category].label}
                  </span>
                </div>
                <div className="mt-1 text-sm font-semibold text-white">{ev.title}</div>
                {ev.note && <div className="mt-0.5 text-xs text-slate-400">{ev.note}</div>}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => openEditForm(ev)}
                  aria-label={`Editar evento ${ev.title}`}
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10 hover:text-white"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteEvent(ev.id)}
                  aria-label={`Eliminar evento ${ev.title}`}
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
