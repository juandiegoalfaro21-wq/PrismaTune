import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Request, Response } from 'express';

const MAX_UPLOAD_BYTES = 150 * 1024 * 1024; // 150 MB max per audio file
const MAX_CONCURRENT_JOBS = 3;
const PROBE_TIMEOUT_MS = 15_000;
const TRANSCODE_TIMEOUT_MS = 90_000;
const COVER_TIMEOUT_MS = 10_000;

let activeJobs = 0;

interface ProbedAudioMetadata {
  title?: string;
  artist?: string;
  album?: string;
  albumArtist?: string;
  genre?: string;
  composer?: string;
  duration?: number;
  codec?: string;
  sampleRate?: number;
  channels?: number;
  hasAudio: boolean;
  hasCover: boolean;
}

function sanitizeExtension(rawName: string): string {
  const base = path.basename(rawName || 'audio.bin');
  const idx = base.lastIndexOf('.');
  if (idx === -1 || idx === base.length - 1) return '';
  const ext = base.slice(idx + 1).toLowerCase().replace(/[^a-z0-9+]/g, '');
  return ext.slice(0, 10);
}

async function unlinkSafe(filePath: string): Promise<void> {
  try {
    await fs.promises.unlink(filePath);
  } catch {
    // Ignore missing temp files
  }
}

function runCommandWithTimeout(
  cmd: string,
  args: string[],
  timeoutMs: number,
  onCancelRegister?: (killFn: () => void) => void
): Promise<{ code: number | null; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });

    let stdout = '';
    let stderr = '';
    let settled = false;

    const killChild = () => {
      if (!settled) {
        try {
          child.kill('SIGKILL');
        } catch {
          // Already dead
        }
      }
    };
    onCancelRegister?.(killChild);

    const timer = setTimeout(() => {
      killChild();
      if (!settled) {
        settled = true;
        resolve({ code: null, stdout, stderr: 'TIMEOUT' });
      }
    }, timeoutMs);

    child.stdout.on('data', (chunk: Buffer) => {
      if (stdout.length < 512_000) stdout += chunk.toString('utf8');
    });
    child.stderr.on('data', (chunk: Buffer) => {
      if (stderr.length < 128_000) stderr += chunk.toString('utf8');
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        resolve({ code: -1, stdout, stderr: err.message });
      }
    });

    child.on('close', (code) => {
      clearTimeout(timer);
      if (!settled) {
        settled = true;
        resolve({ code, stdout, stderr });
      }
    });
  });
}

function pickTag(tags: Record<string, string> | undefined, keys: string[]): string | undefined {
  if (!tags) return undefined;
  const lowerMap = new Map<string, string>();
  for (const [k, v] of Object.entries(tags)) {
    if (typeof v === 'string' && v.trim()) {
      lowerMap.set(k.toLowerCase(), v.trim());
    }
  }
  for (const k of keys) {
    const found = lowerMap.get(k.toLowerCase());
    if (found) return found;
  }
  return undefined;
}

async function probeAudioFile(inputPath: string): Promise<ProbedAudioMetadata> {
  const res = await runCommandWithTimeout(
    'ffprobe',
    [
      '-v', 'error',
      '-print_format', 'json',
      '-show_format',
      '-show_streams',
      inputPath,
    ],
    PROBE_TIMEOUT_MS
  );

  if (res.code !== 0 || !res.stdout.trim()) {
    return { hasAudio: false, hasCover: false };
  }

  try {
    const parsed = JSON.parse(res.stdout) as {
      format?: { duration?: string; tags?: Record<string, string> };
      streams?: Array<{
        codec_type?: string;
        codec_name?: string;
        sample_rate?: string;
        channels?: number;
        disposition?: { attached_pic?: number };
        tags?: Record<string, string>;
      }>;
    };

    const streams = Array.isArray(parsed.streams) ? parsed.streams : [];
    const audioStream = streams.find((s) => s.codec_type === 'audio');
    if (!audioStream) {
      return { hasAudio: false, hasCover: false };
    }

    const hasCover = streams.some(
      (s) => s.codec_type === 'video' && (s.disposition?.attached_pic === 1 || streams.length > 1)
    );

    const mergedTags: Record<string, string> = {
      ...(audioStream.tags || {}),
      ...(parsed.format?.tags || {}),
    };

    const durRaw = Number(parsed.format?.duration);
    const duration = Number.isFinite(durRaw) && durRaw > 0 ? Math.round(durRaw) : undefined;
    const sampleRateNum = Number(audioStream.sample_rate);

    return {
      title: pickTag(mergedTags, ['title', 'nam']),
      artist: pickTag(mergedTags, ['artist', 'album_artist', 'performer', 'author']),
      album: pickTag(mergedTags, ['album']),
      albumArtist: pickTag(mergedTags, ['album_artist', 'albumartist']),
      genre: pickTag(mergedTags, ['genre']),
      composer: pickTag(mergedTags, ['composer']),
      duration,
      codec: audioStream.codec_name,
      sampleRate: Number.isFinite(sampleRateNum) ? sampleRateNum : undefined,
      channels: audioStream.channels,
      hasAudio: true,
      hasCover,
    };
  } catch {
    return { hasAudio: false, hasCover: false };
  }
}

async function extractEmbeddedCoverDataUrl(inputPath: string, coverOutPath: string): Promise<string | undefined> {
  const res = await runCommandWithTimeout(
    'ffmpeg',
    [
      '-y',
      '-v', 'error',
      '-i', inputPath,
      '-an',
      '-map', '0:v:0',
      '-frames:v', '1',
      '-vf', "scale='min(640,iw)':-2",
      '-q:v', '4',
      coverOutPath,
    ],
    COVER_TIMEOUT_MS
  );
  if (res.code !== 0) return undefined;
  try {
    const stat = await fs.promises.stat(coverOutPath);
    if (stat.size <= 32 || stat.size > 1_200_000) return undefined;
    const buf = await fs.promises.readFile(coverOutPath);
    return `data:image/jpeg;base64,${buf.toString('base64')}`;
  } catch {
    return undefined;
  }
}

function writeRequestToTempFile(req: Request, destPath: string): Promise<{ bytes: number; tooLarge: boolean }> {
  return new Promise((resolve, reject) => {
    const ws = fs.createWriteStream(destPath);
    let bytes = 0;
    let tooLarge = false;
    let done = false;

    const finish = (err?: Error) => {
      if (done) return;
      done = true;
      if (err) {
        ws.destroy();
        reject(err);
      } else {
        resolve({ bytes, tooLarge });
      }
    };

    req.on('data', (chunk: Buffer) => {
      if (tooLarge) return;
      bytes += chunk.length;
      if (bytes > MAX_UPLOAD_BYTES) {
        tooLarge = true;
        ws.destroy();
        req.pause();
        finish();
        return;
      }
      if (!ws.write(chunk)) {
        req.pause();
        ws.once('drain', () => {
          if (!tooLarge) req.resume();
        });
      }
    });

    req.on('end', () => {
      if (tooLarge) return;
      ws.end(() => finish());
    });

    req.on('error', (err) => finish(err));
    ws.on('error', (err) => finish(err));
  });
}

function safeDecodeURIComponent(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export async function handleAudioTranscodeRequest(req: Request, res: Response): Promise<void> {
  if (activeJobs >= MAX_CONCURRENT_JOBS) {
    res.status(429).json({
      error: 'El conversor universal está procesando otros archivos. Intenta en unos segundos.',
    });
    return;
  }

  const rawNameHeader = req.headers['x-audio-filename'];
  const rawName = (
    typeof rawNameHeader === 'string'
      ? safeDecodeURIComponent(rawNameHeader.slice(0, 2048))
      : typeof req.query['name'] === 'string'
        ? safeDecodeURIComponent(req.query['name'].slice(0, 1024))
        : 'audio'
  ).slice(0, 512);
  const ext = sanitizeExtension(rawName);
  const jobId = crypto.randomBytes(12).toString('hex');
  const tmpDir = os.tmpdir();
  const inputPath = path.join(tmpDir, `pt-in-${jobId}${ext ? `.${ext}` : ''}`);
  const outputPath = path.join(tmpDir, `pt-out-${jobId}.mp3`);
  const coverPath = path.join(tmpDir, `pt-cov-${jobId}.jpg`);

  let killActiveProcess: (() => void) | null = null;
  let clientClosed = false;

  const onClose = () => {
    if (!res.writableEnded) {
      clientClosed = true;
      killActiveProcess?.();
    }
  };
  res.on('close', onClose);

  activeJobs++;
  try {
    const written = await writeRequestToTempFile(req, inputPath);
    if (written.tooLarge) {
      res.status(413).json({
        error: 'El archivo supera el límite de 150 MB para conversión universal.',
      });
      return;
    }
    if (written.bytes === 0) {
      res.status(400).json({ error: 'El archivo de audio está vacío.' });
      return;
    }
    if (clientClosed) return;

    const probed = await probeAudioFile(inputPath);
    if (!probed.hasAudio) {
      // Some tracker/raw formats (like .mod/.xm/.it/.s3m/.spc) might still be decodable directly by ffmpeg
      // even if ffprobe returns limited info, so we attempt transcode carefully if extension looks valid.
      const trackerOrExotic =
        /^(mod|xm|it|s3m|mtm|umx|ptm|med|mmd|mmd0|mmd1|mmd2|mmd3|669|far|stm|okt|ult|ams|dbm|digi|dsm|gdm|imf|j2b|mdl|mo3|mptm|mt2|psm|s3z|xmz|itz|mdz|s3r|stx|wow|dmn|ice|sfx|pt3|stc|vtx|ym|nsf|nsfe|gbs|vgm|vgz|spc|hes|ay|sap|gym|kss|sid|psid|rsid|psf|minipsf|gsf|usf|snsf|nds|brstm|bcstm|bfstm|dsp|adx|ahx|hca|acb|wem|bnk|fsb|xwb|xsb|dsf|dff|dsd|wv|wvc|ape|mac|tta|tak|shn|mpc|mp\+|mpp|ra|rm|ram|rmj|amr|awb|au|snd|voc|gsm|qcp|qcelp|oma|aa|aax|aa3|at3|at9|act|dss|ds2|vox|dvf|msv|pcm|raw|w64|rf64)$/.test(
          ext
        );
      if (!trackerOrExotic) {
        res.status(415).json({
          error: `No se detectó una pista de audio decodificable en "${path.basename(rawName)}".`,
        });
        return;
      }
    }

    const targetSampleRate =
      probed.sampleRate && (probed.sampleRate === 44100 || probed.sampleRate === 48000)
        ? String(probed.sampleRate)
        : '44100';

    const ffmpegArgs = [
      '-y',
      '-v', 'error',
      '-analyzeduration', '20M',
      '-probesize', '20M',
      '-i', inputPath,
      '-vn',
      '-map', '0:a:0',
      '-ac', '2',
      '-ar', targetSampleRate,
      '-c:a', 'libmp3lame',
      '-q:a', '2',
      '-id3v2_version', '3',
      '-write_xing', '1',
      outputPath,
    ];

    const transcodeRes = await runCommandWithTimeout(
      'ffmpeg',
      ffmpegArgs,
      TRANSCODE_TIMEOUT_MS,
      (killFn) => {
        killActiveProcess = killFn;
      }
    );

    if (clientClosed) return;

    if (transcodeRes.code !== 0) {
      res.status(415).json({
        error: `Este archivo (${ext ? ext.toUpperCase() : 'desconocido'}) no pudo decodificarse.`,
      });
      return;
    }

    const outStat = await fs.promises.stat(outputPath);
    if (outStat.size === 0) {
      res.status(500).json({ error: 'La conversión universal produjo un archivo vacío.' });
      return;
    }

    // Re-probe duration from converted MP3 if original container lacked duration
    let finalDuration = probed.duration;
    if (!finalDuration) {
      const outProbe = await probeAudioFile(outputPath);
      finalDuration = outProbe.duration;
    }

    let coverDataUrl: string | undefined;
    if (probed.hasCover) {
      coverDataUrl = await extractEmbeddedCoverDataUrl(inputPath, coverPath);
    }

    // Encode metadata safely in base64 JSON header (ASCII-safe)
    const metaPayload = {
      title: probed.title,
      artist: probed.artist,
      album: probed.album,
      albumArtist: probed.albumArtist,
      genre: probed.genre,
      composer: probed.composer,
      duration: finalDuration,
      codec: probed.codec,
      coverDataUrl,
    };

    const encodedMeta = Buffer.from(JSON.stringify(metaPayload), 'utf8').toString('base64');

    res.status(200);
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', String(outStat.size));
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-PrismaTune-Meta', encodedMeta);
    res.setHeader('X-PrismaTune-Original-Codec', probed.codec || ext || 'audio');

    await new Promise<void>((resolve) => {
      const rs = fs.createReadStream(outputPath);
      rs.on('error', () => {
        if (!res.headersSent) res.status(500).end();
        else res.end();
        resolve();
      });
      rs.on('end', () => resolve());
      res.on('close', () => {
        rs.destroy();
        resolve();
      });
      rs.pipe(res);
    });
  } catch {
    if (!res.headersSent && !clientClosed) {
      res.status(500).json({ error: 'Error interno al convertir el archivo de audio.' });
    }
  } finally {
    res.off('close', onClose);
    killActiveProcess = null;
    activeJobs = Math.max(0, activeJobs - 1);
    await Promise.all([
      unlinkSafe(inputPath),
      unlinkSafe(outputPath),
      unlinkSafe(coverPath),
    ]);
  }
}
