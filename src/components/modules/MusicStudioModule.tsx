import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Drum,
  Mic,
  Music,
  Pause,
  Play,
  Scissors,
  Timer,
  Volume2,
} from 'lucide-react';
import { AppModuleId } from '../../types/prismatune';

interface MusicStudioModuleProps {
  liquidGlass: boolean;
  internalVolume: number;
  onNavigate?: (mod: AppModuleId) => void;
}

type InstrumentVoice =
  | 'piano'
  | 'guitar'
  | 'bass'
  | 'violin'
  | 'flute'
  | 'harp'
  | 'organ'
  | 'sax'
  | 'trumpet'
  | 'synth';

const VOICES: { id: InstrumentVoice; label: string; wave: OscillatorType; attack: number; release: number; filterHz: number }[] = [
  { id: 'piano', label: 'Piano', wave: 'triangle', attack: 0.01, release: 0.65, filterHz: 3400 },
  { id: 'guitar', label: 'Guitarra', wave: 'sawtooth', attack: 0.008, release: 0.55, filterHz: 2200 },
  { id: 'bass', label: 'Bajo', wave: 'sine', attack: 0.01, release: 0.45, filterHz: 600 },
  { id: 'violin', label: 'Violín', wave: 'sawtooth', attack: 0.14, release: 0.4, filterHz: 2600 },
  { id: 'flute', label: 'Flauta', wave: 'sine', attack: 0.08, release: 0.35, filterHz: 2800 },
  { id: 'harp', label: 'Arpa', wave: 'triangle', attack: 0.006, release: 1.0, filterHz: 4200 },
  { id: 'organ', label: 'Órgano', wave: 'square', attack: 0.02, release: 0.25, filterHz: 1800 },
  { id: 'sax', label: 'Saxofón', wave: 'sawtooth', attack: 0.05, release: 0.38, filterHz: 1600 },
  { id: 'trumpet', label: 'Trompeta', wave: 'square', attack: 0.04, release: 0.3, filterHz: 2400 },
  { id: 'synth', label: 'Sintetizador', wave: 'sawtooth', attack: 0.015, release: 0.5, filterHz: 3800 },
];

const NOTES = [
  { name: 'C4', freq: 261.63, sharp: false },
  { name: 'C#4', freq: 277.18, sharp: true },
  { name: 'D4', freq: 293.66, sharp: false },
  { name: 'D#4', freq: 311.13, sharp: true },
  { name: 'E4', freq: 329.63, sharp: false },
  { name: 'F4', freq: 349.23, sharp: false },
  { name: 'F#4', freq: 369.99, sharp: true },
  { name: 'G4', freq: 392.0, sharp: false },
  { name: 'G#4', freq: 415.3, sharp: true },
  { name: 'A4', freq: 440.0, sharp: false },
  { name: 'A#4', freq: 466.16, sharp: true },
  { name: 'B4', freq: 493.88, sharp: false },
  { name: 'C5', freq: 523.25, sharp: false },
  { name: 'D5', freq: 587.33, sharp: false },
  { name: 'E5', freq: 659.25, sharp: false },
];

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const DRUM_ROWS = ['Kick', 'Snare', 'Hi-Hat', 'Clap'];

function autoCorrelatePitch(buf: Float32Array, sampleRate: number): number {
  let rms = 0;
  for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / buf.length);
  if (rms < 0.015) return -1;

  let bestOffset = -1;
  let bestCorr = 0;
  const maxOffset = Math.min(buf.length / 2, Math.floor(sampleRate / 65));
  const minOffset = Math.max(2, Math.floor(sampleRate / 1200));

  for (let offset = minOffset; offset < maxOffset; offset++) {
    let corr = 0;
    for (let i = 0; i < buf.length / 2; i++) {
      corr += Math.abs(buf[i] - buf[i + offset]);
    }
    corr = 1 - corr / (buf.length / 2);
    if (corr > bestCorr && corr > 0.72) {
      bestCorr = corr;
      bestOffset = offset;
    }
  }
  return bestOffset > 0 ? sampleRate / bestOffset : -1;
}

export const MusicStudioModule: React.FC<MusicStudioModuleProps> = ({
  liquidGlass,
  internalVolume,
  onNavigate,
}) => {
  const [tab, setTab] = useState<'synth' | 'drums' | 'metronome' | 'tuner'>('synth');
  const [voiceId, setVoiceId] = useState<InstrumentVoice>('piano');
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [octaveShift, setOctaveShift] = useState(0);

  // Drum machine state
  const [bpm, setBpm] = useState(118);
  const [drumPlaying, setDrumPlaying] = useState(false);
  const [stepIdx, setStepIdx] = useState(-1);
  const [grid, setGrid] = useState<boolean[][]>([
    [true, false, false, false, true, false, false, false, true, false, false, false, true, false, false, false],
    [false, false, false, false, true, false, false, false, false, false, false, false, true, false, false, false],
    [true, false, true, false, true, false, true, false, true, false, true, false, true, false, true, false],
    [false, false, false, false, true, false, false, true, false, false, false, false, true, false, false, false],
  ]);

  // Metronome state
  const [metroOn, setMetroOn] = useState(false);
  const [metroBeat, setMetroBeat] = useState(0);
  const [beatsPerBar, setBeatsPerBar] = useState(4);
  const tapTimesRef = useRef<number[]>([]);

  // Tuner state
  const [tunerActive, setTunerActive] = useState(false);
  const [tunerData, setTunerData] = useState<{ note: string; freq: number; cents: number } | null>(null);
  const [tunerError, setTunerError] = useState<string | null>(null);
  const tunerStreamRef = useRef<MediaStream | null>(null);
  const tunerRafRef = useRef<number>(0);
  const keyTimerRef = useRef<number | null>(null);
  const gridRef = useRef<boolean[][]>(grid);
  gridRef.current = grid;

  const ctxRef = useRef<AudioContext | null>(null);
  const getCtx = () => {
    if (!ctxRef.current) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctxRef.current = new AC();
    }
    if (ctxRef.current.state === 'suspended') {
      void ctxRef.current.resume().catch(() => {});
    }
    return ctxRef.current;
  };

  const playVoiceNote = (baseFreq: number, name: string) => {
    const ctx = getCtx();
    const v = VOICES.find((x) => x.id === voiceId) || VOICES[0];
    const freq = baseFreq * Math.pow(2, octaveShift);
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = v.wave;
    osc.frequency.setValueAtTime(freq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(v.filterHz, now);
    const peak = Math.max(0.05, Math.min(0.45, internalVolume * 0.32));
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + v.attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + v.attack + v.release);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + v.attack + v.release + 0.05);
    setActiveKey(name);
    if (keyTimerRef.current) window.clearTimeout(keyTimerRef.current);
    keyTimerRef.current = window.setTimeout(() => {
      setActiveKey((curr) => (curr === name ? null : curr));
    }, 220);
  };

  const triggerDrumHit = (row: number) => {
    const ctx = getCtx();
    const now = ctx.currentTime;
    const vol = Math.max(0.05, Math.min(0.55, internalVolume * 0.42));

    if (row === 0) {
      // Kick
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    } else if (row === 1 || row === 3) {
      // Snare / Clap noise burst
      const len = Math.floor(ctx.sampleRate * (row === 1 ? 0.16 : 0.11));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = row === 1 ? 'bandpass' : 'highpass';
      filter.frequency.value = row === 1 ? 1900 : 1200;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol * 0.85, now);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
    } else {
      // Hi-Hat
      const len = Math.floor(ctx.sampleRate * 0.05);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 6500;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol * 0.55, now);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now);
    }
  };

  useEffect(() => {
    if (!drumPlaying) {
      setStepIdx(-1);
      return;
    }
    const ms = (60 / bpm / 4) * 1000;
    let s = 0;
    const id = window.setInterval(() => {
      setStepIdx(s);
      gridRef.current.forEach((row, rIdx) => {
        if (row[s]) triggerDrumHit(rIdx);
      });
      s = (s + 1) % 16;
    }, ms);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drumPlaying, bpm]);

  useEffect(() => {
    if (!metroOn) {
      setMetroBeat(0);
      return;
    }
    const ms = (60 / bpm) * 1000;
    let b = 0;
    const click = (accent: boolean) => {
      const ctx = getCtx();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = accent ? 1180 : 820;
      gain.gain.setValueAtTime(Math.max(0.05, internalVolume * 0.25), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    };
    click(true);
    setMetroBeat(1);
    const id = window.setInterval(() => {
      b = (b + 1) % beatsPerBar;
      click(b === 0);
      setMetroBeat(b + 1);
    }, ms);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metroOn, bpm, beatsPerBar]);

  const stopTuner = () => {
    cancelAnimationFrame(tunerRafRef.current);
    tunerStreamRef.current?.getTracks().forEach((t) => t.stop());
    tunerStreamRef.current = null;
    setTunerActive(false);
  };

  useEffect(() => {
    if (tab !== 'tuner' && tunerActive) {
      stopTuner();
    }
  }, [tab, tunerActive]);

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) stopTuner();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      if (keyTimerRef.current) window.clearTimeout(keyTimerRef.current);
      stopTuner();
      ctxRef.current?.close().catch(() => {});
    };
  }, []);

  const toggleTuner = async () => {
    if (tunerActive) {
      stopTuner();
      return;
    }
    setTunerError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      tunerStreamRef.current = stream;
      const ctx = getCtx();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      src.connect(analyser);
      const buf = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));
      setTunerActive(true);

      const loop = () => {
        analyser.getFloatTimeDomainData(buf);
        const hz = autoCorrelatePitch(buf, ctx.sampleRate);
        if (hz > 55 && hz < 1400) {
          const midi = 69 + 12 * Math.log2(hz / 440);
          const rounded = Math.round(midi);
          const noteName = `${NOTE_NAMES[((rounded % 12) + 12) % 12]}${Math.floor(rounded / 12) - 1}`;
          const targetHz = 440 * Math.pow(2, (rounded - 69) / 12);
          const cents = Math.round(1200 * Math.log2(hz / targetHz));
          setTunerData({ note: noteName, freq: Math.round(hz * 10) / 10, cents });
        }
        tunerRafRef.current = requestAnimationFrame(loop);
      };
      loop();
    } catch {
      setTunerError('Permiso de micrófono requerido para el afinador en tiempo real.');
    }
  };

  const handleTapTempo = () => {
    const now = Date.now();
    const arr = tapTimesRef.current.filter((t) => now - t < 2500);
    arr.push(now);
    tapTimesRef.current = arr;
    if (arr.length >= 2) {
      const diffs = [];
      for (let i = 1; i < arr.length; i++) diffs.push(arr[i] - arr[i - 1]);
      const avg = diffs.reduce((a, b) => a + b, 0) / diffs.length;
      setBpm(Math.max(40, Math.min(220, Math.round(60000 / avg))));
    }
  };

  const surface = liquidGlass
    ? 'border border-white/18 bg-black/42 backdrop-blur-2xl'
    : 'border border-white/12 bg-[#0d1118]';

  return (
    <div className="flex flex-1 flex-col gap-4 p-4 text-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-bold text-white">
            Estudio Musical & Instrumentos
          </h2>
          <p className="text-xs text-slate-400">
            Síntesis Web Audio 100% real · Piano, 10 instrumentos, Caja de Ritmos, Metrónomo y Afinador
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {onNavigate && (
            <>
              <button
                type="button"
                onClick={() => onNavigate('recorder')}
                className="flex items-center gap-1 rounded-full border border-white/18 bg-white/8 px-3 py-1.5 text-xs font-semibold hover:bg-white/16"
              >
                <Mic className="h-3.5 w-3.5 text-rose-300" /> Grabadora
              </button>
              <button
                type="button"
                onClick={() => onNavigate('cutter')}
                className="flex items-center gap-1 rounded-full border border-white/18 bg-white/8 px-3 py-1.5 text-xs font-semibold hover:bg-white/16"
              >
                <Scissors className="h-3.5 w-3.5 text-amber-300" /> Cortador
              </button>
            </>
          )}
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { id: 'synth' as const, label: 'Teclado & 10 Instrumentos', icon: Music },
          { id: 'drums' as const, label: 'Caja de Ritmos', icon: Drum },
          { id: 'metronome' as const, label: 'Metrónomo', icon: Timer },
          { id: 'tuner' as const, label: 'Afinador Real', icon: Activity },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`press-spring flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold ${
                tab === t.id
                  ? 'bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white shadow-lg'
                  : 'border border-white/12 bg-white/6 text-slate-300 hover:bg-white/12'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: SYNTH / VIRTUAL INSTRUMENTS */}
      {tab === 'synth' && (
        <div className={`flex flex-col gap-4 rounded-3xl p-4 ${surface}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {VOICES.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setVoiceId(v.id)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    voiceId === v.id
                      ? 'bg-amber-400 text-slate-950'
                      : 'border border-white/12 bg-white/6 text-slate-300 hover:bg-white/14'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <Volume2 className="h-3.5 w-3.5 text-slate-400" />
              <span>Octava</span>
              <button
                type="button"
                onClick={() => setOctaveShift((o) => Math.max(-2, o - 1))}
                className="rounded-lg bg-white/10 px-2 py-1 font-bold hover:bg-white/20"
              >
                -
              </button>
              <span className="w-6 text-center font-mono-tabular font-bold">{octaveShift >= 0 ? `+${octaveShift}` : octaveShift}</span>
              <button
                type="button"
                onClick={() => setOctaveShift((o) => Math.min(2, o + 1))}
                className="rounded-lg bg-white/10 px-2 py-1 font-bold hover:bg-white/20"
              >
                +
              </button>
            </div>
          </div>

          <div className="prismatune-scroll flex gap-1.5 overflow-x-auto pb-2">
            {NOTES.map((n) => (
              <button
                key={n.name}
                type="button"
                onPointerDown={() => playVoiceNote(n.freq, n.name)}
                className={`press-spring flex min-w-[44px] flex-1 flex-col items-center justify-end rounded-b-2xl border pb-3 text-[11px] font-bold transition ${
                  n.sharp
                    ? 'h-32 border-slate-700 bg-gradient-to-b from-slate-800 to-black text-white'
                    : 'h-44 border-white/30 bg-gradient-to-b from-slate-100 to-slate-300 text-slate-900'
                } ${activeKey === n.name ? 'ring-2 ring-cyan-400 brightness-110' : ''}`}
              >
                <span>{n.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: 16-STEP DRUM MACHINE */}
      {tab === 'drums' && (
        <div className={`flex flex-col gap-3 rounded-3xl p-4 ${surface}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setDrumPlaying((p) => !p)}
              className="flex items-center gap-2 rounded-full bg-emerald-400 px-4 py-2 text-xs font-bold text-slate-950"
            >
              {drumPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              <span>{drumPlaying ? 'Detener Ritmo' : 'Reproducir Ritmo'}</span>
            </button>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-mono-tabular font-bold text-amber-300">{bpm} BPM</span>
              <input
                type="range"
                min={60}
                max={180}
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
                className="w-32 accent-amber-400"
              />
            </div>
          </div>

          <div className="prismatune-scroll flex flex-col gap-2 overflow-x-auto">
            {DRUM_ROWS.map((rowName, rIdx) => (
              <div key={rowName} className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => triggerDrumHit(rIdx)}
                  className="w-16 shrink-0 rounded-lg bg-white/10 py-2 text-[11px] font-bold hover:bg-white/20"
                >
                  {rowName}
                </button>
                <div className="flex gap-1">
                  {grid[rIdx].map((active, cIdx) => (
                    <button
                      key={cIdx}
                      type="button"
                      onClick={() =>
                        setGrid((prev) =>
                          prev.map((row, ri) =>
                            ri === rIdx ? row.map((v, ci) => (ci === cIdx ? !v : v)) : row
                          )
                        )
                      }
                      className={`h-8 w-7 rounded-md border transition sm:w-8 ${
                        active
                          ? rIdx === 0
                            ? 'border-sky-300 bg-sky-500/80'
                            : rIdx === 1
                            ? 'border-amber-300 bg-amber-500/80'
                            : rIdx === 2
                            ? 'border-emerald-300 bg-emerald-500/80'
                            : 'border-fuchsia-300 bg-fuchsia-500/80'
                          : 'border-white/10 bg-white/5'
                      } ${stepIdx === cIdx ? 'ring-2 ring-white' : ''}`}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: METRONOME */}
      {tab === 'metronome' && (
        <div className={`flex flex-col items-center gap-5 rounded-3xl p-6 ${surface}`}>
          <div className="font-display text-6xl font-bold text-cyan-300">{bpm} BPM</div>
          <input
            type="range"
            min={40}
            max={220}
            value={bpm}
            onChange={(e) => setBpm(Number(e.target.value))}
            className="w-full max-w-sm accent-cyan-400"
          />
          <div className="flex items-center gap-2">
            {[3, 4, 6].map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => setBeatsPerBar(b)}
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  beatsPerBar === b ? 'bg-amber-400 text-slate-950' : 'bg-white/10 text-slate-300'
                }`}
              >
                {b}/{b === 6 ? 8 : 4}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            {Array.from({ length: beatsPerBar }).map((_, i) => (
              <div
                key={i}
                className={`h-5 w-5 rounded-full transition ${
                  metroBeat === i + 1
                    ? i === 0
                      ? 'scale-125 bg-rose-400 shadow-[0_0_14px_#fb7185]'
                      : 'scale-115 bg-cyan-400 shadow-[0_0_12px_#22d3ee]'
                    : 'bg-white/15'
                }`}
              />
            ))}
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setMetroOn((m) => !m)}
              className="rounded-full bg-cyan-400 px-6 py-2.5 text-sm font-bold text-slate-950"
            >
              {metroOn ? 'Detener' : 'Iniciar'}
            </button>
            <button
              type="button"
              onClick={handleTapTempo}
              className="rounded-full border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold hover:bg-white/20"
            >
              Tap Tempo
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: REAL CHROMATIC TUNER */}
      {tab === 'tuner' && (
        <div className={`flex flex-col items-center gap-4 rounded-3xl p-6 text-center ${surface}`}>
          <div className="font-display text-6xl font-bold text-emerald-300">
            {tunerData ? tunerData.note : '--'}
          </div>
          <div className="font-mono-tabular text-sm text-slate-300">
            {tunerData ? `${tunerData.freq} Hz · ${tunerData.cents > 0 ? `+${tunerData.cents}` : tunerData.cents} cents` : 'Toca Iniciar y canta o toca una nota cerca del micrófono'}
          </div>
          {tunerData && (
            <div className="relative h-3 w-full max-w-xs overflow-hidden rounded-full bg-white/12">
              <div className="absolute left-1/2 top-0 h-full w-0.5 -translate-x-1/2 bg-white/60" />
              <div
                className={`h-full w-3 -translate-x-1/2 rounded-full transition-[margin-left] duration-75 ${
                  Math.abs(tunerData.cents) <= 8 ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
                style={{ marginLeft: `${50 + Math.max(-45, Math.min(45, tunerData.cents))}%` }}
              />
            </div>
          )}
          {tunerError && <p className="text-xs text-rose-300">{tunerError}</p>}
          <button
            type="button"
            onClick={() => void toggleTuner()}
            className={`rounded-full px-6 py-2.5 text-sm font-bold ${
              tunerActive ? 'bg-rose-500 text-white' : 'bg-emerald-400 text-slate-950'
            }`}
          >
            {tunerActive ? 'Detener Micrófono' : 'Iniciar Afinador Real'}
          </button>
        </div>
      )}
    </div>
  );
};
