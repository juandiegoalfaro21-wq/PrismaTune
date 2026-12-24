/**
 * Real client-side audio cutter / ringtone generator.
 * Decodes local audio blobs with Web Audio, slices exact sample window,
 * optional micro fade-in/out to prevent clicks, and encodes genuine 16-bit PCM WAV.
 */

export interface WaveformData {
  peaks: number[];
  durationSec: number;
  sampleRate: number;
  channels: number;
}

function getAudioContextCtor(): typeof AudioContext {
  const ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!ctor) {
    throw new Error('Tu navegador no soporta decodificación de audio.');
  }
  return ctor;
}

export async function decodeAudioBlob(blob: Blob): Promise<AudioBuffer> {
  const AudioCtx = getAudioContextCtor();
  const ctx = new AudioCtx();
  try {
    const arrayBuffer = await blob.arrayBuffer();
    return await ctx.decodeAudioData(arrayBuffer);
  } finally {
    await ctx.close().catch(() => {});
  }
}

export function buildWaveformPeaks(buffer: AudioBuffer, bars = 96): WaveformData {
  const channel = buffer.getChannelData(0);
  const step = Math.max(1, Math.floor(channel.length / bars));
  const peaks: number[] = [];
  let maxPeak = 0.001;

  for (let i = 0; i < bars; i++) {
    const start = i * step;
    const end = Math.min(channel.length, start + step);
    let peak = 0;
    for (let j = start; j < end; j += Math.max(1, Math.floor(step / 64))) {
      const abs = Math.abs(channel[j]);
      if (abs > peak) peak = abs;
    }
    peaks.push(peak);
    if (peak > maxPeak) maxPeak = peak;
  }

  return {
    peaks: peaks.map((p) => Math.max(0.06, p / maxPeak)),
    durationSec: buffer.duration,
    sampleRate: buffer.sampleRate,
    channels: buffer.numberOfChannels,
  };
}

function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

export function encodeTrimmedWav(
  buffer: AudioBuffer,
  startSec: number,
  endSec: number,
  fadeEdges = true
): Blob {
  const safeStart = Math.max(0, Math.min(buffer.duration - 0.1, startSec));
  const safeEnd = Math.max(safeStart + 0.1, Math.min(buffer.duration, endSec));
  const sampleRate = buffer.sampleRate;
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const startFrame = Math.floor(safeStart * sampleRate);
  const endFrame = Math.min(buffer.length, Math.floor(safeEnd * sampleRate));
  const frameCount = Math.max(1, endFrame - startFrame);

  const bytesPerSample = 2; // 16-bit PCM
  const dataByteLength = frameCount * numChannels * bytesPerSample;
  const wavBuffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(wavBuffer);

  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true); // bits per sample
  writeString(view, 36, 'data');
  view.setUint32(40, dataByteLength, true);

  const channelData: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channelData.push(buffer.getChannelData(ch));
  }

  const fadeFrames = fadeEdges ? Math.min(Math.floor(frameCount * 0.08), Math.floor(sampleRate * 0.35)) : 0;
  let offset = 44;

  for (let i = 0; i < frameCount; i++) {
    let gain = 1;
    if (fadeFrames > 0) {
      if (i < fadeFrames) {
        gain = i / fadeFrames;
      } else if (i > frameCount - fadeFrames) {
        gain = (frameCount - i) / fadeFrames;
      }
    }

    for (let ch = 0; ch < numChannels; ch++) {
      const raw = channelData[ch][startFrame + i] * gain;
      const clamped = Math.max(-1, Math.min(1, raw));
      const intSample = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
      view.setInt16(offset, Math.round(intSample), true);
      offset += 2;
    }
  }

  return new Blob([wavBuffer], { type: 'audio/wav' });
}

export function sanitizeDownloadFilename(name: string, ext = 'wav'): string {
  const clean = name
    .replace(/[^\p{L}\p{N}\s_-]+/gu, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 64);
  return `${clean || 'PrismaTune_Tono'}.${ext}`;
}
