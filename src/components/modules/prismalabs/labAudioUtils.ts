export interface ForensicsReport {
  fileName: string;
  fileSizeMb: string;
  durationSec: number;
  sampleRate: number;
  channels: number;
  estimatedBitrateKbps: number;
  peakDb: number;
  rmsDb: number;
  dynamicRangeDb: number;
  clippingSamples: number;
  silenceRegions: Array<{ start: number; end: number }>;
  cutSuspects: number[];
  waveform: number[];
  spectrogram: number[][];
}

export interface StemMixSettings {
  vocal: number; // 0..1.5
  bass: number; // 0..1.5
  drums: number; // 0..1.5
  instruments: number; // 0..1.5
}

export interface RestoreSettings {
  noiseReduction: number; // 0..1
  deClick: number; // 0..1
  clarity: number; // 0..1
  compression: number; // 0..1
  normalize: boolean;
}

export type ArrangementStyle =
  | 'orquesta'
  | 'piano'
  | 'guitarra'
  | 'rock'
  | 'synth'
  | 'cuarteto'
  | 'acustica';

export interface NoteEvent {
  midi: number;
  startBeat: number;
  durationBeats: number;
  velocity: number;
}

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function writeAscii(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

export function encodeWavBlob(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = length * blockAlign;
  const out = new ArrayBuffer(44 + dataSize);
  const view = new DataView(out);

  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) {
    channels.push(buffer.getChannelData(c));
  }

  let pos = 44;
  for (let i = 0; i < length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(pos, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      pos += 2;
    }
  }
  return new Blob([out], { type: 'audio/wav' });
}

function writeVarLen(val: number): number[] {
  let buffer = val & 0x7f;
  const bytes: number[] = [];
  while ((val >>= 7)) {
    buffer <<= 8;
    buffer |= (val & 0x7f) | 0x80;
  }
  while (true) {
    bytes.push(buffer & 0xff);
    if (buffer & 0x80) buffer >>= 8;
    else break;
  }
  return bytes;
}

export function encodeMidiBlob(notes: NoteEvent[], bpm: number, gmProgram = 0): Blob {
  const tpq = 480;
  const events: Array<{ tick: number; data: number[] }> = [];
  const mpqn = Math.round(60000000 / Math.max(40, Math.min(240, bpm)));

  // Tempo meta event
  events.push({
    tick: 0,
    data: [0xff, 0x51, 0x03, (mpqn >> 16) & 0xff, (mpqn >> 8) & 0xff, mpqn & 0xff],
  });
  // Program change
  events.push({ tick: 0, data: [0xc0, gmProgram & 0x7f] });

  for (const n of notes) {
    const startTick = Math.max(0, Math.round(n.startBeat * tpq));
    const endTick = Math.max(startTick + 120, Math.round((n.startBeat + n.durationBeats) * tpq));
    const vel = Math.max(20, Math.min(127, Math.round(n.velocity * 127)));
    const pitch = Math.max(24, Math.min(108, Math.round(n.midi)));
    events.push({ tick: startTick, data: [0x90, pitch, vel] });
    events.push({ tick: endTick, data: [0x80, pitch, 0] });
  }

  events.sort((a, b) => a.tick - b.tick);

  const trackBytes: number[] = [];
  let lastTick = 0;
  for (const ev of events) {
    trackBytes.push(...writeVarLen(ev.tick - lastTick), ...ev.data);
    lastTick = ev.tick;
  }
  // End of track
  trackBytes.push(0x00, 0xff, 0x2f, 0x00);

  const out = new Uint8Array(14 + 8 + trackBytes.length);
  const view = new DataView(out.buffer);
  writeAscii(view, 0, 'MThd');
  view.setUint32(4, 6, false);
  view.setUint16(8, 0, false); // Format 0
  view.setUint16(10, 1, false); // 1 track
  view.setUint16(12, tpq, false);
  writeAscii(view, 14, 'MTrk');
  view.setUint32(18, trackBytes.length, false);
  out.set(trackBytes, 22);

  return new Blob([out], { type: 'audio/midi' });
}

export async function decodeAudioFile(file: File): Promise<AudioBuffer> {
  const arr = await file.arrayBuffer();
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    return await ctx.decodeAudioData(arr.slice(0));
  } finally {
    void ctx.close().catch(() => {});
  }
}

export async function analyzeAudioForensics(file: File): Promise<ForensicsReport> {
  const buffer = await decodeAudioFile(file);
  const sr = buffer.sampleRate;
  const ch = buffer.numberOfChannels;
  const len = buffer.length;
  const durationSec = buffer.duration;
  const left = buffer.getChannelData(0);
  const right = ch > 1 ? buffer.getChannelData(1) : left;

  let peak = 0;
  let sumSq = 0;
  let clippingSamples = 0;
  const silenceRegions: Array<{ start: number; end: number }> = [];
  const cutSuspects: number[] = [];

  const silenceThreshold = 0.004; // ~ -48 dB
  let inSilence = false;
  let silenceStart = 0;

  // Step through samples safely
  const windowSize = Math.max(256, Math.floor(sr * 0.05));
  let prevWinRms = 0;
  for (let i = 0; i < len; i++) {
    const m = Math.max(Math.abs(left[i]), Math.abs(right[i]));
    if (m > peak) peak = m;
    if (m >= 0.992) clippingSamples++;
    sumSq += (left[i] * left[i] + right[i] * right[i]) * 0.5;
  }

  for (let start = 0; start < len; start += windowSize) {
    const end = Math.min(len, start + windowSize);
    let wSum = 0;
    for (let i = start; i < end; i++) {
      wSum += left[i] * left[i];
    }
    const wRms = Math.sqrt(wSum / Math.max(1, end - start));
    const sec = start / sr;

    if (wRms < silenceThreshold) {
      if (!inSilence) {
        inSilence = true;
        silenceStart = sec;
      }
    } else if (inSilence) {
      if (sec - silenceStart >= 0.45 && silenceRegions.length < 12) {
        silenceRegions.push({ start: Number(silenceStart.toFixed(2)), end: Number(sec.toFixed(2)) });
      }
      inSilence = false;
    }

    // Sudden jump/cut detection
    if (start > 0 && Math.abs(wRms - prevWinRms) > 0.24 && cutSuspects.length < 8) {
      cutSuspects.push(Number(sec.toFixed(2)));
    }
    prevWinRms = wRms;
  }
  if (inSilence && durationSec - silenceStart >= 0.45 && silenceRegions.length < 12) {
    silenceRegions.push({ start: Number(silenceStart.toFixed(2)), end: Number(durationSec.toFixed(2)) });
  }

  const rms = Math.sqrt(sumSq / Math.max(1, len));
  const peakDb = peak > 0 ? 20 * Math.log10(peak) : -96;
  const rmsDb = rms > 0 ? 20 * Math.log10(rms) : -96;
  const dynamicRangeDb = Math.max(0, peakDb - rmsDb);
  const estimatedBitrateKbps = durationSec > 0 ? Math.round((file.size * 8) / (durationSec * 1000)) : 0;

  // 160-bar waveform overview
  const wfBars = 160;
  const blockSize = Math.max(1, Math.floor(len / wfBars));
  const waveform: number[] = [];
  for (let b = 0; b < wfBars; b++) {
    let maxVal = 0;
    const s = b * blockSize;
    const e = Math.min(len, s + blockSize);
    for (let i = s; i < e; i += Math.max(1, Math.floor(blockSize / 64))) {
      const a = Math.abs(left[i]);
      if (a > maxVal) maxVal = a;
    }
    waveform.push(Math.min(1, maxVal));
  }

  // Lightweight DFT spectrogram (72 time slices x 28 log-like freq bins)
  const slices = 72;
  const bins = 28;
  const fftN = 256;
  const spectrogram: number[][] = [];
  for (let t = 0; t < slices; t++) {
    const offset = Math.min(Math.max(0, len - fftN), Math.floor((t / slices) * (len - fftN)));
    const col: number[] = [];
    for (let k = 0; k < bins; k++) {
      const freqBin = 1 + Math.floor(Math.pow(k / bins, 1.55) * (fftN / 2 - 2));
      let re = 0;
      let im = 0;
      const coeff = (2 * Math.PI * freqBin) / fftN;
      for (let n = 0; n < fftN; n++) {
        const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * n) / (fftN - 1));
        const samp = left[offset + n] * w;
        re += samp * Math.cos(coeff * n);
        im -= samp * Math.sin(coeff * n);
      }
      const mag = Math.sqrt(re * re + im * im) / (fftN * 0.25);
      col.push(Math.min(1, Math.pow(mag, 0.55)));
    }
    spectrogram.push(col);
  }

  return {
    fileName: file.name,
    fileSizeMb: (file.size / (1024 * 1024)).toFixed(2),
    durationSec,
    sampleRate: sr,
    channels: ch,
    estimatedBitrateKbps,
    peakDb: Number(peakDb.toFixed(1)),
    rmsDb: Number(rmsDb.toFixed(1)),
    dynamicRangeDb: Number(dynamicRangeDb.toFixed(1)),
    clippingSamples,
    silenceRegions,
    cutSuspects,
    waveform,
    spectrogram,
  };
}

/** Real DSP Mid/Side + Multi-band Stem Processing via OfflineAudioContext */
export async function renderStemMixBuffer(
  src: AudioBuffer,
  mix: StemMixSettings
): Promise<AudioBuffer> {
  const sr = src.sampleRate;
  const maxFrames = Math.min(src.length, sr * 90); // Cap at 90s for fast mobile processing
  const offline = new OfflineAudioContext(2, maxFrames, sr);

  const lSrc = src.getChannelData(0);
  const rSrc = src.numberOfChannels > 1 ? src.getChannelData(1) : lSrc;

  // Create Mid (center) & Side (stereo) buffers for vocal/instrument isolation
  const midBuf = offline.createBuffer(2, maxFrames, sr);
  const sideBuf = offline.createBuffer(2, maxFrames, sr);
  const mL = midBuf.getChannelData(0);
  const mR = midBuf.getChannelData(1);
  const sL = sideBuf.getChannelData(0);
  const sR = sideBuf.getChannelData(1);
  for (let i = 0; i < maxFrames; i++) {
    const mid = (lSrc[i] + rSrc[i]) * 0.5;
    const side = (lSrc[i] - rSrc[i]) * 0.5;
    mL[i] = mid;
    mR[i] = mid;
    sL[i] = side;
    sR[i] = -side;
  }

  // Stem 1: Bass (Lowpass 180Hz)
  const bassSrc = offline.createBufferSource();
  bassSrc.buffer = midBuf;
  const bassFilter = offline.createBiquadFilter();
  bassFilter.type = 'lowpass';
  bassFilter.frequency.value = 180;
  const bassGain = offline.createGain();
  bassGain.gain.value = mix.bass;
  bassSrc.connect(bassFilter).connect(bassGain).connect(offline.destination);

  // Stem 2: Vocal (Center Bandpass 260–3800Hz)
  const vocSrc = offline.createBufferSource();
  vocSrc.buffer = midBuf;
  const vocHp = offline.createBiquadFilter();
  vocHp.type = 'highpass';
  vocHp.frequency.value = 260;
  const vocLp = offline.createBiquadFilter();
  vocLp.type = 'lowpass';
  vocLp.frequency.value = 3900;
  const vocGain = offline.createGain();
  vocGain.gain.value = mix.vocal;
  vocSrc.connect(vocHp).connect(vocLp).connect(vocGain).connect(offline.destination);

  // Stem 3: Drums/Transients (High-mid punch + crisp top 4200Hz+)
  const drmSrc = offline.createBufferSource();
  drmSrc.buffer = midBuf;
  const drmHp = offline.createBiquadFilter();
  drmHp.type = 'highpass';
  drmHp.frequency.value = 4200;
  const drmGain = offline.createGain();
  drmGain.gain.value = mix.drums;
  drmSrc.connect(drmHp).connect(drmGain).connect(offline.destination);

  // Stem 4: Stereo Instruments (Side channel)
  const instSrc = offline.createBufferSource();
  instSrc.buffer = sideBuf;
  const instGain = offline.createGain();
  instGain.gain.value = mix.instruments * 1.15;
  instSrc.connect(instGain).connect(offline.destination);

  bassSrc.start(0);
  vocSrc.start(0);
  drmSrc.start(0);
  instSrc.start(0);

  return await offline.startRendering();
}

/** Real Audio Restoration (De-click + Noise filter + Clarity EQ + Compressor + Normalize) */
export async function renderRestoredBuffer(
  src: AudioBuffer,
  settings: RestoreSettings
): Promise<AudioBuffer> {
  const sr = src.sampleRate;
  const ch = Math.min(2, src.numberOfChannels);
  const maxFrames = Math.min(src.length, sr * 90);
  const offline = new OfflineAudioContext(ch, maxFrames, sr);

  const clean = offline.createBuffer(ch, maxFrames, sr);
  for (let c = 0; c < ch; c++) {
    const inp = src.getChannelData(c);
    const out = clean.getChannelData(c);
    out.set(inp.subarray(0, maxFrames));

    // Simple median-like de-click pass
    if (settings.deClick > 0.05) {
      const thresh = 0.35 - settings.deClick * 0.2;
      for (let i = 2; i < maxFrames - 2; i++) {
        const diffPrev = Math.abs(out[i] - out[i - 1]);
        const diffNext = Math.abs(out[i] - out[i + 1]);
        if (diffPrev > thresh && diffNext > thresh) {
          out[i] = (out[i - 1] + out[i + 1]) * 0.5;
        }
      }
    }
  }

  const node = offline.createBufferSource();
  node.buffer = clean;

  const rumbleCut = offline.createBiquadFilter();
  rumbleCut.type = 'highpass';
  rumbleCut.frequency.value = 35 + settings.noiseReduction * 65;

  const hissCut = offline.createBiquadFilter();
  hissCut.type = 'lowpass';
  hissCut.frequency.value = 18500 - settings.noiseReduction * 7500;

  const clarityBoost = offline.createBiquadFilter();
  clarityBoost.type = 'peaking';
  clarityBoost.frequency.value = 3200;
  clarityBoost.Q.value = 1.1;
  clarityBoost.gain.value = settings.clarity * 6.5;

  const comp = offline.createDynamicsCompressor();
  comp.threshold.value = -10 - settings.compression * 18;
  comp.ratio.value = 1 + settings.compression * 5;
  comp.attack.value = 0.008;
  comp.release.value = 0.16;

  node.connect(rumbleCut).connect(hissCut).connect(clarityBoost).connect(comp).connect(offline.destination);
  node.start(0);

  const rendered = await offline.startRendering();
  if (settings.normalize) {
    let peak = 0;
    for (let c = 0; c < rendered.numberOfChannels; c++) {
      const d = rendered.getChannelData(c);
      for (let i = 0; i < d.length; i++) {
        const a = Math.abs(d[i]);
        if (a > peak) peak = a;
      }
    }
    if (peak > 0.01) {
      const gain = Math.min(3.5, 0.92 / peak);
      for (let c = 0; c < rendered.numberOfChannels; c++) {
        const d = rendered.getChannelData(c);
        for (let i = 0; i < d.length; i++) {
          d[i] = Math.max(-1, Math.min(1, d[i] * gain));
        }
      }
    }
  }
  return rendered;
}

const SCALES: Record<string, number[]> = {
  C: [60, 62, 64, 65, 67, 69, 71, 72],
  Am: [57, 59, 60, 62, 64, 65, 67, 69],
  G: [55, 57, 59, 60, 62, 64, 66, 67],
  Em: [52, 54, 55, 57, 59, 60, 62, 64],
  F: [53, 55, 57, 58, 60, 62, 64, 65],
  Dm: [50, 52, 53, 55, 57, 58, 60, 62],
  D: [50, 52, 54, 55, 57, 59, 61, 62],
};

export function generateProceduralMelody(
  keyName: string,
  mood: string,
  bars = 4,
  seedOffset = 0
): NoteEvent[] {
  const scale = SCALES[keyName] || SCALES.C;
  const notes: NoteEvent[] = [];
  const prog =
    mood === 'triste' || mood === 'nostalgico'
      ? [0, 5, 3, 4]
      : mood === 'energia' || mood === 'fiesta'
      ? [0, 3, 4, 0]
      : [0, 4, 5, 3];

  let rng = 1337 + seedOffset * 97 + mood.length * 31;
  const rand = () => {
    rng = (rng * 16807) % 2147483647;
    return (rng - 1) / 2147483646;
  };

  for (let bar = 0; bar < bars; bar++) {
    const chordIdx = prog[bar % prog.length];
    const root = scale[chordIdx % scale.length];
    const third = scale[(chordIdx + 2) % scale.length];
    const fifth = scale[(chordIdx + 4) % scale.length];
    const baseBeat = bar * 4;

    // Bass & chord bed
    notes.push({ midi: root - 12, startBeat: baseBeat, durationBeats: 3.8, velocity: 0.65 });
    notes.push({ midi: third, startBeat: baseBeat, durationBeats: 1.9, velocity: 0.36 });
    notes.push({ midi: fifth, startBeat: baseBeat + 2, durationBeats: 1.9, velocity: 0.36 });

    // Melody line
    let beat = baseBeat;
    while (beat < baseBeat + 4) {
      const dur = rand() > 0.62 ? 1.0 : 0.5;
      const deg = Math.floor(rand() * scale.length);
      notes.push({
        midi: scale[deg] + (rand() > 0.8 ? 12 : 0),
        startBeat: beat,
        durationBeats: dur * 0.9,
        velocity: 0.72 + rand() * 0.22,
      });
      beat += dur;
    }
  }
  return notes;
}

export async function renderArrangementBuffer(
  notes: NoteEvent[],
  bpm: number,
  style: ArrangementStyle
): Promise<AudioBuffer> {
  const secPerBeat = 60 / Math.max(50, Math.min(200, bpm));
  const maxBeat = notes.reduce((m, n) => Math.max(m, n.startBeat + n.durationBeats), 8);
  const totalSec = maxBeat * secPerBeat + 1.4;
  const sr = 44100;
  const offline = new OfflineAudioContext(2, Math.ceil(totalSec * sr), sr);

  const waveMap: Record<ArrangementStyle, OscillatorType> = {
    orquesta: 'sawtooth',
    piano: 'triangle',
    guitarra: 'triangle',
    rock: 'sawtooth',
    synth: 'square',
    cuarteto: 'sawtooth',
    acustica: 'sine',
  };
  const cutoffMap: Record<ArrangementStyle, number> = {
    orquesta: 2200,
    piano: 3400,
    guitarra: 2600,
    rock: 3200,
    synth: 4600,
    cuarteto: 1900,
    acustica: 2100,
  };
  const attackMap: Record<ArrangementStyle, number> = {
    orquesta: 0.14,
    piano: 0.012,
    guitarra: 0.015,
    rock: 0.008,
    synth: 0.02,
    cuarteto: 0.18,
    acustica: 0.03,
  };

  const masterFilter = offline.createBiquadFilter();
  masterFilter.type = 'lowpass';
  masterFilter.frequency.value = cutoffMap[style];
  const masterGain = offline.createGain();
  masterGain.gain.value = 0.28;
  masterFilter.connect(masterGain).connect(offline.destination);

  for (const n of notes) {
    const start = n.startBeat * secPerBeat;
    const dur = Math.max(0.12, n.durationBeats * secPerBeat);
    const osc = offline.createOscillator();
    osc.type = waveMap[style];
    osc.frequency.setValueAtTime(midiToFreq(n.midi), start);

    const g = offline.createGain();
    const atk = Math.min(dur * 0.4, attackMap[style]);
    const peak = n.velocity * (style === 'rock' ? 0.52 : 0.42);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(peak, start + atk);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.18);

    osc.connect(g).connect(masterFilter);
    osc.start(start);
    osc.stop(start + dur + 0.22);

    // Layer rich fifth/octave for orchestra, rock or string quartet
    if (style === 'orquesta' || style === 'cuarteto' || style === 'rock') {
      const osc2 = offline.createOscillator();
      osc2.type = style === 'rock' ? 'square' : 'triangle';
      osc2.frequency.setValueAtTime(
        midiToFreq(n.midi + (style === 'orquesta' ? 12 : style === 'rock' ? -12 : 0)),
        start
      );
      const g2 = offline.createGain();
      g2.gain.setValueAtTime(0.0001, start);
      g2.gain.linearRampToValueAtTime(peak * 0.32, start + atk * 1.2);
      g2.gain.exponentialRampToValueAtTime(0.0001, start + dur + 0.2);
      osc2.connect(g2).connect(masterFilter);
      osc2.start(start);
      osc2.stop(start + dur + 0.24);
    }
  }

  return await offline.startRendering();
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
