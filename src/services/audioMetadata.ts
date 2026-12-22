export interface ExtractedAudioMetadata {
  title: string;
  artist: string;
  album: string;
  albumArtist?: string;
  genre?: string;
  composer?: string;
  duration: number;
  coverUrl?: string;
  hasEmbeddedCover: boolean;
}

function cleanFileName(name: string): string {
  return name.replace(/\.[^/.]+$/, '').trim() || 'Archivo de audio';
}

function decodeLatin1(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

function decodeId3Text(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';
  const encoding = bytes[0];
  const payload = bytes.slice(1);
  try {
    if (encoding === 0) {
      return new TextDecoder('iso-8859-1').decode(payload).replace(/\0+$/g, '').trim();
    }
    if (encoding === 1) {
      // UTF-16 with BOM
      if (payload.length >= 2 && payload[0] === 0xff && payload[1] === 0xfe) {
        return new TextDecoder('utf-16le').decode(payload.slice(2)).replace(/\0+$/g, '').trim();
      }
      if (payload.length >= 2 && payload[0] === 0xfe && payload[1] === 0xff) {
        return new TextDecoder('utf-16be').decode(payload.slice(2)).replace(/\0+$/g, '').trim();
      }
      return new TextDecoder('utf-16le').decode(payload).replace(/\0+$/g, '').trim();
    }
    if (encoding === 2) {
      return new TextDecoder('utf-16be').decode(payload).replace(/\0+$/g, '').trim();
    }
    if (encoding === 3) {
      return new TextDecoder('utf-8').decode(payload).replace(/\0+$/g, '').trim();
    }
  } catch {
    // fallback below
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes).replace(/\0+$/g, '').trim();
}

function bytesToDataUrl(bytes: Uint8Array, mimeType: string): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode.apply(null, Array.from(chunk));
  }
  const safeMime = mimeType && mimeType.startsWith('image/') ? mimeType : 'image/jpeg';
  return `data:${safeMime};base64,${btoa(binary)}`;
}

function detectImageMime(bytes: Uint8Array, declaredMime?: string): string {
  if (bytes.length >= 4) {
    if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
      return 'image/png';
    }
    if (bytes[0] === 0xff && bytes[1] === 0xd8) {
      return 'image/jpeg';
    }
    if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46) {
      return 'image/webp';
    }
  }
  if (declaredMime && declaredMime.startsWith('image/')) return declaredMime;
  return 'image/jpeg';
}

function readSynchsafe(b: Uint8Array, offset: number): number {
  return (
    ((b[offset] & 0x7f) << 21) |
    ((b[offset + 1] & 0x7f) << 14) |
    ((b[offset + 2] & 0x7f) << 7) |
    (b[offset + 3] & 0x7f)
  );
}

function readUint32BE(b: Uint8Array, offset: number): number {
  return (
    ((b[offset] << 24) >>> 0) +
    ((b[offset + 1] << 16) >>> 0) +
    ((b[offset + 2] << 8) >>> 0) +
    (b[offset + 3] >>> 0)
  );
}

function readUint24BE(b: Uint8Array, offset: number): number {
  return (b[offset] << 16) | (b[offset + 1] << 8) | b[offset + 2];
}

function parseAPIC(data: Uint8Array, isV22: boolean): string | undefined {
  if (data.length < 6) return undefined;
  const encoding = data[0];
  let pos = 1;
  let mime = 'image/jpeg';

  if (isV22) {
    const fmt = decodeLatin1(data.slice(pos, pos + 3)).toLowerCase();
    mime = fmt === 'png' ? 'image/png' : 'image/jpeg';
    pos += 3;
  } else {
    let end = pos;
    while (end < data.length && data[end] !== 0) end++;
    mime = decodeLatin1(data.slice(pos, end)).trim() || 'image/jpeg';
    pos = end + 1;
  }

  if (pos >= data.length) return undefined;
  // skip picture type byte
  pos += 1;

  // skip description (null-terminated, 2 bytes null if UTF-16)
  if (encoding === 1 || encoding === 2) {
    while (pos + 1 < data.length && !(data[pos] === 0 && data[pos + 1] === 0)) {
      pos += 2;
    }
    pos += 2;
  } else {
    while (pos < data.length && data[pos] !== 0) pos++;
    pos += 1;
  }

  if (pos >= data.length) return undefined;
  const imgBytes = data.slice(pos);
  if (imgBytes.length < 16) return undefined;
  return bytesToDataUrl(imgBytes, detectImageMime(imgBytes, mime));
}

function parseID3v2(buf: Uint8Array): Partial<ExtractedAudioMetadata> {
  if (buf.length < 10 || buf[0] !== 0x49 || buf[1] !== 0x44 || buf[2] !== 0x33) {
    return {};
  }
  const version = buf[3];
  const flags = buf[5];
  const tagSize = readSynchsafe(buf, 6);
  const tagEnd = Math.min(buf.length, 10 + tagSize);

  let pos = 10;
  // Extended header in v2.3/v2.4
  if ((flags & 0x40) !== 0 && pos + 4 <= tagEnd) {
    const extSize = version === 4 ? readSynchsafe(buf, pos) : readUint32BE(buf, pos) + 4;
    pos += Math.max(4, extSize);
  }

  const result: Partial<ExtractedAudioMetadata> = {};
  const isV22 = version === 2;

  while (pos < tagEnd) {
    if (isV22) {
      if (pos + 6 > tagEnd) break;
      const frameId = decodeLatin1(buf.slice(pos, pos + 3));
      if (frameId === '\0\0\0' || !/^[A-Z0-9]{3}$/.test(frameId)) break;
      const frameSize = readUint24BE(buf, pos + 3);
      pos += 6;
      if (frameSize <= 0 || pos + frameSize > tagEnd) break;
      const frameData = buf.slice(pos, pos + frameSize);
      pos += frameSize;

      if (frameId === 'TT2' && !result.title) result.title = decodeId3Text(frameData);
      else if (frameId === 'TP1' && !result.artist) result.artist = decodeId3Text(frameData);
      else if (frameId === 'TP2' && !result.albumArtist) result.albumArtist = decodeId3Text(frameData);
      else if (frameId === 'TAL' && !result.album) result.album = decodeId3Text(frameData);
      else if (frameId === 'TCO' && !result.genre) result.genre = decodeId3Text(frameData);
      else if (frameId === 'TCM' && !result.composer) result.composer = decodeId3Text(frameData);
      else if (frameId === 'PIC' && !result.coverUrl) {
        result.coverUrl = parseAPIC(frameData, true);
      }
    } else {
      if (pos + 10 > tagEnd) break;
      const frameId = decodeLatin1(buf.slice(pos, pos + 4));
      if (frameId === '\0\0\0\0' || !/^[A-Z0-9]{4}$/.test(frameId)) break;
      const frameSize =
        version === 4 ? readSynchsafe(buf, pos + 4) : readUint32BE(buf, pos + 4);
      pos += 10;
      if (frameSize <= 0 || pos + frameSize > tagEnd) break;
      const frameData = buf.slice(pos, pos + frameSize);
      pos += frameSize;

      if (frameId === 'TIT2' && !result.title) result.title = decodeId3Text(frameData);
      else if (frameId === 'TPE1' && !result.artist) result.artist = decodeId3Text(frameData);
      else if (frameId === 'TPE2' && !result.albumArtist) result.albumArtist = decodeId3Text(frameData);
      else if (frameId === 'TALB' && !result.album) result.album = decodeId3Text(frameData);
      else if (frameId === 'TCON' && !result.genre) result.genre = decodeId3Text(frameData);
      else if (frameId === 'TCOM' && !result.composer) result.composer = decodeId3Text(frameData);
      else if (frameId === 'APIC' && !result.coverUrl) {
        result.coverUrl = parseAPIC(frameData, false);
      }
    }
  }

  return result;
}

function parseID3v1(buf: Uint8Array): Partial<ExtractedAudioMetadata> {
  if (buf.length < 128) return {};
  const start = buf.length - 128;
  if (buf[start] !== 0x54 || buf[start + 1] !== 0x41 || buf[start + 2] !== 0x47) {
    return {};
  }
  const decoder = new TextDecoder('iso-8859-1');
  const title = decoder.decode(buf.slice(start + 3, start + 33)).replace(/\0+$/g, '').trim();
  const artist = decoder.decode(buf.slice(start + 33, start + 63)).replace(/\0+$/g, '').trim();
  const album = decoder.decode(buf.slice(start + 63, start + 93)).replace(/\0+$/g, '').trim();
  return { title, artist, album };
}

function parseFLAC(buf: Uint8Array): Partial<ExtractedAudioMetadata> {
  if (
    buf.length < 8 ||
    buf[0] !== 0x66 ||
    buf[1] !== 0x4c ||
    buf[2] !== 0x61 ||
    buf[3] !== 0x43
  ) {
    return {};
  }

  const result: Partial<ExtractedAudioMetadata> = {};
  let pos = 4;
  let isLast = false;

  while (!isLast && pos + 4 <= buf.length) {
    const header = buf[pos];
    isLast = (header & 0x80) !== 0;
    const blockType = header & 0x7f;
    const len = readUint24BE(buf, pos + 1);
    pos += 4;
    if (pos + len > buf.length) break;
    const block = buf.slice(pos, pos + len);
    pos += len;

    // VORBIS_COMMENT (4)
    if (blockType === 4 && block.length >= 8) {
      const view = new DataView(block.buffer, block.byteOffset, block.byteLength);
      let p = 0;
      const vendorLen = view.getUint32(p, true);
      p += 4 + vendorLen;
      if (p + 4 <= block.length) {
        const count = view.getUint32(p, true);
        p += 4;
        const utf8 = new TextDecoder('utf-8');
        for (let i = 0; i < count && p + 4 <= block.length; i++) {
          const itemLen = view.getUint32(p, true);
          p += 4;
          if (p + itemLen > block.length) break;
          const entry = utf8.decode(block.slice(p, p + itemLen));
          p += itemLen;
          const eqIdx = entry.indexOf('=');
          if (eqIdx > 0) {
            const key = entry.slice(0, eqIdx).toUpperCase();
            const val = entry.slice(eqIdx + 1).trim();
            if (key === 'TITLE' && !result.title) result.title = val;
            else if (key === 'ARTIST' && !result.artist) result.artist = val;
            else if (key === 'ALBUMARTIST' && !result.albumArtist) result.albumArtist = val;
            else if (key === 'ALBUM' && !result.album) result.album = val;
            else if (key === 'GENRE' && !result.genre) result.genre = val;
            else if (key === 'COMPOSER' && !result.composer) result.composer = val;
          }
        }
      }
    }

    // PICTURE (6)
    if (blockType === 6 && block.length >= 32 && !result.coverUrl) {
      const view = new DataView(block.buffer, block.byteOffset, block.byteLength);
      let p = 4; // skip picture type
      const mimeLen = view.getUint32(p, false);
      p += 4;
      const mime = decodeLatin1(block.slice(p, p + mimeLen));
      p += mimeLen;
      if (p + 4 <= block.length) {
        const descLen = view.getUint32(p, false);
        p += 4 + descLen + 16; // skip width, height, depth, colors
        if (p + 4 <= block.length) {
          const imgLen = view.getUint32(p, false);
          p += 4;
          if (p + imgLen <= block.length && imgLen > 16) {
            const imgBytes = block.slice(p, p + imgLen);
            result.coverUrl = bytesToDataUrl(imgBytes, detectImageMime(imgBytes, mime));
          }
        }
      }
    }
  }

  return result;
}

function parseMP4Atoms(
  buf: Uint8Array,
  start: number,
  end: number,
  result: Partial<ExtractedAudioMetadata>
) {
  const containers = new Set(['moov', 'udta', 'meta', 'ilst']);
  let pos = start;

  while (pos + 8 <= end) {
    let size = readUint32BE(buf, pos);
    const name = decodeLatin1(buf.slice(pos + 4, pos + 8));
    if (size === 0) size = end - pos;
    if (size < 8 || pos + size > end) break;

    const payloadStart = name === 'meta' ? pos + 12 : pos + 8;
    const atomEnd = pos + size;

    if (containers.has(name) && payloadStart < atomEnd) {
      parseMP4Atoms(buf, payloadStart, atomEnd, result);
    } else if (
      name === '©nam' ||
      name === '©ART' ||
      name === 'aART' ||
      name === '©alb' ||
      name === '©gen' ||
      name === '©wrt' ||
      name === 'covr'
    ) {
      // Look inside child 'data' atom
      let cPos = pos + 8;
      while (cPos + 16 <= atomEnd) {
        const cSize = readUint32BE(buf, cPos);
        const cName = decodeLatin1(buf.slice(cPos + 4, cPos + 8));
        if (cSize < 16 || cPos + cSize > atomEnd) break;
        if (cName === 'data') {
          const dataPayload = buf.slice(cPos + 16, cPos + cSize);
          if (name === 'covr' && !result.coverUrl && dataPayload.length > 16) {
            result.coverUrl = bytesToDataUrl(dataPayload, detectImageMime(dataPayload));
          } else {
            const text = new TextDecoder('utf-8').decode(dataPayload).trim();
            if (name === '©nam' && !result.title) result.title = text;
            else if (name === '©ART' && !result.artist) result.artist = text;
            else if (name === 'aART' && !result.albumArtist) result.albumArtist = text;
            else if (name === '©alb' && !result.album) result.album = text;
            else if (name === '©gen' && !result.genre) result.genre = text;
            else if (name === '©wrt' && !result.composer) result.composer = text;
          }
        }
        cPos += cSize;
      }
    }

    pos += size;
  }
}

function parseMP4(buf: Uint8Array): Partial<ExtractedAudioMetadata> {
  if (buf.length < 12 || decodeLatin1(buf.slice(4, 8)) !== 'ftyp') return {};
  const result: Partial<ExtractedAudioMetadata> = {};
  parseMP4Atoms(buf, 0, buf.length, result);
  return result;
}

function readRealDuration(file: Blob): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    audio.preload = 'metadata';
    let settled = false;

    const finish = (dur: number) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      audio.onloadedmetadata = null;
      audio.onerror = null;
      try {
        audio.removeAttribute('src');
        audio.load();
      } catch {
        // Ignorar
      }
      URL.revokeObjectURL(url);
      resolve(dur);
    };

    const timer = window.setTimeout(() => finish(0), 3500);
    audio.onloadedmetadata = () => {
      const dur = Number.isFinite(audio.duration) ? Math.round(audio.duration) : 0;
      finish(dur);
    };
    audio.onerror = () => finish(0);
    audio.src = url;
  });
}

export async function extractRealAudioMetadata(
  file: Blob,
  fallbackFolderName: string,
  folderCoverUrl?: string,
  explicitFileName?: string
): Promise<ExtractedAudioMetadata> {
  const fileName = explicitFileName || (file as File).name || 'Audio';
  const durationPromise = readRealDuration(file);
  let parsed: Partial<ExtractedAudioMetadata> = {};

  try {
    // Read up to first 6 MB (enough for ID3v2 / FLAC / MP4 moov headers + cover art)
    const headSize = Math.min(file.size, 6 * 1024 * 1024);
    const headBuf = new Uint8Array(await file.slice(0, headSize).arrayBuffer());

    const id3v2 = parseID3v2(headBuf);
    const flac = parseFLAC(headBuf);
    const mp4 = parseMP4(headBuf);

    parsed = {
      title: id3v2.title || flac.title || mp4.title,
      artist: id3v2.artist || flac.artist || mp4.artist,
      albumArtist: id3v2.albumArtist || flac.albumArtist || mp4.albumArtist,
      album: id3v2.album || flac.album || mp4.album,
      genre: id3v2.genre || flac.genre || mp4.genre,
      composer: id3v2.composer || flac.composer || mp4.composer,
      coverUrl: id3v2.coverUrl || flac.coverUrl || mp4.coverUrl,
    };

    // Fallback to ID3v1 at file tail if needed
    if ((!parsed.title || !parsed.artist) && file.size >= 128) {
      const tailBuf = new Uint8Array(
        await file.slice(file.size - 128, file.size).arrayBuffer()
      );
      const id3v1 = parseID3v1(tailBuf);
      parsed.title = parsed.title || id3v1.title;
      parsed.artist = parsed.artist || id3v1.artist;
      parsed.album = parsed.album || id3v1.album;
    }
  } catch {
    // Ignore binary parse issues and fall back to real filename
  }

  const duration = await durationPromise;
  const realCover = parsed.coverUrl || folderCoverUrl;

  return {
    title: parsed.title?.trim() || cleanFileName(fileName),
    artist: parsed.artist?.trim() || 'Artista desconocido',
    albumArtist: parsed.albumArtist?.trim() || undefined,
    album: parsed.album?.trim() || fallbackFolderName || 'Álbum desconocido',
    genre: parsed.genre?.trim() || undefined,
    composer: parsed.composer?.trim() || undefined,
    duration,
    coverUrl: realCover,
    hasEmbeddedCover: Boolean(parsed.coverUrl),
  };
}
