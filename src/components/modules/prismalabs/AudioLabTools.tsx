import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Download,
  FileAudio,
  Headphones,
  Loader2,
  Music,
  Play,
  RotateCcw,
  Scissors,
  Sparkles,
  Square,
  Upload,
  Wand2,
} from 'lucide-react';
import { DEFAULT_DSP_EFFECTS } from '../../../services/proAudioPresets';
import { EQConfig, ReverbRoomType } from '../../../types/prismatune';
import {
  ArrangementStyle,
  ForensicsReport,
  NoteEvent,
  RestoreSettings,
  StemMixSettings,
  analyzeAudioForensics,
  decodeAudioFile,
  encodeMidiBlob,
  encodeWavBlob,
  generateProceduralMelody,
  renderArrangementBuffer,
  renderRestoredBuffer,
  renderStemMixBuffer,
  triggerBlobDownload,
} from './labAudioUtils';

interface SharedAudioProps {
  liquidGlass: boolean;
}

function useBufferPlayer() {
  const ctxRef = useRef<AudioContext | null>(null);
  const srcRef = useRef<AudioBufferSourceNode | null>(null);
  const [playingTag, setPlayingTag] = useState<string | null>(null);

  const stop = () => {
    try {
      srcRef.current?.stop();
    } catch {
      // ignore
    }
    srcRef.current = null;
    setPlayingTag(null);
  };

  const playBuffer = (buffer: AudioBuffer, tag: string) => {
    stop();
    window.dispatchEvent(new CustomEvent('prismatune:stop-external-audio', { detail: { source: 'prismalabs' } }));
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!ctxRef.current || ctxRef.current.state === 'closed') {
      ctxRef.current = new AudioCtx();
    }
    const ctx = ctxRef.current;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.onended = () => setPlayingTag((cur) => (cur === tag ? null : cur));
    src.start(0);
    srcRef.current = src;
    setPlayingTag(tag);
  };

  useEffect(() => {
    const onStopExternal = (e: Event) => {
      const detail = (e as CustomEvent<{ source?: string }>).detail;
      if (detail?.source !== 'prismalabs') stop();
    };
    window.addEventListener('prismatune:stop-external-audio', onStopExternal);
    return () => {
      window.removeEventListener('prismatune:stop-external-audio', onStopExternal);
      stop();
      if (ctxRef.current && ctxRef.current.state !== 'closed') {
        void ctxRef.current.close().catch(() => {});
      }
    };
  }, []);

  return { playingTag, playBuffer, stop };
}

/* ==================== #1 CIRUGÍA MUSICAL CON IA (STMS DSP) ==================== */
export const StemSurgeryTool: React.FC<SharedAudioProps> = ({ liquidGlass }) => {
  const [fileName, setFileName] = useState<string | null>(null);
  const [rawBuf, setRawBuf] = useState<AudioBuffer | null>(null);
  const [processedBuf, setProcessedBuf] = useState<AudioBuffer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mix, setMix] = useState<StemMixSettings>({
    vocal: 1,
    bass: 1,
    drums: 1,
    instruments: 1,
  });
  const player = useBufferPlayer();
  const card = liquidGlass ? 'glass-surface' : 'flat-surface';

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    player.stop();
    try {
      const buf = await decodeAudioFile(file);
      setRawBuf(buf);
      setProcessedBuf(null);
      setFileName(file.name);
    } catch {
      setError('No se pudo decodificar el archivo de audio. Prueba MP3, WAV, M4A u OGG.');
    } finally {
      setBusy(false);
    }
  };

  const applyAndRender = async (nextMix = mix, autoPlay = false) => {
    if (!rawBuf) return;
    setBusy(true);
    try {
      const out = await renderStemMixBuffer(rawBuf, nextMix);
      setProcessedBuf(out);
      if (autoPlay) player.playBuffer(out, 'processed');
    } catch {
      setError('Error al procesar los componentes de audio.');
    } finally {
      setBusy(false);
    }
  };

  const stems: Array<{ key: keyof StemMixSettings; label: string; desc: string; color: string }> = [
    { key: 'vocal', label: 'Voz (Centro)', desc: 'Banda 260 Hz – 3.9 kHz (Mid)', color: 'accent-rose-400' },
    { key: 'bass', label: 'Graves / Bajo', desc: 'Subgraves < 180 Hz', color: 'accent-amber-400' },
    { key: 'drums', label: 'Batería / Ataque', desc: 'Transientes > 4.2 kHz', color: 'accent-sky-400' },
    { key: 'instruments', label: 'Instrumentos (Estéreo)', desc: 'Canal lateral (Side)', color: 'accent-emerald-400' },
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className={`rounded-3xl p-4 ${card}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Cirugía Musical por Componentes
            </h3>
            <p className="text-[11px] text-slate-300">
              Aísla o atenúa voz, graves, batería e instrumentos estéreo en tiempo real con DSP Mid/Side.
            </p>
          </div>
          <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200">
            DSP real local · IA neuronal avanzada: Requiere motor/API
          </span>
        </div>

        <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-white/25 bg-white/5 px-4 py-3 text-xs font-semibold text-white hover:bg-white/10">
          <Upload className="h-4 w-4 text-rose-300" />
          <span>{fileName ? `Cambiado: ${fileName}` : 'Seleccionar canción o grabación local'}</span>
          <input type="file" accept="audio/*" className="hidden" onChange={handleFile} />
        </label>
        {error && <p className="mt-2 text-xs text-rose-300">{error}</p>}
      </div>

      <div className={`flex flex-col gap-3 rounded-3xl p-4 ${card}`}>
        <div className="flex flex-wrap gap-1.5">
          {[
            { label: 'Solo Voz', m: { vocal: 1.4, bass: 0, drums: 0, instruments: 0 } },
            { label: 'Karaoke (Sin Voz)', m: { vocal: 0, bass: 1.15, drums: 1.1, instruments: 1.25 } },
            { label: 'Solo Graves', m: { vocal: 0, bass: 1.45, drums: 0.2, instruments: 0 } },
            { label: 'Solo Instrumental', m: { vocal: 0.1, bass: 1.1, drums: 1, instruments: 1.3 } },
            { label: 'Normal', m: { vocal: 1, bass: 1, drums: 1, instruments: 1 } },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setMix(preset.m);
                if (rawBuf) void applyAndRender(preset.m, true);
              }}
              className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-slate-100 hover:bg-white/20"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {stems.map((s) => (
            <div key={s.key} className="rounded-2xl border border-white/10 bg-black/25 p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">{s.label}</span>
                <span className="font-mono-tabular text-slate-200">{Math.round(mix[s.key] * 100)}%</span>
              </div>
              <p className="text-[10px] text-slate-400">{s.desc}</p>
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.05}
                value={mix[s.key]}
                onChange={(e) => setMix((prev) => ({ ...prev, [s.key]: Number(e.target.value) }))}
                className={`mt-2 w-full ${s.color}`}
              />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!rawBuf || busy}
            onClick={() => applyAndRender(mix, true)}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-fuchsia-600 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-45"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Scissors className="h-4 w-4" />}
            <span>Procesar y escuchar</span>
          </button>
          <button
            type="button"
            disabled={!rawBuf}
            onClick={() =>
              player.playingTag === 'raw' ? player.stop() : rawBuf && player.playBuffer(rawBuf, 'raw')
            }
            className="rounded-2xl bg-white/12 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-40"
          >
            {player.playingTag === 'raw' ? 'Detener original' : 'Escuchar original'}
          </button>
          {processedBuf && (
            <button
              type="button"
              onClick={() =>
                triggerBlobDownload(encodeWavBlob(processedBuf), `PrismaLabs-Stems-${fileName || 'audio'}.wav`)
              }
              className="flex items-center gap-1.5 rounded-2xl bg-emerald-500/25 px-4 py-2.5 text-xs font-semibold text-emerald-100"
            >
              <Download className="h-4 w-4" />
              <span>WAV</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* ==================== #3 COMPOSITOR INTELIGENTE ==================== */
export const SmartComposerTool: React.FC<SharedAudioProps> = ({ liquidGlass }) => {
  const [desc, setDesc] = useState('Melodía cinematográfica luminosa con piano y cuerdas');
  const [genre, setGenre] = useState('Pop / Cinemática');
  const [mood, setMood] = useState('alegre');
  const [bpm, setBpm] = useState(116);
  const [keyName, setKeyName] = useState('C');
  const [bars, setBars] = useState(4);
  const [style, setStyle] = useState<ArrangementStyle>('piano');
  const [notes, setNotes] = useState<NoteEvent[]>(() => generateProceduralMelody('C', 'alegre', 4, 1));
  const [rendered, setRendered] = useState<AudioBuffer | null>(null);
  const [seed, setSeed] = useState(1);
  const [busy, setBusy] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const player = useBufferPlayer();
  const card = liquidGlass ? 'glass-surface' : 'flat-surface';

  const handleCompose = async (useAi: boolean) => {
    setBusy(true);
    setAiNote(null);
    player.stop();
    const nextSeed = seed + 1;
    setSeed(nextSeed);
    const nextNotes = generateProceduralMelody(keyName, mood, bars, nextSeed);
    setNotes(nextNotes);
    try {
      const buf = await renderArrangementBuffer(nextNotes, bpm, style);
      setRendered(buf);
      player.playBuffer(buf, 'comp');

      if (useAi) {
        const res = await fetch('/api/ai/music-assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'analyze',
            prompt: `${desc}. Género: ${genre}, ánimo: ${mood}, ${bpm} BPM, tonalidad: ${keyName}`,
          }),
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.summary) {
          setAiNote(`${data.summary}${data.chords?.length ? ` · Acordes sugeridos: ${data.chords.join(' - ')}` : ''}`);
        } else {
          setAiNote(data?.error || 'Sugerencia IA no disponible (requiere motor/API). Composición generada localmente.');
        }
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className={`flex flex-col gap-3 rounded-3xl p-4 ${card}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-semibold text-white">Compositor Inteligente</h3>
            <p className="text-[11px] text-slate-300">
              Genera melodías originales reales y expórtalas en <b>WAV</b> o <b>MIDI (.mid)</b>.
            </p>
          </div>
          <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200">
            Síntesis real + IA opcional
          </span>
        </div>

        <input
          type="text"
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          placeholder="Describe la música que imaginas..."
          className="rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:border-fuchsia-400/50 focus:outline-none"
        />

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-xs">
          <label className="flex flex-col gap-1 text-slate-300">
            <span>Género</span>
            <select value={genre} onChange={(e) => setGenre(e.target.value)} className="rounded-xl bg-slate-900/90 px-2.5 py-1.5 text-white">
              <option>Pop / Cinemática</option>
              <option>Electrónica</option>
              <option>Lo-Fi</option>
              <option>Jazz</option>
              <option>Latina</option>
              <option>Rock</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-slate-300">
            <span>Ánimo</span>
            <select value={mood} onChange={(e) => setMood(e.target.value)} className="rounded-xl bg-slate-900/90 px-2.5 py-1.5 text-white">
              <option value="alegre">Alegre</option>
              <option value="energia">Energía</option>
              <option value="fiesta">Fiesta</option>
              <option value="triste">Melancólico</option>
              <option value="nostalgico">Nostálgico</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 text-slate-300">
            <span>Tonalidad</span>
            <select value={keyName} onChange={(e) => setKeyName(e.target.value)} className="rounded-xl bg-slate-900/90 px-2.5 py-1.5 text-white">
              {['C', 'Am', 'G', 'Em', 'F', 'Dm', 'D'].map((k) => (
                <option key={k} value={k}>{k}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-slate-300">
            <span>Instrumento</span>
            <select value={style} onChange={(e) => setStyle(e.target.value as ArrangementStyle)} className="rounded-xl bg-slate-900/90 px-2.5 py-1.5 text-white">
              <option value="piano">Piano</option>
              <option value="orquesta">Orquesta</option>
              <option value="guitarra">Guitarra</option>
              <option value="synth">Sintetizador</option>
              <option value="cuarteto">Cuerdas</option>
              <option value="rock">Rock</option>
              <option value="acustica">Acústica</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs text-slate-300">
          <label className="flex flex-col gap-1">
            <span>BPM: <b className="text-white">{bpm}</b></span>
            <input type="range" min={65} max={170} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} className="accent-fuchsia-400" />
          </label>
          <label className="flex flex-col gap-1">
            <span>Compases: <b className="text-white">{bars}</b></span>
            <input type="range" min={2} max={8} value={bars} onChange={(e) => setBars(Number(e.target.value))} className="accent-sky-400" />
          </label>
        </div>

        {/* Visual Piano Roll Preview */}
        <div className="relative h-24 overflow-hidden rounded-2xl border border-white/10 bg-black/35">
          {notes.slice(0, 48).map((n, i) => {
            const left = `${(n.startBeat / (bars * 4)) * 100}%`;
            const width = `${Math.max(2, (n.durationBeats / (bars * 4)) * 100)}%`;
            const top = `${Math.max(4, Math.min(86, 100 - ((n.midi - 44) / 40) * 100))}%`;
            return (
              <div
                key={i}
                style={{ left, width, top }}
                className="absolute h-2 rounded-full bg-gradient-to-r from-fuchsia-400 to-sky-400 opacity-85"
              />
            );
          })}
        </div>

        {aiNote && (
          <div className="rounded-xl border border-amber-400/25 bg-amber-500/12 px-3 py-2 text-[11px] text-amber-100">
            {aiNote}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => handleCompose(false)}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-fuchsia-500 to-indigo-600 px-4 py-2.5 text-xs font-semibold text-white"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Music className="h-4 w-4" />}
            <span>Componer y reproducir</span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleCompose(true)}
            className="flex items-center gap-1.5 rounded-2xl bg-amber-500/25 px-3.5 py-2.5 text-xs font-semibold text-amber-100"
          >
            <Sparkles className="h-4 w-4" />
            <span>Con guía IA</span>
          </button>
          {player.playingTag && (
            <button type="button" onClick={player.stop} className="rounded-2xl bg-white/15 px-3.5 py-2.5 text-xs font-semibold text-white">
              <Square className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => triggerBlobDownload(encodeMidiBlob(notes, bpm), `PrismaLabs-${keyName}-${bpm}bpm.mid`)}
            className="flex items-center gap-1.5 rounded-2xl bg-sky-500/25 px-3.5 py-2.5 text-xs font-semibold text-sky-100"
          >
            <Download className="h-4 w-4" />
            <span>MIDI</span>
          </button>
          {rendered && (
            <button
              type="button"
              onClick={() => triggerBlobDownload(encodeWavBlob(rendered), `PrismaLabs-${style}-${bpm}bpm.wav`)}
              className="flex items-center gap-1.5 rounded-2xl bg-emerald-500/25 px-3.5 py-2.5 text-xs font-semibold text-emerald-100"
            >
              <Download className="h-4 w-4" />
              <span>WAV</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* ==================== #4 ANÁLISIS FORENSE DE AUDIO ==================== */
export const ForensicsLabTool: React.FC<SharedAudioProps> = ({ liquidGlass }) => {
  const [report, setReport] = useState<ForensicsReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const wfCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const specCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const card = liquidGlass ? 'glass-surface' : 'flat-surface';

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const r = await analyzeAudioForensics(file);
      setReport(r);
    } catch {
      setError('No se pudo analizar el archivo. Usa un formato soportado (MP3, WAV, M4A, OGG, FLAC).');
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!report) return;
    const wf = wfCanvasRef.current;
    if (wf) {
      const ctx = wf.getContext('2d');
      if (ctx) {
        const w = wf.width;
        const h = wf.height;
        ctx.clearRect(0, 0, w, h);
        const bw = w / report.waveform.length;
        report.waveform.forEach((v, i) => {
          const barH = Math.max(2, v * h * 0.9);
          ctx.fillStyle = v > 0.96 ? '#fb7185' : '#38bdf8';
          ctx.fillRect(i * bw, (h - barH) / 2, Math.max(1.5, bw - 0.8), barH);
        });
      }
    }
    const sp = specCanvasRef.current;
    if (sp) {
      const ctx = sp.getContext('2d');
      if (ctx) {
        const w = sp.width;
        const h = sp.height;
        ctx.clearRect(0, 0, w, h);
        const cols = report.spectrogram.length;
        const rows = report.spectrogram[0]?.length || 1;
        const cw = w / cols;
        const ch = h / rows;
        for (let x = 0; x < cols; x++) {
          for (let y = 0; y < rows; y++) {
            const val = report.spectrogram[x][y];
            const hue = 240 - val * 220;
            const light = 10 + val * 62;
            ctx.fillStyle = `hsl(${hue}, 90%, ${light}%)`;
            ctx.fillRect(x * cw, h - (y + 1) * ch, cw + 0.6, ch + 0.6);
          }
        }
      }
    }
  }, [report]);

  return (
    <div className="flex flex-col gap-3">
      <div className={`rounded-3xl p-4 ${card}`}>
        <h3 className="font-display text-base font-semibold text-white">Análisis Forense de Audio</h3>
        <p className="text-[11px] text-slate-300">
          Inspecciona forma de onda, espectrograma real, picos, clipping, silencios y posibles cortes o alteraciones.
        </p>
        <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-sky-400/35 bg-sky-500/10 px-4 py-3 text-xs font-semibold text-sky-100 hover:bg-sky-500/20">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileAudio className="h-4 w-4" />}
          <span>{busy ? 'Analizando muestras PCM...' : 'Cargar archivo de audio para inspección'}</span>
          <input type="file" accept="audio/*" className="hidden" onChange={handleFile} />
        </label>
        {error && <p className="mt-2 text-xs text-rose-300">{error}</p>}
      </div>

      {report && (
        <div className={`flex flex-col gap-3 rounded-3xl p-4 ${card}`}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-center text-xs">
            <div className="rounded-xl bg-black/30 p-2">
              <div className="font-mono-tabular font-bold text-white">{report.sampleRate} Hz</div>
              <div className="text-[10px] text-slate-400">Frec. muestreo</div>
            </div>
            <div className="rounded-xl bg-black/30 p-2">
              <div className="font-mono-tabular font-bold text-white">~{report.estimatedBitrateKbps} kbps</div>
              <div className="text-[10px] text-slate-400">Bitrate est.</div>
            </div>
            <div className="rounded-xl bg-black/30 p-2">
              <div className="font-mono-tabular font-bold text-white">{report.channels} ch · {report.fileSizeMb} MB</div>
              <div className="text-[10px] text-slate-400">Canales / tamaño</div>
            </div>
            <div className="rounded-xl bg-black/30 p-2">
              <div className={`font-mono-tabular font-bold ${report.clippingSamples > 20 ? 'text-rose-300' : 'text-emerald-300'}`}>
                {report.peakDb} dB / {report.clippingSamples}
              </div>
              <div className="text-[10px] text-slate-400">Pico / clips</div>
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-sky-200">
              <Activity className="h-3.5 w-3.5" /> Forma de onda (rojo = saturación &gt; 0.96)
            </div>
            <canvas ref={wfCanvasRef} width={640} height={110} className="h-24 w-full rounded-xl bg-black/45" />
          </div>

          <div>
            <div className="mb-1 text-[11px] font-semibold text-fuchsia-200">Espectrograma FFT (tiempo × frecuencia)</div>
            <canvas ref={specCanvasRef} width={640} height={140} className="h-28 w-full rounded-xl bg-black/50" />
          </div>

          <div className="grid grid-cols-1 gap-2 text-[11px] sm:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-black/25 p-2.5 text-slate-200">
              <b>RMS:</b> {report.rmsDb} dB · <b>Rango dinámico:</b> {report.dynamicRangeDb} dB · <b>Duración:</b> {report.durationSec.toFixed(1)}s
            </div>
            <div className="rounded-xl border border-white/10 bg-black/25 p-2.5 text-slate-200">
              <b>Silencios (&gt;0.45s):</b> {report.silenceRegions.length} · <b>Cortes bruscos detectados:</b> {report.cutSuspects.length}
              {report.cutSuspects.length > 0 && ` (${report.cutSuspects.slice(0, 4).map((s) => `${s}s`).join(', ')})`}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ==================== #8 SIMULADOR ACÚSTICO ==================== */
interface AcousticProps extends SharedAudioProps {
  eq: EQConfig;
  onChangeEq: (eq: EQConfig) => void;
}

const SPACES: Array<{
  id: string;
  label: string;
  desc: string;
  room: ReverbRoomType;
  mix: number;
  bassBoostDb: number;
  bands: [number, number, number, number, number];
}> = [
  { id: 'studio', label: 'Estudio', desc: 'Respuesta plana, reverberación seca y precisa.', room: 'studio', mix: 0.08, bassBoostDb: 0, bands: [0, 0, 0, 0, 0] },
  { id: 'sala', label: 'Sala', desc: 'Acústica cálida de habitación residencial.', room: 'studio', mix: 0.24, bassBoostDb: 1.5, bands: [1, 1, 0, 0, -0.5] },
  { id: 'concierto', label: 'Concierto', desc: 'Amplitud de auditorio con brillo en agudos.', room: 'hall', mix: 0.48, bassBoostDb: 2.5, bands: [2, 1, -0.5, 1.5, 2] },
  { id: 'estadio', label: 'Estadio', desc: 'Reverberación extensa y gran pegada de graves.', room: 'arena', mix: 0.65, bassBoostDb: 4, bands: [4, 2, -1, 1, 2.5] },
  { id: 'catedral', label: 'Catedral', desc: 'Cola larga y etérea estilo nave gótica.', room: 'cathedral', mix: 0.78, bassBoostDb: 1, bands: [1, 0, 1, 2, 3] },
  { id: 'club', label: 'Club', desc: 'Subgraves intensos y reflexión compacta.', room: 'club', mix: 0.35, bassBoostDb: 5.5, bands: [5, 3, -1, 1.5, 2] },
  { id: 'auto', label: 'Auto', desc: 'Cabina cercana con realce de graves y claridad.', room: 'studio', mix: 0.14, bassBoostDb: 3.5, bands: [3.5, 1.5, -0.5, 2, 1.5] },
];

export const AcousticSimulatorTool: React.FC<AcousticProps> = ({ liquidGlass, eq, onChangeEq }) => {
  const [selected, setSelected] = useState<string>('studio');
  const card = liquidGlass ? 'glass-surface' : 'flat-surface';

  const applySpace = (sp: (typeof SPACES)[number]) => {
    setSelected(sp.id);
    onChangeEq({
      ...eq,
      preset: 'custom',
      bands: sp.bands,
      bassBoostDb: sp.bassBoostDb,
      reverbMix: sp.mix,
      spatial3D: sp.id === 'estadio' || sp.id === 'concierto' || sp.id === 'catedral',
      spatialDepth: sp.mix,
      dsp: {
        ...DEFAULT_DSP_EFFECTS,
        ...(eq.dsp || {}),
        reverbRoom: sp.room,
      },
    });
  };

  return (
    <div className={`flex flex-col gap-3 rounded-3xl p-4 ${card}`}>
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-semibold text-white">Simulador Acústico en Vivo</h3>
          <p className="text-[11px] text-slate-300">
            Cambia la acústica real de la canción que está sonando usando convolver de reverberación y EQ.
          </p>
        </div>
        <button
          type="button"
          onClick={() => applySpace(SPACES[0])}
          className="flex items-center gap-1 rounded-full bg-white/12 px-3 py-1 text-[11px] font-semibold text-white hover:bg-white/20"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reset
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {SPACES.map((sp) => (
          <button
            key={sp.id}
            type="button"
            onClick={() => applySpace(sp)}
            className={`flex flex-col items-start gap-1 rounded-2xl border p-3 text-left transition ${
              selected === sp.id
                ? 'border-sky-400/70 bg-sky-500/22 shadow-[0_0_24px_-6px_rgba(56,189,248,0.6)]'
                : 'border-white/12 bg-black/25 hover:bg-white/8'
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <Headphones className="h-4 w-4 text-sky-300" />
              <span className="font-mono-tabular text-[10px] text-slate-300">{Math.round(sp.mix * 100)}%</span>
            </div>
            <div className="text-sm font-semibold text-white">{sp.label}</div>
            <div className="text-[10.5px] leading-snug text-slate-400">{sp.desc}</div>
          </button>
        ))}
      </div>
    </div>
  );
};

/* ==================== #12 RESTAURACIÓN DE GRABACIONES ANTIGUAS ==================== */
export const AudioRestorationTool: React.FC<SharedAudioProps> = ({ liquidGlass }) => {
  const [fileName, setFileName] = useState<string | null>(null);
  const [rawBuf, setRawBuf] = useState<AudioBuffer | null>(null);
  const [restored, setRestored] = useState<AudioBuffer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<RestoreSettings>({
    noiseReduction: 0.45,
    deClick: 0.4,
    clarity: 0.5,
    compression: 0.35,
    normalize: true,
  });
  const player = useBufferPlayer();
  const card = liquidGlass ? 'glass-surface' : 'flat-surface';

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    player.stop();
    try {
      setRawBuf(await decodeAudioFile(file));
      setRestored(null);
      setFileName(file.name);
    } catch {
      setError('No se pudo decodificar el archivo de audio. Prueba MP3, WAV, M4A u OGG.');
    } finally {
      setBusy(false);
    }
  };

  const runRestore = async () => {
    if (!rawBuf) return;
    setBusy(true);
    setError(null);
    try {
      const out = await renderRestoredBuffer(rawBuf, settings);
      setRestored(out);
      player.playBuffer(out, 'restored');
    } catch {
      setError('No se pudo restaurar el audio seleccionado.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`flex flex-col gap-3 rounded-3xl p-4 ${card}`}>
      <div>
        <h3 className="font-display text-base font-semibold text-white">Restauración de Grabaciones Antiguas</h3>
        <p className="text-[11px] text-slate-300">
          Reduce ruido y siseo, limpia clics, mejora claridad vocal, aplica compresión inteligente y normaliza.
        </p>
      </div>
      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-emerald-400/35 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-100">
        <Upload className="h-4 w-4" />
        <span>{fileName || 'Cargar audio antiguo o con ruido'}</span>
        <input type="file" accept="audio/*" className="hidden" onChange={handleFile} />
      </label>
      {error && <p className="text-xs text-rose-300">{error}</p>}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs text-slate-300">
        {([
          ['noiseReduction', 'Reducción de ruido / siseo'],
          ['deClick', 'Limpieza de clics / pops'],
          ['clarity', 'Claridad vocal (3.2 kHz)'],
          ['compression', 'Compresión inteligente'],
        ] as Array<[keyof RestoreSettings, string]>).map(([k, label]) => (
          <label key={k} className="rounded-xl bg-black/25 p-2.5">
            <div className="flex justify-between">
              <span>{label}</span>
              <span className="font-mono-tabular text-white">{Math.round((settings[k] as number) * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings[k] as number}
              onChange={(e) => setSettings((s) => ({ ...s, [k]: Number(e.target.value) }))}
              className="mt-1.5 w-full accent-emerald-400"
            />
          </label>
        ))}
      </div>

      <label className="flex items-center gap-2 text-xs text-slate-200">
        <input
          type="checkbox"
          checked={settings.normalize}
          onChange={(e) => setSettings((s) => ({ ...s, normalize: e.target.checked }))}
          className="accent-emerald-400"
        />
        Normalizar nivel final (-0.7 dB pico seguro)
      </label>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!rawBuf || busy}
          onClick={runRestore}
          className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-45"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
          <span>Restaurar y escuchar (B)</span>
        </button>
        <button
          type="button"
          disabled={!rawBuf}
          onClick={() => (player.playingTag === 'orig' ? player.stop() : rawBuf && player.playBuffer(rawBuf, 'orig'))}
          className="rounded-2xl bg-white/12 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-40"
        >
          {player.playingTag === 'orig' ? 'Detener (A)' : 'Original (A)'}
        </button>
        {restored && (
          <button
            type="button"
            onClick={() => triggerBlobDownload(encodeWavBlob(restored), `Restaurado-${fileName || 'audio'}.wav`)}
            className="flex items-center gap-1.5 rounded-2xl bg-sky-500/25 px-4 py-2.5 text-xs font-semibold text-sky-100"
          >
            <Download className="h-4 w-4" /> WAV
          </button>
        )}
      </div>
    </div>
  );
};

/* ==================== #14 TRANSFORMADOR DE ARREGLOS ==================== */
const ARRANGEMENTS: Array<{ id: ArrangementStyle; label: string; desc: string; gm: number }> = [
  { id: 'orquesta', label: 'Orquesta', desc: 'Capas sinfónicas con octavas amplias.', gm: 48 },
  { id: 'piano', label: 'Piano solo', desc: 'Ataque expresivo y timbre cálido.', gm: 0 },
  { id: 'guitarra', label: 'Guitarra acústica', desc: 'Pulsación íntima y media.', gm: 24 },
  { id: 'rock', label: 'Banda de rock', desc: 'Armónicos saturados y cuerpo grave.', gm: 29 },
  { id: 'synth', label: 'Sintetizador', desc: 'Ondas cuadradas brillantes estilo retro.', gm: 81 },
  { id: 'cuarteto', label: 'Cuarteto de cuerdas', desc: 'Arco suave de cámara.', gm: 40 },
  { id: 'acustica', label: 'Versión acústica', desc: 'Minimalista, pura y serena.', gm: 46 },
];

export const ArrangementTransformerTool: React.FC<SharedAudioProps> = ({ liquidGlass }) => {
  const [bpm, setBpm] = useState(110);
  const [keyName, setKeyName] = useState('Am');
  const notes = useMemo<NoteEvent[]>(
    () => generateProceduralMelody(keyName, 'nostalgico', 4, 7),
    [keyName]
  );
  const [activeStyle, setActiveStyle] = useState<ArrangementStyle>('orquesta');
  const [buffer, setBuffer] = useState<AudioBuffer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const player = useBufferPlayer();
  const card = liquidGlass ? 'glass-surface' : 'flat-surface';

  const previewStyle = async (st: ArrangementStyle) => {
    setActiveStyle(st);
    setBusy(true);
    setError(null);
    try {
      const buf = await renderArrangementBuffer(notes, bpm, st);
      setBuffer(buf);
      player.playBuffer(buf, st);
    } catch {
      setError('No se pudo renderizar el arreglo musical.');
    } finally {
      setBusy(false);
    }
  };

  const activeMeta = ARRANGEMENTS.find((a) => a.id === activeStyle)!;

  return (
    <div className={`flex flex-col gap-3 rounded-3xl p-4 ${card}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-base font-semibold text-white">Transformador de Arreglos</h3>
          <p className="text-[11px] text-slate-300">
            Convierte una misma melodía al instante en 7 conjuntos distintos con reproducción real.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-300">
          <select value={keyName} onChange={(e) => setKeyName(e.target.value)} className="rounded-lg bg-slate-900/90 px-2 py-1 text-white">
            {['Am', 'C', 'G', 'Dm', 'F'].map((k) => <option key={k}>{k}</option>)}
          </select>
          <span className="font-mono-tabular text-white">{bpm} BPM</span>
        </div>
      </div>

      <input type="range" min={70} max={155} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} className="w-full accent-indigo-400" />
      {error && <p className="text-xs text-rose-300">{error}</p>}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {ARRANGEMENTS.map((a) => (
          <button
            key={a.id}
            type="button"
            disabled={busy}
            onClick={() => previewStyle(a.id)}
            className={`flex flex-col items-start gap-1 rounded-2xl border p-3 text-left transition ${
              activeStyle === a.id
                ? 'border-fuchsia-400/70 bg-fuchsia-500/20'
                : 'border-white/10 bg-black/25 hover:bg-white/10'
            }`}
          >
            <div className="flex w-full items-center justify-between">
              <span className="text-sm font-semibold text-white">{a.label}</span>
              <Play className="h-3.5 w-3.5 text-fuchsia-300" />
            </div>
            <span className="text-[10.5px] text-slate-400">{a.desc}</span>
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        {player.playingTag && (
          <button type="button" onClick={player.stop} className="rounded-2xl bg-white/15 px-4 py-2 text-xs font-semibold text-white">
            Detener
          </button>
        )}
        <button
          type="button"
          onClick={() => triggerBlobDownload(encodeMidiBlob(notes, bpm, activeMeta.gm), `Arreglo-${activeMeta.id}.mid`)}
          className="flex items-center gap-1.5 rounded-2xl bg-sky-500/25 px-4 py-2 text-xs font-semibold text-sky-100"
        >
          <Download className="h-4 w-4" /> Exportar MIDI ({activeMeta.label})
        </button>
        {buffer && (
          <button
            type="button"
            onClick={() => triggerBlobDownload(encodeWavBlob(buffer), `Arreglo-${activeMeta.id}.wav`)}
            className="flex items-center gap-1.5 rounded-2xl bg-emerald-500/25 px-4 py-2 text-xs font-semibold text-emerald-100"
          >
            <Download className="h-4 w-4" /> Exportar WAV
          </button>
        )}
      </div>
    </div>
  );
};
