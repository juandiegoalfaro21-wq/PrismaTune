/**
 * Registro centralizado de TODOS los formatos de música y audio compatibles en PrismaTune.
 * Incluye formatos nativos de navegador (MP3, WAV, FLAC, M4A, OGG, OPUS, WebM, etc.)
 * y formatos adicionales decodificados automáticamente mediante el motor universal
 * del servidor (FFmpeg) o el sintetizador MIDI integrado.
 */

export const ALL_AUDIO_EXTENSIONS: readonly string[] = [
  // Populares / con pérdida / voz
  'mp3', 'mp2', 'mp1', 'mpa', 'mpega',
  'aac', 'adts', 'm4a', 'm4b', 'm4p', 'm4r', 'mp4',
  'ogg', 'oga', 'ogx', 'ogv', 'ogm', 'opus', 'spx',
  'wma', 'asf',
  'webm', 'weba',
  '3gp', '3g2', '3gpp', '3gpp2', 'amr', 'awb',
  'ac3', 'eac3', 'ec3', 'dts', 'dtshd', 'dtsma', 'mlp', 'thd', 'truehd',
  'mpc', 'mp+', 'mpp',
  'ra', 'rm', 'ram', 'rmj', 'rmvb', 'rv',
  'gsm', 'qcp', 'qcelp', 'oma', 'aa', 'aax', 'aa3', 'at3', 'at9', 'atrac', 'act', 'dss', 'ds2',
  'vox', 'dvf', 'msv', 'sil', 'sln', 'alaw', 'ulaw', 'mulaw', 'g722', 'g723', 'g726', 'g729', 'ilbc', 'evrc',

  // Sin pérdida / Hi-Res / estudio / raw PCM
  'flac', 'fla',
  'wav', 'wave', 'bwf', 'rf64', 'w64',
  'aiff', 'aif', 'aifc', 'caf',
  'alac',
  'ape', 'mac',
  'wv', 'wvc',
  'tta', 'tak', 'ofr', 'ofs', 'shn', 'als', 'la', 'pac',
  'dsf', 'dff', 'dsd',
  'au', 'snd', 'voc', 'svx', 'iff', '8svx', '16sv', 'paf', 'sf', 'ircam', 'nist', 'sd2',
  'mat', 'mat4', 'mat5', 'htk', 'avr', 'xi', 'wve', 'sds', 'pvf',
  'pcm', 'raw', 'cdda', 'cda', 'f32', 'f64', 's16', 's24', 's32',

  // Contenedores multimedia con pista de audio
  'mka', 'mkv', 'mov', 'avi', 'wmv', 'm4v', 'f4a', 'f4b', 'f4v',
  'mpg', 'mpeg', 'mpv', 'm2ts', 'mts', 'm2t', 'ts', 'vob', 'flv', 'nut', 'mxf', 'divx',

  // Tracker / Chiptune / Videojuegos (libopenmpt / libgme / ffmpeg)
  'mod', 'xm', 'it', 's3m', 'mtm', 'umx', 'ptm', 'med', 'mmd', 'mmd0', 'mmd1', 'mmd2', 'mmd3',
  '669', 'far', 'stm', 'okt', 'ult', 'ams', 'dbm', 'digi', 'dsm', 'gdm', 'imf', 'j2b', 'mdl',
  'mo3', 'mptm', 'mt2', 'psm', 's3z', 'xmz', 'itz', 'mdz', 's3r', 'stx', 'wow', 'dmn', 'ice',
  'sfx', 'pt3', 'stc', 'vtx', 'ym',
  'nsf', 'nsfe', 'gbs', 'vgm', 'vgz', 'spc', 'hes', 'ay', 'sap', 'gym', 'kss',
  'sid', 'psid', 'rsid', 'psf', 'minipsf', 'gsf', 'usf', 'snsf', 'nds',
  'brstm', 'bcstm', 'bfstm', 'dsp', 'adx', 'ahx', 'hca', 'acb', 'wem', 'bnk', 'fsb', 'xwb', 'xsb',

  // MIDI / Secuenciadores (sintetizador Web Audio integrado)
  'mid', 'midi', 'kar', 'rmi', 'smf', 'xmf', 'mxmf', 'rtx', 'ota', 'imy', 'rtttl',
];

const EXTENSION_SET = new Set(ALL_AUDIO_EXTENSIONS);

export const MIDI_EXTENSIONS = new Set([
  'mid', 'midi', 'kar', 'rmi', 'smf', 'xmf', 'mxmf',
]);

export const SUPPORTED_AUDIO_EXTENSIONS_RE = new RegExp(
  `\\.(${ALL_AUDIO_EXTENSIONS.map((ext) => ext.replace(/\+/g, '\\+')).join('|')})$`,
  'i'
);

export const AUDIO_FILE_ACCEPT = [
  'audio/*',
  'video/*',
  ...ALL_AUDIO_EXTENSIONS.map((ext) => `.${ext}`),
].join(',');

export const MIME_BY_EXT: Record<string, string> = {
  mp3: 'audio/mpeg',
  mp2: 'audio/mpeg',
  mp1: 'audio/mpeg',
  mpa: 'audio/mpeg',
  mpega: 'audio/mpeg',
  m4a: 'audio/mp4',
  m4b: 'audio/mp4',
  m4p: 'audio/mp4',
  m4r: 'audio/mp4',
  mp4: 'audio/mp4',
  alac: 'audio/mp4',
  aac: 'audio/aac',
  adts: 'audio/aac',
  flac: 'audio/flac',
  fla: 'audio/flac',
  wav: 'audio/wav',
  wave: 'audio/wav',
  bwf: 'audio/wav',
  rf64: 'audio/wav',
  w64: 'audio/x-w64',
  aiff: 'audio/aiff',
  aif: 'audio/aiff',
  aifc: 'audio/aiff',
  caf: 'audio/x-caf',
  ogg: 'audio/ogg',
  oga: 'audio/ogg',
  ogx: 'audio/ogg',
  opus: 'audio/opus',
  spx: 'audio/ogg',
  wma: 'audio/x-ms-wma',
  asf: 'audio/x-ms-asf',
  webm: 'audio/webm',
  weba: 'audio/webm',
  '3gp': 'audio/3gpp',
  '3g2': 'audio/3gpp2',
  '3gpp': 'audio/3gpp',
  amr: 'audio/amr',
  awb: 'audio/amr-wb',
  ac3: 'audio/ac3',
  eac3: 'audio/eac3',
  ec3: 'audio/eac3',
  dts: 'audio/vnd.dts',
  dtshd: 'audio/vnd.dts.hd',
  ape: 'audio/x-ape',
  mac: 'audio/x-ape',
  wv: 'audio/x-wavpack',
  wvc: 'audio/x-wavpack',
  mpc: 'audio/x-musepack',
  'mp+': 'audio/x-musepack',
  mpp: 'audio/x-musepack',
  tta: 'audio/x-tta',
  tak: 'audio/x-tak',
  shn: 'audio/x-shorten',
  dsf: 'audio/x-dsf',
  dff: 'audio/x-dff',
  dsd: 'audio/x-dsd',
  mka: 'audio/x-matroska',
  mkv: 'video/x-matroska',
  mov: 'video/quicktime',
  avi: 'video/x-msvideo',
  au: 'audio/basic',
  snd: 'audio/basic',
  voc: 'audio/x-voc',
  ra: 'audio/vnd.rn-realaudio',
  rm: 'application/vnd.rn-realmedia',
  gsm: 'audio/x-gsm',
  qcp: 'audio/qcelp',
  mid: 'audio/midi',
  midi: 'audio/midi',
  kar: 'audio/midi',
  rmi: 'audio/midi',
  smf: 'audio/midi',
  mod: 'audio/x-mod',
  xm: 'audio/x-xm',
  it: 'audio/x-it',
  s3m: 'audio/x-s3m',
};

/**
 * Formatos que frecuentemente fallan en el <audio> nativo de Chrome/Firefox/Android
 * o necesitan decodificación universal garantizada aunque `canPlayType` devuelva "maybe".
 */
const ALWAYS_TRANSCODE_EXTS = new Set([
  'wma', 'asf', 'ape', 'mac', 'wv', 'wvc', 'mpc', 'mp+', 'mpp',
  'tta', 'tak', 'ofr', 'ofs', 'shn', 'als', 'la', 'pac',
  'dsf', 'dff', 'dsd',
  'ac3', 'eac3', 'ec3', 'dts', 'dtshd', 'dtsma', 'mlp', 'thd', 'truehd',
  'amr', 'awb', 'spx', 'gsm', 'qcp', 'qcelp', 'ra', 'rm', 'ram', 'rmj', 'rmvb', 'rv',
  'oma', 'aa', 'aax', 'aa3', 'at3', 'at9', 'atrac', 'sil', 'sln', 'alaw', 'ulaw', 'mulaw',
  'g722', 'g723', 'g726', 'g729', 'ilbc', 'evrc',
  'au', 'snd', 'voc', 'svx', 'iff', '8svx', '16sv', 'w64', 'rf64', 'paf', 'sf', 'ircam', 'nist', 'sd2',
  'mat', 'mat4', 'mat5', 'htk', 'avr', 'xi', 'wve', 'sds', 'pvf',
  'pcm', 'raw', 'cdda', 'cda', 'f32', 'f64', 's16', 's24', 's32',
  'mka', 'mkv', 'avi', 'wmv', 'm4v', 'ogv', 'ogm', 'f4a', 'f4b', 'f4v',
  'mpg', 'mpeg', 'mpv', 'm2ts', 'mts', 'm2t', 'ts', 'vob', 'flv', 'nut', 'mxf', 'divx',
  'act', 'dss', 'ds2', 'vox', 'dvf', 'msv', 'mp1', 'mp2', 'mpa', 'mpega', '3gpp2',
  // Tracker, Chiptune & Game Audio
  'mod', 'xm', 'it', 's3m', 'mtm', 'umx', 'ptm', 'med', 'mmd', 'mmd0', 'mmd1', 'mmd2', 'mmd3',
  '669', 'far', 'stm', 'okt', 'ult', 'ams', 'dbm', 'digi', 'dsm', 'gdm', 'imf', 'j2b', 'mdl',
  'mo3', 'mptm', 'mt2', 'psm', 's3z', 'xmz', 'itz', 'mdz', 's3r', 'stx', 'wow', 'dmn', 'ice',
  'sfx', 'pt3', 'stc', 'vtx', 'ym',
  'nsf', 'nsfe', 'gbs', 'vgm', 'vgz', 'spc', 'hes', 'ay', 'sap', 'gym', 'kss',
  'sid', 'psid', 'rsid', 'psf', 'minipsf', 'gsf', 'usf', 'snsf', 'nds',
  'brstm', 'bcstm', 'bfstm', 'dsp', 'adx', 'ahx', 'hca', 'acb', 'wem', 'bnk', 'fsb', 'xwb', 'xsb',
  // Ringtone / legacy synth
  'rtx', 'ota', 'imy', 'rtttl',
]);

export function getAudioExtension(fileName?: string): string {
  if (!fileName) return '';
  const idx = fileName.lastIndexOf('.');
  if (idx === -1 || idx === fileName.length - 1) return '';
  return fileName.slice(idx + 1).toLowerCase().trim();
}

export function isMidiFile(fileName?: string, mimeType?: string): boolean {
  const ext = getAudioExtension(fileName);
  if (ext && MIDI_EXTENSIONS.has(ext)) return true;
  if (mimeType && /midi/i.test(mimeType)) return true;
  return false;
}

export function isKnownAudioExtension(fileName?: string): boolean {
  const ext = getAudioExtension(fileName);
  return Boolean(ext && EXTENSION_SET.has(ext));
}

export function isRealAudioFile(file: File): boolean {
  if (file.size === 0) return false;
  if (file.type) {
    const t = file.type.toLowerCase();
    if (
      t.startsWith('audio/') ||
      t === 'application/ogg' ||
      t === 'application/x-ogg' ||
      t === 'application/x-flac' ||
      t === 'application/x-midi'
    ) {
      return true;
    }
    // Contenedores de video/multimedia que el usuario importa como pista de música
    if (
      (t.startsWith('video/') && isKnownAudioExtension(file.name)) ||
      t === 'application/vnd.rn-realmedia'
    ) {
      return true;
    }
  }
  return isKnownAudioExtension(file.name);
}

export function inferAudioMimeTypeFromName(fileName?: string, rawType?: string): string {
  const ext = getAudioExtension(fileName);
  if (ext && MIME_BY_EXT[ext]) {
    if (
      rawType &&
      rawType.startsWith('audio/') &&
      rawType !== 'audio/x-wav' &&
      rawType !== 'audio/wave' &&
      rawType !== 'audio/mp3' &&
      rawType !== 'audio/x-m4a' &&
      rawType !== 'audio/x-aac' &&
      rawType !== 'audio/x-ogg' &&
      rawType !== 'audio/x-flac'
    ) {
      return rawType;
    }
    return MIME_BY_EXT[ext];
  }
  if (rawType) {
    const lower = rawType.toLowerCase();
    if (lower === 'application/ogg' || lower === 'application/x-ogg') return 'audio/ogg';
    if (lower === 'application/x-flac') return 'audio/flac';
    if (lower === 'application/x-midi') return 'audio/midi';
    if (lower === 'video/mp4') return 'audio/mp4';
    if (lower === 'audio/x-wav' || lower === 'audio/wave') return 'audio/wav';
    if (lower === 'audio/mp3') return 'audio/mpeg';
    if (lower.startsWith('audio/')) return lower;
  }
  return 'audio/mpeg';
}

export function getAudioFormatLabel(fileName?: string, mimeType?: string): string {
  const ext = getAudioExtension(fileName);
  if (ext) return ext.toUpperCase();
  if (mimeType) {
    const part = mimeType.split('/')[1]?.replace(/^x-/, '').split(';')[0];
    if (part) {
      if (part === 'mpeg') return 'MP3';
      if (part === 'mp4') return 'M4A';
      return part.toUpperCase();
    }
  }
  return 'AUDIO';
}

/**
 * Determina si el navegador actual puede reproducir de forma confiable este formato
 * directamente sin necesitar transcodificación universal.
 */
export function needsUniversalTranscode(fileName?: string, mimeType?: string): boolean {
  const ext = getAudioExtension(fileName);
  if (ext && MIDI_EXTENSIONS.has(ext)) return false; // Se sintetiza en cliente con Web Audio
  if (ext && ALWAYS_TRANSCODE_EXTS.has(ext)) return true;

  if (typeof document === 'undefined') return false;
  const probe = document.createElement('audio');
  if (!probe.canPlayType) return false;

  const resolvedMime = inferAudioMimeTypeFromName(fileName, mimeType);

  // ALAC / AIFF / CAF dependen totalmente de Safari/macOS; Chrome/Firefox/Android necesitan conversión
  if (ext === 'alac' || ext === 'aiff' || ext === 'aif' || ext === 'aifc' || ext === 'caf') {
    const check = probe.canPlayType(resolvedMime);
    return check !== 'probably';
  }

  // Para formatos estándar como mp3, wav, flac, ogg, opus, m4a, aac, webm:
  // si canPlayType dice '' (no soportado), convertir automáticamente.
  const canPlay = probe.canPlayType(resolvedMime);
  if (canPlay === '') {
    // Doble verificación para variantes comunes
    if (ext === 'm4a' || ext === 'm4b' || ext === 'm4r' || ext === 'mp4') {
      return probe.canPlayType('audio/mp4; codecs="mp4a.40.2"') === '';
    }
    if (ext === 'ogg' || ext === 'oga') {
      return (
        probe.canPlayType('audio/ogg; codecs="vorbis"') === '' &&
        probe.canPlayType('audio/ogg; codecs="opus"') === ''
      );
    }
    if (ext === 'opus') {
      return (
        probe.canPlayType('audio/ogg; codecs="opus"') === '' &&
        probe.canPlayType('audio/webm; codecs="opus"') === ''
      );
    }
    if (ext === 'flac' || ext === 'fla') {
      return probe.canPlayType('audio/flac') === '' && probe.canPlayType('audio/ogg; codecs="flac"') === '';
    }
    return true;
  }

  return false;
}
