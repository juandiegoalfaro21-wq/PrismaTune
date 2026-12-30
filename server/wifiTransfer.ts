import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Express, Request, Response } from 'express';

const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'wifi-transfer');
const MAX_FILE_BYTES = 150 * 1024 * 1024; // 150 MB

export interface WifiInboxItem {
  id: string;
  originalName: string;
  safeName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: number;
}

const inboxMeta = new Map<string, WifiInboxItem>();

function ensureUploadDir() {
  if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  }
}

function sanitizeFilename(raw: string): string {
  const base = path.basename(raw || 'audio.mp3');
  const cleaned = base
    .replace(/[^\w.\-\s()áéíóúÁÉÍÓÚñÑüÜ]+/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 140);
  return cleaned || `audio-${Date.now()}.mp3`;
}

function getLocalLanIps(): string[] {
  const nets = os.networkInterfaces();
  const ips: string[] = [];
  for (const name of Object.keys(nets)) {
    const entries = nets[name] || [];
    for (const entry of entries) {
      if (entry.family === 'IPv4' && !entry.internal && entry.address) {
        ips.push(entry.address);
      }
    }
  }
  return Array.from(new Set(ips));
}

function renderUploadPageHtml(): string {
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>PrismaTune · Enviar Música por Wi-Fi</title>
  <style>
    * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
    body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 20px; background: radial-gradient(circle at 20% 20%, #5b1831 0%, #12121b 55%, #07070c 100%); color: #fff; }
    .card { width: 100%; max-width: 460px; padding: 28px; border-radius: 28px; background: rgba(255,255,255,0.09); border: 1px solid rgba(255,255,255,0.22); backdrop-filter: blur(22px); box-shadow: 0 24px 60px rgba(0,0,0,0.55); }
    h1 { margin: 0 0 6px; font-size: 22px; }
    p { margin: 0 0 18px; font-size: 13px; color: rgba(255,255,255,0.75); line-height: 1.45; }
    .drop { display: block; width: 100%; padding: 28px 16px; text-align: center; border-radius: 20px; border: 2px dashed rgba(255,255,255,0.32); background: rgba(0,0,0,0.28); cursor: pointer; font-size: 14px; font-weight: 600; }
    input[type="file"] { display: none; }
    button { width: 100%; margin-top: 14px; padding: 13px 16px; border: 0; border-radius: 999px; background: linear-gradient(135deg,#f43f5e,#e11d48); color: #fff; font-weight: 700; font-size: 14px; cursor: pointer; }
    button:disabled { opacity: 0.45; cursor: not-allowed; }
    .list { margin-top: 16px; font-size: 12px; color: rgba(255,255,255,0.85); }
    .item { padding: 8px 12px; border-radius: 12px; background: rgba(255,255,255,0.07); margin-bottom: 6px; display: flex; justify-content: space-between; gap: 10px; }
    .ok { color: #6ee7b7; font-weight: 600; }
    .err { color: #fda4af; font-weight: 600; }
  </style>
</head>
<body>
  <div class="card">
    <h1>PrismaTune Wi-Fi Transfer</h1>
    <p>Envía archivos de música reales (MP3, WAV, FLAC, M4A, OGG, etc.) desde tu computadora o celular directamente a la bandeja de PrismaTune.</p>
    <label class="drop">
      <span id="dropText">Toca aquí para elegir canciones</span>
      <input id="fileInput" type="file" accept="audio/*,.mp3,.wav,.flac,.m4a,.aac,.ogg,.opus,.wma,.aiff,.mid,.midi" multiple />
    </label>
    <button id="uploadBtn" disabled>Subir a PrismaTune</button>
    <div id="status" class="list"></div>
  </div>
  <script>
    const input = document.getElementById('fileInput');
    const dropText = document.getElementById('dropText');
    const btn = document.getElementById('uploadBtn');
    const status = document.getElementById('status');
    input.addEventListener('change', () => {
      const files = Array.from(input.files || []);
      dropText.textContent = files.length ? files.length + ' archivo(s) listos' : 'Toca aquí para elegir canciones';
      btn.disabled = files.length === 0;
    });
    btn.addEventListener('click', async () => {
      const files = Array.from(input.files || []);
      if (!files.length) return;
      btn.disabled = true;
      status.innerHTML = '';
      for (const f of files) {
        const row = document.createElement('div');
        row.className = 'item';
        const name = document.createElement('span');
        name.textContent = f.name;
        const state = document.createElement('span');
        state.textContent = 'Subiendo…';
        row.appendChild(name);
        row.appendChild(state);
        status.appendChild(row);
        try {
          const resp = await fetch('/api/wifi-transfer/upload', {
            method: 'POST',
            headers: {
              'x-file-name': encodeURIComponent(f.name),
              'content-type': f.type || 'application/octet-stream',
            },
            body: f,
          });
          if (resp.ok) {
            state.textContent = 'Enviado ✓';
            state.className = 'ok';
          } else {
            state.textContent = 'Error';
            state.className = 'err';
          }
        } catch {
          state.textContent = 'Sin conexión';
          state.className = 'err';
        }
      }
      btn.disabled = false;
      input.value = '';
      dropText.textContent = 'Enviar más canciones';
    });
  </script>
</body>
</html>`;
}

export function registerWifiTransferRoutes(app: Express) {
  ensureUploadDir();

  app.get('/wifi-upload', (_req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(renderUploadPageHtml());
  });

  app.get('/api/wifi-transfer/info', (req: Request, res: Response) => {
    const port = Number(process.env['PORT'] || 3000);
    const ips = getLocalLanIps();
    const hostHeader = req.headers.host || `localhost:${port}`;
    const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : req.protocol || 'http';
    const currentOriginUrl = `${proto}://${hostHeader}/wifi-upload`;
    res.json({
      lanUrls: ips.map((ip) => `http://${ip}:${port}/wifi-upload`),
      currentOriginUrl,
      inboxCount: inboxMeta.size,
      maxFileMB: Math.round(MAX_FILE_BYTES / (1024 * 1024)),
    });
  });

  app.get('/api/wifi-transfer/inbox', (_req: Request, res: Response) => {
    const items = Array.from(inboxMeta.values()).sort((a, b) => b.uploadedAt - a.uploadedAt);
    res.json({ items });
  });

  app.post('/api/wifi-transfer/upload', (req: Request, res: Response) => {
    ensureUploadDir();
    const rawHeader = req.headers['x-file-name'];
    let originalName = 'audio.mp3';
    if (typeof rawHeader === 'string' && rawHeader.trim()) {
      try {
        originalName = decodeURIComponent(rawHeader.trim());
      } catch {
        originalName = rawHeader.trim();
      }
    }
    const safeName = sanitizeFilename(originalName);
    const id = crypto.randomUUID();
    const diskPath = path.join(UPLOAD_DIR, `${id}-${safeName}`);
    const rawMime = typeof req.headers['content-type'] === 'string' ? req.headers['content-type'].split(';')[0].trim().toLowerCase() : '';
    const mimeType =
      rawMime.startsWith('audio/') || rawMime === 'application/octet-stream' || rawMime === 'video/mp4'
        ? rawMime
        : 'application/octet-stream';

    let totalBytes = 0;
    let aborted = false;
    const writeStream = fs.createWriteStream(diskPath);

    req.on('data', (chunk: Buffer) => {
      if (aborted) return;
      totalBytes += chunk.length;
      if (totalBytes > MAX_FILE_BYTES) {
        aborted = true;
        writeStream.destroy();
        fs.rm(diskPath, { force: true }, () => {});
        res.status(413).json({ error: 'Archivo demasiado grande (máx 150 MB).' });
        return;
      }
      writeStream.write(chunk);
    });

    req.on('end', () => {
      if (aborted) return;
      writeStream.end(() => {
        if (totalBytes === 0) {
          fs.rm(diskPath, { force: true }, () => {});
          res.status(400).json({ error: 'Archivo vacío.' });
          return;
        }
        const entry: WifiInboxItem = {
          id,
          originalName,
          safeName,
          mimeType,
          sizeBytes: totalBytes,
          uploadedAt: Date.now(),
        };
        inboxMeta.set(id, entry);
        res.status(201).json({ ok: true, item: entry });
      });
    });

    req.on('error', () => {
      if (aborted) return;
      aborted = true;
      writeStream.destroy();
      fs.rm(diskPath, { force: true }, () => {});
      res.status(500).json({ error: 'Error al recibir el archivo.' });
    });
  });

  app.get('/api/wifi-transfer/file/:id', (req: Request, res: Response) => {
    const id = req.params.id;
    const item = inboxMeta.get(id);
    if (!item) {
      res.status(404).json({ error: 'Archivo no encontrado.' });
      return;
    }
    const diskPath = path.join(UPLOAD_DIR, `${item.id}-${item.safeName}`);
    if (!fs.existsSync(diskPath)) {
      inboxMeta.delete(id);
      res.status(404).json({ error: 'El archivo ya no está en el servidor.' });
      return;
    }
    const safeMime = item.mimeType.startsWith('audio/') || item.mimeType === 'video/mp4' ? item.mimeType : 'application/octet-stream';
    res.setHeader('Content-Type', safeMime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', 'attachment');
    res.setHeader('Content-Length', String(item.sizeBytes));
    fs.createReadStream(diskPath).pipe(res);
  });

  app.delete('/api/wifi-transfer/file/:id', (req: Request, res: Response) => {
    const id = req.params.id;
    const item = inboxMeta.get(id);
    if (item) {
      const diskPath = path.join(UPLOAD_DIR, `${item.id}-${item.safeName}`);
      fs.rm(diskPath, { force: true }, () => {});
      inboxMeta.delete(id);
    }
    res.json({ ok: true });
  });
}
