import { LyricLine } from '../types/prismatune';

const LRC_TIMESTAMP_RE = /\[(\d{1,3}):(\d{2})(?:[.,](\d{1,3}))?\]/g;

export interface ParsedLyrics {
  lines: LyricLine[];
  isSynced: boolean;
}

export function parseLrcText(raw: string): ParsedLyrics {
  if (!raw || !raw.trim()) {
    return { lines: [], isSynced: false };
  }

  const normalized = raw.replace(/\r\n?/g, '\n');
  const rawLines = normalized.split('\n');
  const synced: LyricLine[] = [];
  let offsetSec = 0;

  for (const line of rawLines) {
    const offsetMatch = line.match(/^\[offset:\s*([+-]?\d+)\s*\]$/i);
    if (offsetMatch) {
      offsetSec = Number(offsetMatch[1]) / 1000;
      continue;
    }

    // Ignore metadata tags like [ar:Artist], [ti:Title], [al:Album]
    if (/^\[(ar|ti|al|au|by|re|ve|length):/i.test(line.trim())) {
      continue;
    }

    LRC_TIMESTAMP_RE.lastIndex = 0;
    const matches = Array.from(line.matchAll(LRC_TIMESTAMP_RE));
    if (matches.length === 0) continue;

    const text = line.replace(LRC_TIMESTAMP_RE, '').trim();
    for (const m of matches) {
      const mins = Number(m[1]);
      const secs = Number(m[2]);
      const fracRaw = m[3] || '0';
      const frac = Number(fracRaw) / Math.pow(10, fracRaw.length);
      const timeSec = Math.max(0, mins * 60 + secs + frac + offsetSec);
      synced.push({ timeSec, text: text || '♪' });
    }
  }

  if (synced.length > 0) {
    synced.sort((a, b) => a.timeSec - b.timeSec);
    return { lines: synced, isSynced: true };
  }

  // Plain untimed lyrics fallback
  const plain: LyricLine[] = rawLines
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((text, idx) => ({ timeSec: idx * -1 - 1, text }));

  return { lines: plain, isSynced: false };
}

export function findActiveLyricIndex(lines: LyricLine[], currentTimeSec: number, isSynced: boolean): number {
  if (!isSynced || lines.length === 0) return -1;
  let activeIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].timeSec <= currentTimeSec + 0.15) {
      activeIdx = i;
    } else {
      break;
    }
  }
  return activeIdx;
}

export function formatLrcTimestamp(sec: number): string {
  const safe = Math.max(0, Number.isFinite(sec) ? sec : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
