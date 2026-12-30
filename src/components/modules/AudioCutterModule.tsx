import React, { useEffect, useRef, useState } from 'react';
import { Download, FileAudio, Pause, Play, Scissors } from 'lucide-react';
import { audioCache } from '../../services/audioCache';
import {
  buildWaveformPeaks,
  decodeAudioBlob,
  encodeTrimmedWav,
  sanitizeDownloadFilename,
  WaveformData,
} from '../../services/audioCutter';
import { mediaDB } from '../../services/storage';
import { Track } from '../../types/prismatune';

interface AudioCutterModuleProps {
  liquidGlass: boolean;
  tracks: Track[];
  activeTrack: Track | null;
}

function fmt(sec: number): string {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toFixed(1).padStart(4, '0')}`;
}

export const AudioCutterModule: React.FC<AudioCutterModuleProps> = ({
  liquidGlass,
  tracks,
  activeTrack,
}) => {
  const [selectedName, setSelectedName] = useState('');
  const [waveform, setWaveform] = useState<WaveformData | null>(null);
  const [startSec, setStartSec] = useState(0);
  const [endSec, setEndSec] = useState(30);
  const [fadeEdges, setFadeEdges] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onStopExternal = (ev: Event) => {
      const detail = (ev as CustomEvent<{ source?: string }>).detail;
      if (detail?.source === 'cutter') return;
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current = null;
      }
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
      setIsPreviewing(false);
    };
    window.addEventListener('prismatune:stop-external-audio', onStopExternal);
    return () => {
      window.removeEventListener('prismatune:stop-external-audio', onStopExternal);
      previewAudioRef.current?.pause();
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  const loadBlob = async (blob: Blob, label: string) => {
    setLoading(true);
    setError(null);
    setStatusMsg(null);
    stopPreview();
    try {
      const decoded = await decodeAudioBlob(blob);
      audioBufferRef.current = decoded;
      const wf = buildWaveformPeaks(decoded, 90);
      setWaveform(wf);
      setSelectedName(label);
      setStartSec(0);
      setEndSec(Math.min(30, Math.max(1, Number(wf.durationSec.toFixed(1)))));
    } catch {
      setError('No se pudo decodificar este archivo para recorte. Prueba con MP3, WAV, M4A u OGG.');
      setWaveform(null);
      audioBufferRef.current = null;
    } finally {
      setLoading(false);
    }
  };

  const handleLoadTrack = async (track: Track) => {
    let blob = audioCache.getBlob(track.id);
    if (!blob) {
      blob = await mediaDB.getAudioBlob(track.id).catch(() => null);
    }
    if (!blob) {
      setError(`No se encontró el audio real de "${track.title}".`);
      return;
    }
    await loadBlob(blob, track.title);
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await loadBlob(file, file.name.replace(/\.[^.]+$/, ''));
  };

  const stopPreview = () => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current = null;
    }
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setIsPreviewing(false);
  };

  const togglePreview = () => {
    if (isPreviewing) {
      stopPreview();
      return;
    }
    const buf = audioBufferRef.current;
    if (!buf) return;
    window.dispatchEvent(
      new CustomEvent('prismatune:stop-external-audio', { detail: { source: 'cutter' } })
    );
    window.dispatchEvent(new Event('prismatune:stop-radio'));
    const wavBlob = encodeTrimmedWav(buf, startSec, endSec, fadeEdges);
    const url = URL.createObjectURL(wavBlob);
    previewUrlRef.current = url;
    const el = new Audio(url);
    previewAudioRef.current = el;
    el.onended = () => stopPreview();
    setIsPreviewing(true);
    void el.play().catch(() => stopPreview());
  };

  const handleExport = () => {
    const buf = audioBufferRef.current;
    if (!buf) return;
    const wavBlob = encodeTrimmedWav(buf, startSec, endSec, fadeEdges);
    const url = URL.createObjectURL(wavBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = sanitizeDownloadFilename(`${selectedName}_tono`, 'wav');
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusMsg(
      `Tono exportado (${(endSec - startSec).toFixed(1)} s · ${(wavBlob.size / 1024).toFixed(0)} KB WAV).`
    );
  };

  const surface = liquidGlass ? 'glass-surface-subtle' : 'flat-surface-subtle';

  return (
    <div className="flex flex-col gap-3 text-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-pink-500/25 text-pink-200">
            <Scissors className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-bold">Cortador de Tonos (WAV Real)</h2>
            <p className="text-[11px] text-white/65">
              Recorta cualquier canción local y exporta tu tono o clip sin internet
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="press-spring flex items-center gap-1.5 rounded-full bg-pink-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-pink-600"
        >
          <FileAudio className="h-3.5 w-3.5" />
          <span>Elegir archivo</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          onChange={handleFilePick}
          className="hidden"
        />
      </div>

      {/* Quick Load from Library */}
      {tracks.length > 0 && (
        <div className={`flex flex-wrap items-center gap-1.5 rounded-2xl p-3 ${surface}`}>
          <span className="mr-1 text-[11px] text-white/60">O carga de tu biblioteca:</span>
          {activeTrack && (
            <button
              type="button"
              onClick={() => void handleLoadTrack(activeTrack)}
              className="rounded-full bg-rose-500/30 px-3 py-1 text-[11px] font-semibold text-rose-100 hover:bg-rose-500/45"
            >
              Pista actual: {activeTrack.title}
            </button>
          )}
          <select
            value=""
            onChange={(e) => {
              const t = tracks.find((x) => x.id === e.target.value);
              if (t) void handleLoadTrack(t);
            }}
            className="max-w-xs rounded-full border border-white/18 bg-black/40 px-3 py-1 text-[11px] text-white focus:outline-none"
          >
            <option value="" disabled>
              Seleccionar canción…
            </option>
            {tracks.map((t) => (
              <option key={t.id} value={t.id} className="bg-slate-900 text-white">
                {t.title} — {t.artist}
              </option>
            ))}
          </select>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-rose-400/35 bg-rose-500/15 px-3.5 py-2 text-xs text-rose-200">
          {error}
        </div>
      )}

      {statusMsg && (
        <div className="rounded-2xl border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-2 text-xs text-emerald-200">
          {statusMsg}
        </div>
      )}

      <div className={`rounded-3xl p-4 ${surface}`}>
        {loading ? (
          <div className="py-12 text-center text-xs text-white/70">Analizando forma de onda real…</div>
        ) : waveform ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between text-xs">
              <span className="truncate font-semibold">{selectedName}</span>
              <span className="font-mono-tabular text-white/70">
                Selección: {(endSec - startSec).toFixed(1)} s
              </span>
            </div>

            {/* Waveform Visualization */}
            <div className="flex h-28 items-center gap-[2px] overflow-hidden rounded-2xl border border-white/12 bg-black/35 px-2 py-3">
              {waveform.peaks.map((p, i) => {
                const posSec = (i / waveform.peaks.length) * waveform.durationSec;
                const inside = posSec >= startSec && posSec <= endSec;
                return (
                  <div
                    key={i}
                    style={{ height: `${Math.round(p * 100)}%` }}
                    className={`flex-1 rounded-full transition-colors ${
                      inside ? 'bg-pink-400' : 'bg-white/18'
                    }`}
                  />
                );
              })}
            </div>

            {/* Range Controls */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1 text-[11px] text-white/80">
                <span className="flex justify-between">
                  <span>Inicio</span>
                  <span className="font-mono-tabular font-semibold">{fmt(startSec)}</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0.5, waveform.durationSec - 0.5)}
                  step={0.1}
                  value={startSec}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setStartSec(Math.min(v, endSec - 0.5));
                  }}
                  className="w-full accent-pink-400"
                />
              </label>

              <label className="flex flex-col gap-1 text-[11px] text-white/80">
                <span className="flex justify-between">
                  <span>Final</span>
                  <span className="font-mono-tabular font-semibold">{fmt(endSec)}</span>
                </span>
                <input
                  type="range"
                  min={0.5}
                  max={waveform.durationSec}
                  step={0.1}
                  value={endSec}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setEndSec(Math.max(v, startSec + 0.5));
                  }}
                  className="w-full accent-pink-400"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs text-white/80">
                <input
                  type="checkbox"
                  checked={fadeEdges}
                  onChange={(e) => setFadeEdges(e.target.checked)}
                  className="accent-pink-500"
                />
                <span>Fade-in / fade-out suave en bordes</span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={togglePreview}
                  className="press-spring flex items-center gap-1.5 rounded-full bg-white/16 px-4 py-2 text-xs font-semibold text-white hover:bg-white/25"
                >
                  {isPreviewing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{isPreviewing ? 'Detener' : 'Escuchar recorte'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExport}
                  className="press-spring flex items-center gap-1.5 rounded-full bg-pink-500 px-4 py-2 text-xs font-semibold text-white hover:bg-pink-600"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Descargar .WAV</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="py-10 text-center text-xs text-white/60">
            Elige una canción de tu biblioteca o un archivo de audio para empezar a recortar.
          </div>
        )}
      </div>
    </div>
  );
};
