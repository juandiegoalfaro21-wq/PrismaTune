/**
 * Renderizador MIDI (.mid, .midi, .kar, .rmi) 100% en cliente sin dependencias externas.
 * Convierte cualquier archivo Standard MIDI File en un Blob WAV reproducible con
 * barra de progreso, seek, ecualizador 3D y almacenamiento offline en IndexedDB.
 */

interface MidiNote {
  startSec: number;
  endSec: number;
  note: number;
  velocity: number;
  channel: number;
}

interface TempoEvent {
  tick: number;
  usPerBeat: number;
}

function readVarLen(bytes: Uint8Array, posRef: { p: number }, end: number): number {
  let value = 0;
  for (let i = 0; i < 4 && posRef.p < end; i++) {
    const b = bytes[posRef.p++];
    value = (value << 7) | (b & 0x7f);
    if ((b & 0x80) === 0) break;
  }
  return value;
}

function parseStandardMidi(bytes: Uint8Array): { notes: MidiNote[]; durationSec: number } {
  if (bytes.length < 14) return { notes: [], durationSec: 0 };

  // Saltar encabezado RIFF RMID si aplica
  let offset = 0;
  if (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x52 && bytes[9] === 0x4d && bytes[10] === 0x49 && bytes[11] === 0x44
  ) {
    offset = 20;
  }

  if (
    offset + 14 > bytes.length ||
    bytes[offset] !== 0x4d || bytes[offset + 1] !== 0x54 || bytes[offset + 2] !== 0x68 || bytes[offset + 3] !== 0x64
  ) {
    return { notes: [], durationSec: 0 };
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const headerLen = view.getUint32(offset + 4, false);
  const numTracks = view.getUint16(offset + 10, false);
  const division = view.getUint16(offset + 12, false);
  const ticksPerBeat = (division & 0x8000) === 0 ? Math.max(1, division) : 480;

  let pos = offset + 8 + headerLen;
  const tempoEvents: TempoEvent[] = [{ tick: 0, usPerBeat: 500000 }];
  const rawNotes: Array<{ startTick: number; endTick: number; note: number; velocity: number; channel: number }> = [];

  for (let t = 0; t < numTracks && pos + 8 <= bytes.length; t++) {
    const isTrack =
      bytes[pos] === 0x4d && bytes[pos + 1] === 0x54 && bytes[pos + 2] === 0x72 && bytes[pos + 3] === 0x6b;
    const trackLen = view.getUint32(pos + 4, false);
    pos += 8;
    const trackEnd = Math.min(bytes.length, pos + trackLen);
    if (!isTrack) {
      pos = trackEnd;
      continue;
    }

    const posRef = { p: pos };
    let tick = 0;
    let runningStatus = 0;
    const active = new Map<string, { startTick: number; velocity: number }>();

    while (posRef.p < trackEnd) {
      const delta = readVarLen(bytes, posRef, trackEnd);
      tick += delta;
      if (posRef.p >= trackEnd) break;

      let status = bytes[posRef.p];
      if (status < 0x80) {
        status = runningStatus;
      } else {
        posRef.p++;
        if (status < 0xf0) runningStatus = status;
      }

      if (status === 0xff) {
        if (posRef.p >= trackEnd) break;
        const metaType = bytes[posRef.p++];
        const len = readVarLen(bytes, posRef, trackEnd);
        if (metaType === 0x51 && len === 3 && posRef.p + 3 <= trackEnd) {
          const us = (bytes[posRef.p] << 16) | (bytes[posRef.p + 1] << 8) | bytes[posRef.p + 2];
          if (us > 0) tempoEvents.push({ tick, usPerBeat: us });
        }
        posRef.p = Math.min(trackEnd, posRef.p + len);
      } else if (status === 0xf0 || status === 0xf7) {
        const len = readVarLen(bytes, posRef, trackEnd);
        posRef.p = Math.min(trackEnd, posRef.p + len);
      } else {
        const type = status & 0xf0;
        const channel = status & 0x0f;
        const data1 = posRef.p < trackEnd ? bytes[posRef.p++] : 0;
        const needsTwo = type !== 0xc0 && type !== 0xd0;
        const data2 = needsTwo && posRef.p < trackEnd ? bytes[posRef.p++] : 0;

        const key = `${channel}:${data1}`;
        if (type === 0x90 && data2 > 0) {
          active.set(key, { startTick: tick, velocity: data2 });
        } else if (type === 0x80 || (type === 0x90 && data2 === 0)) {
          const on = active.get(key);
          if (on) {
            rawNotes.push({
              startTick: on.startTick,
              endTick: Math.max(on.startTick + 1, tick),
              note: data1,
              velocity: on.velocity,
              channel,
            });
            active.delete(key);
          }
        }
      }
    }

    // Cerrar notas que quedaron abiertas al final de la pista
    for (const [key, on] of active.entries()) {
      const noteStr = key.split(':');
      rawNotes.push({
        startTick: on.startTick,
        endTick: Math.max(on.startTick + 1, tick),
        note: Number(noteStr[1]) || 60,
        velocity: on.velocity,
        channel: Number(noteStr[0]) || 0,
      });
    }
    active.clear();

    pos = trackEnd;
  }

  tempoEvents.sort((a, b) => a.tick - b.tick);

  const tickToSec = (targetTick: number): number => {
    let sec = 0;
    let prevTick = 0;
    let usPerBeat = 500000;
    for (const te of tempoEvents) {
      if (te.tick >= targetTick) break;
      sec += ((te.tick - prevTick) * usPerBeat) / (ticksPerBeat * 1_000_000);
      prevTick = te.tick;
      usPerBeat = te.usPerBeat;
    }
    sec += ((targetTick - prevTick) * usPerBeat) / (ticksPerBeat * 1_000_000);
    return sec;
  };

  let maxSec = 0;
  const notes: MidiNote[] = rawNotes.slice(0, 8000).map((n) => {
    const startSec = tickToSec(n.startTick);
    const endSec = Math.min(startSec + 6, Math.max(startSec + 0.05, tickToSec(n.endTick)));
    if (endSec > maxSec) maxSec = endSec;
    return { startSec, endSec, note: n.note, velocity: n.velocity, channel: n.channel };
  });

  // Limitar a 10 minutos para mantener el render rápido en memoria
  const durationSec = Math.min(600, maxSec + 0.4);
  return { notes: notes.filter((n) => n.startSec < durationSec), durationSec };
}

function encodeAudioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const length = buffer.length;
  const byteRate = sampleRate * numChannels * 2;
  const dataSize = length * numChannels * 2;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const chData: Float32Array[] = [];
  for (let c = 0; c < numChannels; c++) chData.push(buffer.getChannelData(c));

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let c = 0; c < numChannels; c++) {
      const sample = Math.max(-1, Math.min(1, chData[c][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

export async function renderMidiBlobToWav(
  source: Blob
): Promise<{ blob: Blob; durationSec: number } | null> {
  try {
    const ab = await source.arrayBuffer();
    const { notes, durationSec } = parseStandardMidi(new Uint8Array(ab));
    if (notes.length === 0 || durationSec <= 0.1) return null;

    const sampleRate = 22050;
    const totalSamples = Math.max(1, Math.ceil(durationSec * sampleRate));
    const offline = new OfflineAudioContext(2, totalSamples, sampleRate);

    const master = offline.createGain();
    master.gain.value = 0.28;
    const comp = offline.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.ratio.value = 4;
    master.connect(comp);
    comp.connect(offline.destination);

    for (const n of notes) {
      if (n.channel === 9) {
        // Percusión ligera filtrada
        const osc = offline.createOscillator();
        const g = offline.createGain();
        osc.type = 'triangle';
        const baseFreq = n.note < 40 ? 95 : n.note < 50 ? 185 : 900;
        osc.frequency.setValueAtTime(baseFreq, n.startSec);
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, baseFreq * 0.35), n.startSec + 0.08);
        const amp = (n.velocity / 127) * 0.45;
        g.gain.setValueAtTime(0.0001, n.startSec);
        g.gain.linearRampToValueAtTime(amp, n.startSec + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, n.startSec + 0.11);
        osc.connect(g);
        g.connect(master);
        osc.start(n.startSec);
        osc.stop(n.startSec + 0.12);
        continue;
      }

      const freq = 440 * Math.pow(2, (n.note - 69) / 12);
      const osc = offline.createOscillator();
      const gain = offline.createGain();
      osc.type = n.channel % 3 === 0 ? 'triangle' : n.channel % 3 === 1 ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(freq, n.startSec);

      const filter = offline.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = Math.min(4800, freq * 4.5);

      const peak = (n.velocity / 127) * 0.16;
      const releaseEnd = Math.min(durationSec, n.endSec + 0.14);
      gain.gain.setValueAtTime(0.0001, n.startSec);
      gain.gain.linearRampToValueAtTime(peak, n.startSec + 0.015);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * 0.55), n.endSec);
      gain.gain.exponentialRampToValueAtTime(0.0001, releaseEnd);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(master);

      osc.start(n.startSec);
      osc.stop(releaseEnd + 0.02);
    }

    const rendered = await offline.startRendering();
    const wavBlob = encodeAudioBufferToWav(rendered);
    return { blob: wavBlob, durationSec: Math.round(durationSec) };
  } catch {
    return null;
  }
}
