import { EQConfig, Track } from '../types/prismatune';
import { audioCache, inferAudioMimeTypeFromName } from './audioCache';
import { recoverTrackBlobFromFolderHandle } from './localLibraryScanner';
import { DEFAULT_EQ, mediaDB } from './storage';
import { ensurePlayableAudioBlob } from './universalAudioDecoder';

export interface AudioEngineState {
  track: Track | null;
  isPlaying: boolean;
  isLoading: boolean;
  error: string | null;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  eq: EQConfig;
}

function describeMediaError(mediaErr: MediaError | null, trackTitle: string): string {
  if (!mediaErr) {
    return `No se pudo reproducir "${trackTitle}". Puedes cambiar a otra canción.`;
  }
  switch (mediaErr.code) {
    case MediaError.MEDIA_ERR_NETWORK:
      return `Error de lectura al cargar "${trackTitle}". Verifica el archivo e intenta con otro.`;
    case MediaError.MEDIA_ERR_DECODE:
      return `El archivo "${trackTitle}" está dañado o su códec no se pudo decodificar.`;
    case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
      return `Formato o códec no compatible para "${trackTitle}". Puedes reproducir otra pista.`;
    case MediaError.MEDIA_ERR_ABORTED:
      return `La carga de "${trackTitle}" se interrumpió. Toca de nuevo o elige otra canción.`;
    default:
      return `No se pudo reproducir "${trackTitle}". Prueba con otro archivo.`;
  }
}

/**
 * Motor de audio 100% real de PrismaTune:
 * - Libera completamente cada HTMLAudioElement, MediaElementAudioSourceNode y Blob URL anterior antes de cargar el siguiente.
 * - Usa secuencia de carga (loadSeq) para cancelar cambios rápidos sin bloqueos ni carreras.
 * - Captura errores de decodificación/formato sin bloquear futuras reproducciones.
 */
class PrismaTuneAudioEngine {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private preampGain: GainNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];

  private dryGain: GainNode | null = null;
  private spatialHighPass: BiquadFilterNode | null = null;
  private spatialDelayL: DelayNode | null = null;
  private spatialDelayR: DelayNode | null = null;
  private spatialPanL: StereoPannerNode | null = null;
  private spatialPanR: StereoPannerNode | null = null;
  private spatialWetGain: GainNode | null = null;

  private audioEl: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private cleanupAudioListeners: (() => void) | null = null;

  private loadSeq = 0;
  private activeTrack: Track | null = null;
  private isPlaying = false;
  private isLoading = false;
  private hasStartedPlayback = false;
  private wantAutoPlayWhileLoading = false;
  private error: string | null = null;
  private currentTime = 0;
  private duration = 0;
  private volume = 0.85;
  private muted = false;
  private eqConfig: EQConfig = { ...DEFAULT_EQ };
  private sinkId = '';

  private listeners = new Set<() => void>();
  private onEndedCallback: (() => void) | null = null;
  private attemptedTranscodeIds = new Set<string>();

  private stopExternalAudio() {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('prismatune:stop-external-audio', { detail: { source: 'local' } })
      );
    }
  }

  private getCleanMasterLevel(): number {
    if (this.muted || this.volume <= 0) return 0;
    // De 0..100% escala lineal limpia sin saturación; de 100..125% refuerzo suave protegido por limitador
    return this.volume <= 1 ? this.volume : Math.min(1.12, 1 + (this.volume - 1) * 0.45);
  }

  private applyInternalGain() {
    const cleanLevel = this.getCleanMasterLevel();
    if (this.mediaSource && this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(cleanLevel, now, 0.02);
      if (this.audioEl) {
        this.audioEl.volume = 1;
      }
    } else if (this.audioEl) {
      this.audioEl.volume = Math.max(0, Math.min(1, this.muted ? 0 : this.volume));
    }
  }

  private applyEQNodes() {
    if (!this.ctx || this.eqFilters.length === 0) return;
    const now = this.ctx.currentTime;

    this.eqFilters.forEach((filter, idx) => {
      filter.gain.cancelScheduledValues(now);
      filter.gain.setTargetAtTime(this.eqConfig.bands[idx] ?? 0, now, 0.035);
    });

    if (this.preampGain) {
      // Compensación automática de headroom cuando las bandas superan 0 dB para evitar recorte digital
      const maxPositiveBand = Math.max(0, ...this.eqConfig.bands);
      const autoHeadroomDb = maxPositiveBand > 0 ? -Math.min(4.5, maxPositiveBand * 0.35) : 0;
      const safePreampDb = Math.max(-12, Math.min(3, this.eqConfig.preampDb)) + autoHeadroomDb;
      const linearPreamp = Math.pow(10, safePreampDb / 20);
      this.preampGain.gain.cancelScheduledValues(now);
      this.preampGain.gain.setTargetAtTime(linearPreamp, now, 0.035);
    }

    if (this.spatialWetGain && this.dryGain) {
      const depth = Math.max(0, Math.min(1, this.eqConfig.spatialDepth));
      const wet = this.eqConfig.spatial3D ? 0.14 * depth : 0;
      const dry = this.eqConfig.spatial3D ? 1 - wet * 0.45 : 1;
      this.spatialWetGain.gain.cancelScheduledValues(now);
      this.dryGain.gain.cancelScheduledValues(now);
      this.spatialWetGain.gain.setTargetAtTime(wet, now, 0.04);
      this.dryGain.gain.setTargetAtTime(dry, now, 0.04);
    }
  }

  private ensureContext(): boolean {
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return false;

        try {
          this.ctx = new AudioCtx({ latencyHint: 'playback' });
        } catch {
          this.ctx = new AudioCtx();
        }

        this.preampGain = this.ctx.createGain();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.getCleanMasterLevel();

        // Limitador transparente de seguridad para impedir saturación o recorte digital
        this.limiter = this.ctx.createDynamicsCompressor();
        this.limiter.threshold.value = -1.5;
        this.limiter.knee.value = 6;
        this.limiter.ratio.value = 12;
        this.limiter.attack.value = 0.002;
        this.limiter.release.value = 0.12;

        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 64;
        this.analyser.smoothingTimeConstant = 0.78;

        const freqs = [60, 230, 910, 3600, 14000];
        this.eqFilters = freqs.map((f, idx) => {
          const filter = this.ctx!.createBiquadFilter();
          filter.type = idx === 0 ? 'lowshelf' : idx === freqs.length - 1 ? 'highshelf' : 'peaking';
          filter.frequency.value = f;
          filter.Q.value = 1.05;
          return filter;
        });

        this.preampGain.connect(this.eqFilters[0]);
        for (let i = 0; i < this.eqFilters.length - 1; i++) {
          this.eqFilters[i].connect(this.eqFilters[i + 1]);
        }

        const eqOut = this.eqFilters[this.eqFilters.length - 1];
        this.dryGain = this.ctx.createGain();
        this.spatialWetGain = this.ctx.createGain();

        // Filtro paso-alto antes de la rama espacial para evitar interferencia de fase en graves/medios-bajos
        this.spatialHighPass = this.ctx.createBiquadFilter();
        this.spatialHighPass.type = 'highpass';
        this.spatialHighPass.frequency.value = 340;
        this.spatialHighPass.Q.value = 0.7;

        this.spatialDelayL = this.ctx.createDelay(0.1);
        this.spatialDelayL.delayTime.value = 0.011;
        this.spatialDelayR = this.ctx.createDelay(0.1);
        this.spatialDelayR.delayTime.value = 0.017;

        this.spatialPanL = this.ctx.createStereoPanner();
        this.spatialPanL.pan.value = -0.65;
        this.spatialPanR = this.ctx.createStereoPanner();
        this.spatialPanR.pan.value = 0.65;

        eqOut.connect(this.dryGain);
        this.dryGain.connect(this.masterGain);

        eqOut.connect(this.spatialHighPass);
        this.spatialHighPass.connect(this.spatialDelayL);
        this.spatialHighPass.connect(this.spatialDelayR);
        this.spatialDelayL.connect(this.spatialPanL);
        this.spatialDelayR.connect(this.spatialPanR);
        this.spatialPanL.connect(this.spatialWetGain);
        this.spatialPanR.connect(this.spatialWetGain);
        this.spatialWetGain.connect(this.masterGain);

        this.masterGain.connect(this.limiter);
        this.limiter.connect(this.analyser);
        this.analyser.connect(this.ctx.destination);

        if (this.sinkId) {
          const ctxWithSink = this.ctx as AudioContext & {
            setSinkId?: (id: string) => Promise<void>;
          };
          if (typeof ctxWithSink.setSinkId === 'function') {
            ctxWithSink.setSinkId(this.sinkId).catch(() => {});
          }
        }

        this.applyEQNodes();
      }
      return true;
    } catch {
      return false;
    }
  }

  private async resumeContextIfNeeded() {
    if (this.ctx && this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        // Ignorar si aún no hay gesto del usuario
      }
    }
  }

  /**
   * Libera el reproductor HTMLAudioElement, los listeners y el nodo MediaElementAudioSourceNode anterior
   * limpiando también cualquier cola residual en los nodos de efecto SIN revocar audioCache.
   */
  private releaseCurrentMedia() {
    if (this.cleanupAudioListeners) {
      this.cleanupAudioListeners();
      this.cleanupAudioListeners = null;
    }

    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setValueAtTime(0, now);
      if (this.spatialWetGain) {
        this.spatialWetGain.gain.cancelScheduledValues(now);
        this.spatialWetGain.gain.setValueAtTime(0, now);
      }
    }

    if (this.mediaSource) {
      try {
        this.mediaSource.disconnect();
      } catch {
        // Ya desconectado
      }
      this.mediaSource = null;
    }

    if (this.audioEl) {
      try {
        this.audioEl.pause();
        this.audioEl.srcObject = null;
        this.audioEl.removeAttribute('src');
        this.audioEl.load();
      } catch {
        // Ignorar errores al liberar elemento previo
      }
      this.audioEl = null;
    }
  }

  private createBoundAudioElement(seq: number, track: Track): HTMLAudioElement {
    const el = new Audio();
    el.preload = 'auto';
    el.volume = 1;

    const onTimeUpdate = () => {
      if (seq !== this.loadSeq) return;
      if (Number.isFinite(el.duration) && el.duration > 0) {
        this.duration = el.duration;
      }
      // Solo actualizar la barra de progreso cuando la canción realmente empezó a sonar
      if (this.hasStartedPlayback && !this.isLoading) {
        this.currentTime = el.currentTime || 0;
      }
      this.emit();
    };

    const onLoadedMetadata = () => {
      if (seq !== this.loadSeq) return;
      if (Number.isFinite(el.duration) && el.duration > 0) {
        this.duration = el.duration;
      }
      this.emit();
    };

    const onPlaying = () => {
      if (seq !== this.loadSeq) return;
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      this.applyInternalGain();
      this.hasStartedPlayback = true;
      this.isPlaying = true;
      this.isLoading = false;
      this.wantAutoPlayWhileLoading = false;
      this.error = null;
      this.updateMediaSessionState('playing');
      this.emit();
    };

    const onPause = () => {
      if (seq !== this.loadSeq) return;
      if (!el.ended) {
        this.isPlaying = false;
        this.updateMediaSessionState('paused');
        this.emit();
      }
    };

    const onEnded = () => {
      if (seq !== this.loadSeq) return;
      this.isPlaying = false;
      this.updateMediaSessionState('none');
      this.emit();
      this.onEndedCallback?.();
    };

    const onError = () => {
      if (seq !== this.loadSeq) return;
      // Si el usuario no está cargando nada o se limpió src intencionalmente, ignorar
      if (!el.getAttribute('src')) return;
      const errCode = el.error?.code;
      const canRescue =
        (errCode === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED ||
          errCode === MediaError.MEDIA_ERR_DECODE) &&
        !this.attemptedTranscodeIds.has(track.id);
      if (canRescue) {
        void this.tryRescueWithUniversalTranscode(seq, track, el.error);
        return;
      }
      this.isPlaying = false;
      this.isLoading = false;
      this.error = describeMediaError(el.error, track.title);
      this.updateMediaSessionState('none');
      this.emit();
    };

    el.addEventListener('timeupdate', onTimeUpdate);
    el.addEventListener('loadedmetadata', onLoadedMetadata);
    el.addEventListener('playing', onPlaying);
    el.addEventListener('pause', onPause);
    el.addEventListener('ended', onEnded);
    el.addEventListener('error', onError);

    this.cleanupAudioListeners = () => {
      el.removeEventListener('timeupdate', onTimeUpdate);
      el.removeEventListener('loadedmetadata', onLoadedMetadata);
      el.removeEventListener('playing', onPlaying);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('error', onError);
    };

    return el;
  }

  private updateMediaSessionMetadata(track: Track | null) {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      if (!track) {
        navigator.mediaSession.metadata = null;
        return;
      }
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.title,
        artist: track.artist,
        album: track.album,
        artwork: track.coverUrl ? [{ src: track.coverUrl }] : [],
      });
    } catch {
      // Ignorar si MediaMetadata no está disponible
    }
  }

  private updateMediaSessionState(state: MediaSessionPlaybackState) {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.playbackState = state;
    } catch {
      // Ignorar
    }
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  setOnEnded(cb: () => void) {
    this.onEndedCallback = cb;
  }

  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  getState(): AudioEngineState {
    return {
      track: this.activeTrack,
      isPlaying: this.isPlaying,
      isLoading: this.isLoading,
      error: this.error,
      currentTime: this.currentTime,
      duration: this.duration,
      volume: this.volume,
      muted: this.muted,
      eq: this.eqConfig,
    };
  }

  clearError() {
    if (this.error !== null) {
      this.error = null;
      this.emit();
    }
  }

  getFrequencyData(target: Uint8Array<ArrayBuffer>): boolean {
    if (this.analyser && this.isPlaying && !this.muted) {
      this.analyser.getByteFrequencyData(target);
      return true;
    }
    return false;
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1.25, vol));
    if (this.volume > 0 && this.muted) {
      this.muted = false;
    }
    this.applyInternalGain();
    this.emit();
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    this.applyInternalGain();
    this.emit();
  }

  applyEQConfig(eq: EQConfig) {
    this.eqConfig = {
      ...eq,
      bands: [...eq.bands] as [number, number, number, number, number],
    };
    this.applyEQNodes();
    this.emit();
  }

  async setOutputSinkId(sinkId: string): Promise<{ ok: boolean; error?: string }> {
    this.sinkId = sinkId;
    try {
      if (this.ctx) {
        const ctxWithSink = this.ctx as AudioContext & {
          setSinkId?: (id: string) => Promise<void>;
        };
        if (typeof ctxWithSink.setSinkId === 'function') {
          await ctxWithSink.setSinkId(sinkId);
          return { ok: true };
        }
      }
      if (this.audioEl) {
        const elWithSink = this.audioEl as HTMLAudioElement & {
          setSinkId?: (id: string) => Promise<void>;
        };
        if (typeof elWithSink.setSinkId === 'function') {
          await elWithSink.setSinkId(sinkId);
          return { ok: true };
        }
      }
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: `No se pudo cambiar la salida de audio: ${(err as Error).message}`,
      };
    }
  }

  playWheelTick(enabled: boolean) {
    if (!enabled || this.muted) return;
    try {
      if (!this.ensureContext() || !this.ctx) return;
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1180, now);
      osc.frequency.exponentialRampToValueAtTime(380, now + 0.018);
      const tickAmp = Math.max(0.01, Math.min(0.08, 0.05 * this.volume));
      gain.gain.setValueAtTime(tickAmp, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.02);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.022);
    } catch {
      // Ignorar antes de la primera interacción
    }
  }

  clearTrack() {
    this.loadSeq++;
    this.releaseCurrentMedia();
    this.activeTrack = null;
    this.isPlaying = false;
    this.isLoading = false;
    this.hasStartedPlayback = false;
    this.wantAutoPlayWhileLoading = false;
    this.error = null;
    this.currentTime = 0;
    this.duration = 0;
    this.updateMediaSessionMetadata(null);
    this.updateMediaSessionState('none');
    this.emit();
  }

  async loadTrack(track: Track | null, autoPlay = false) {
    if (!track) {
      this.clearTrack();
      return;
    }

    const seq = ++this.loadSeq;
    this.hasStartedPlayback = false;
    this.wantAutoPlayWhileLoading = autoPlay;

    if (autoPlay) {
      this.stopExternalAudio();
      if (this.ensureContext() && this.ctx?.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    // 1. Liberar de inmediato la pista y recursos anteriores
    this.releaseCurrentMedia();
    this.activeTrack = track;
    this.isPlaying = false;
    this.isLoading = true;
    this.error = null;
    this.currentTime = 0;
    this.duration = track.duration || 0;
    this.updateMediaSessionMetadata(track);
    this.emit();

    // 2. Resolver fuente real del archivo asociado a la canción:
    //    (a) Caché persistente en memoria (ObjectURL ya vivo, cambio instantáneo entre canciones)
    //    (b) Blob real guardado en IndexedDB -> registrar en caché sin revocar
    //    (c) Handle de carpeta guardado -> solicitar permiso automático si hace falta y leer el File real
    //    (d) URL nativa (Android Capacitor)
    let mediaSrc: string | null = audioCache.getUrl(track.id);

    if (!mediaSrc && track.aliasIds?.length) {
      for (const aliasId of track.aliasIds) {
        const aliasBlob = audioCache.getBlob(aliasId);
        if (aliasBlob && aliasBlob.size > 0) {
          const playableType =
            aliasBlob.type && /^audio\/(mpeg|wav|mp4|webm|ogg|flac|aac)$/i.test(aliasBlob.type)
              ? aliasBlob.type
              : inferAudioMimeTypeFromName(
                  track.fileName || track.title,
                  aliasBlob.type || track.mimeType
                );
          mediaSrc = audioCache.set(track.id, aliasBlob, track.fileName || track.title, playableType).url;
          break;
        }
      }
    }

    if (!mediaSrc) {
      let rawBlob: Blob | null = null;
      let recoveredFromAliasOrSize = false;
      try {
        rawBlob = await mediaDB.getAudioBlob(track.id);
      } catch {
        rawBlob = null;
      }

      if (!rawBlob && track.aliasIds?.length) {
        for (const aliasId of track.aliasIds) {
          try {
            const candidate = await mediaDB.getAudioBlob(aliasId);
            if (candidate && candidate.size > 0) {
              rawBlob = candidate;
              recoveredFromAliasOrSize = true;
              break;
            }
          } catch {
            // Try next alias ID
          }
        }
      }

      if (!rawBlob && track.fileSize && track.fileSize > 0) {
        try {
          const sizeMatch = await mediaDB.findAudioBlobBySize(track.fileSize);
          if (sizeMatch && sizeMatch.size > 0) {
            rawBlob = sizeMatch;
            recoveredFromAliasOrSize = true;
          }
        } catch {
          // Ignore cursor errors
        }
      }

      if (seq !== this.loadSeq) return;

      if (rawBlob && rawBlob.size > 0) {
        const playableType =
          rawBlob.type && /^audio\/(mpeg|wav|mp4|webm|ogg|flac|aac)$/i.test(rawBlob.type)
            ? rawBlob.type
            : inferAudioMimeTypeFromName(
                track.fileName || track.title,
                rawBlob.type || track.mimeType
              );
        const cached = audioCache.set(track.id, rawBlob, track.fileName || track.title, playableType);
        mediaSrc = cached.url;
        if (recoveredFromAliasOrSize) {
          void mediaDB.saveAudioBlob(track.id, cached.blob).catch(() => {});
        }
      }
    }

    if (!mediaSrc) {
      const recovered = await recoverTrackBlobFromFolderHandle(track, autoPlay);
      if (seq !== this.loadSeq) return;
      if (recovered?.url) {
        mediaSrc = recovered.url;
      }
    }

    if (!mediaSrc && track.nativeUrl) {
      mediaSrc = track.nativeUrl;
    }

    if (!mediaSrc) {
      this.isLoading = false;
      // Al restaurar silenciosamente al abrir la app (autoPlay=false), no mostrar error prematuro;
      // al pulsar Play (autoPlay=true), informar solo si realmente no fue posible leer ni recuperar el archivo.
      this.error = autoPlay
        ? `No se encontró el archivo "${track.title}". Si moviste la carpeta, vuelve a cargarla en Música Local.`
        : null;
      this.emit();
      return;
    }

    // 3. Crear elemento de audio limpio y conectarlo al grafo de Web Audio (EQ 3D + Ganancia interna)
    const el = this.createBoundAudioElement(seq, track);
    this.audioEl = el;

    const hasWebAudio = this.ensureContext();
    if (hasWebAudio && this.ctx && this.preampGain) {
      try {
        this.mediaSource = this.ctx.createMediaElementSource(el);
        this.mediaSource.connect(this.preampGain);
      } catch {
        this.mediaSource = null;
      }
    }

    el.src = mediaSrc;
    el.load();

    this.applyInternalGain();
    this.applyEQNodes();

    if (!this.wantAutoPlayWhileLoading) {
      if (seq === this.loadSeq) {
        this.isLoading = false;
        this.emit();
      }
      return;
    }

    await this.startElementPlayback(seq, el, track);
  }

  private async startElementPlayback(seq: number, el: HTMLAudioElement, track: Track) {
    this.stopExternalAudio();
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (seq !== this.loadSeq || this.audioEl !== el) return;

    this.applyInternalGain();
    this.applyEQNodes();

    try {
      await el.play();
      if (seq !== this.loadSeq) {
        el.pause();
        return;
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      this.hasStartedPlayback = true;
      this.isPlaying = true;
      this.isLoading = false;
      this.wantAutoPlayWhileLoading = false;
      this.error = null;
      this.emit();
    } catch (err) {
      if (seq !== this.loadSeq) return;
      const errName = (err as Error)?.name || '';
      // AbortError ocurre cuando otra canción interrumpe a tiempo: no mostrar error falso
      if (errName === 'AbortError') return;

      if (errName === 'NotAllowedError') {
        this.isPlaying = false;
        this.isLoading = false;
        this.wantAutoPlayWhileLoading = false;
        this.error = `Pulsa Reproducir para iniciar "${track.title}" (bloqueo de reproducción automática).`;
      } else if (
        (errName === 'NotSupportedError' ||
          el.error?.code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED ||
          el.error?.code === MediaError.MEDIA_ERR_DECODE) &&
        !this.attemptedTranscodeIds.has(track.id)
      ) {
        void this.tryRescueWithUniversalTranscode(seq, track, el.error);
        return;
      } else if (errName === 'NotSupportedError') {
        this.isPlaying = false;
        this.isLoading = false;
        this.wantAutoPlayWhileLoading = false;
        this.error = `El formato de "${track.title}" no es compatible en este navegador. Selecciona otra canción.`;
      } else {
        this.isPlaying = false;
        this.isLoading = false;
        this.wantAutoPlayWhileLoading = false;
        this.error = describeMediaError(el.error, track.title);
      }
      this.emit();
    }
  }

  private async tryRescueWithUniversalTranscode(
    seq: number,
    track: Track,
    originalError: MediaError | null
  ) {
    if (this.attemptedTranscodeIds.has(track.id)) return;
    this.attemptedTranscodeIds.add(track.id);

    const shouldAutoPlay = this.wantAutoPlayWhileLoading || this.isPlaying;
    this.isPlaying = false;
    this.isLoading = true;
    this.error = null;
    this.emit();

    try {
      let sourceBlob: Blob | null = audioCache.getBlob(track.id);
      if (!sourceBlob || sourceBlob.size === 0) {
        sourceBlob = await mediaDB.getAudioBlob(track.id).catch(() => null);
      }
      if ((!sourceBlob || sourceBlob.size === 0) && track.aliasIds?.length) {
        for (const aliasId of track.aliasIds) {
          const cachedAlias = audioCache.getBlob(aliasId);
          if (cachedAlias && cachedAlias.size > 0) {
            sourceBlob = cachedAlias;
            break;
          }
          const dbAlias = await mediaDB.getAudioBlob(aliasId).catch(() => null);
          if (dbAlias && dbAlias.size > 0) {
            sourceBlob = dbAlias;
            break;
          }
        }
      }
      if (seq !== this.loadSeq) return;

      if (sourceBlob && sourceBlob.size > 0) {
        const result = await ensurePlayableAudioBlob(
          sourceBlob,
          track.fileName || track.title,
          track.mimeType,
          true
        );
        if (seq !== this.loadSeq) return;

        if (result.transcoded && result.blob.size > 0) {
          audioCache.set(
            track.id,
            result.blob,
            track.fileName || track.title,
            result.mimeType
          );
          void mediaDB.saveAudioBlob(track.id, result.blob).catch(() => {});
          const updatedTrack: Track =
            result.meta?.duration && result.meta.duration > 0 && !track.duration
              ? { ...track, duration: Math.round(result.meta.duration), mimeType: result.mimeType }
              : { ...track, mimeType: result.mimeType };
          await this.loadTrack(updatedTrack, shouldAutoPlay);
          return;
        }
      }
    } catch {
      // Continuar al mensaje de error normal si la conversión falla
    }

    if (seq !== this.loadSeq) return;
    this.isPlaying = false;
    this.isLoading = false;
    this.wantAutoPlayWhileLoading = false;
    this.error = describeMediaError(originalError, track.title);
    this.updateMediaSessionState('none');
    this.emit();
  }

  async play() {
    if (!this.activeTrack) return;

    if (this.ensureContext() && this.ctx?.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    if (this.isLoading) {
      this.wantAutoPlayWhileLoading = true;
      return;
    }

    // Si el elemento actual falló, fue liberado o aún no tiene src, recargar limpiamente
    if (!this.audioEl || !this.audioEl.getAttribute('src') || this.audioEl.error) {
      await this.loadTrack(this.activeTrack, true);
      return;
    }

    const seq = this.loadSeq;
    this.error = null;
    this.emit();
    await this.startElementPlayback(seq, this.audioEl, this.activeTrack);
  }

  pause() {
    this.wantAutoPlayWhileLoading = false;
    this.isPlaying = false;
    this.isLoading = false;
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0, now, 0.01);
      if (this.spatialWetGain) {
        this.spatialWetGain.gain.cancelScheduledValues(now);
        this.spatialWetGain.gain.setValueAtTime(0, now);
      }
    }
    if (this.audioEl && !this.audioEl.paused) {
      try {
        this.audioEl.pause();
      } catch {
        // Ignorar
      }
    }
    this.updateMediaSessionState('paused');
    this.emit();
  }

  async togglePlay() {
    if (this.ensureContext() && this.ctx?.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (this.isLoading) {
      if (this.wantAutoPlayWhileLoading) {
        this.pause();
      } else {
        this.wantAutoPlayWhileLoading = true;
      }
      return;
    }
    if (this.isPlaying) {
      this.pause();
    } else {
      await this.play();
    }
  }

  seek(seconds: number) {
    if (this.isLoading || !this.audioEl || !this.activeTrack || !Number.isFinite(seconds)) return;
    const maxDur =
      Number.isFinite(this.audioEl.duration) && this.audioEl.duration > 0
        ? this.audioEl.duration
        : this.duration;
    if (!Number.isFinite(maxDur) || maxDur <= 0) return;

    const clamped = Math.max(0, Math.min(maxDur, seconds));
    this.hasStartedPlayback = true;
    this.currentTime = clamped;
    try {
      this.audioEl.currentTime = clamped;
    } catch {
      // Ignorar si el archivo aún no permite seek
    }
    this.emit();
  }
}

export const audioEngine = new PrismaTuneAudioEngine();
