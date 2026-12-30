import { AudioMetersSnapshot, EQConfig, ReverbRoomType, SleepTimerState, Track } from '../types/prismatune';
import { audioCache, inferAudioMimeTypeFromName } from './audioCache';
import { recoverTrackBlobFromFolderHandle } from './localLibraryScanner';
import { DEFAULT_DSP_EFFECTS, ISO_31_FREQUENCIES } from './proAudioPresets';
import { DEFAULT_EQ, mediaDB } from './storage';
import { ensurePlayableAudioBlob } from './universalAudioDecoder';

export interface AudioEngineDiagnostics {
  contextState: AudioContextState | 'uninitialized';
  sampleRate: number | null;
  activeTrackId: string | null;
  isPlaying: boolean;
  isLoading: boolean;
  hasMediaSource: boolean;
  sinkId: string;
  crossfadeSec: number;
  sleepTimerActive: boolean;
  cachedUrlsCount: number;
  lastError: string | null;
}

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
  sleepTimer: SleepTimerState;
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
  private eq31Filters: BiquadFilterNode[] = [];
  private parametricFilters: BiquadFilterNode[] = [];
  private balancePanner: StereoPannerNode | null = null;
  private compressorNode: DynamicsCompressorNode | null = null;
  private loudnessLowFilter: BiquadFilterNode | null = null;
  private loudnessHighFilter: BiquadFilterNode | null = null;
  private noiseCutFilter: BiquadFilterNode | null = null;
  private distortionNode: WaveShaperNode | null = null;
  private distortionWetGain: GainNode | null = null;
  private echoDelayNode: DelayNode | null = null;
  private echoFeedbackGain: GainNode | null = null;
  private echoWetGain: GainNode | null = null;
  private modDelayNode: DelayNode | null = null;
  private modLfo: OscillatorNode | null = null;
  private modLfoGain: GainNode | null = null;
  private modWetGain: GainNode | null = null;
  private phaserFilter1: BiquadFilterNode | null = null;
  private phaserFilter2: BiquadFilterNode | null = null;
  private phaserLfo: OscillatorNode | null = null;
  private phaserLfoGain: GainNode | null = null;
  private phaserWetGain: GainNode | null = null;
  private harmonicExciterFilter: BiquadFilterNode | null = null;
  private harmonicExciterGain: GainNode | null = null;
  private activeReverbRoom: ReverbRoomType = 'studio';
  private peakHoldDb = -90;
  private peakHoldTime = 0;
  private lastDistortionAmount = -1;
  private meterBuffer: Float32Array<ArrayBuffer> | null = null;

  private dryGain: GainNode | null = null;
  private spatialHighPass: BiquadFilterNode | null = null;
  private spatialDelayL: DelayNode | null = null;
  private spatialDelayR: DelayNode | null = null;
  private spatialPanL: StereoPannerNode | null = null;
  private spatialPanR: StereoPannerNode | null = null;
  private spatialWetGain: GainNode | null = null;
  private bassBoostFilter: BiquadFilterNode | null = null;
  private reverbConvolver: ConvolverNode | null = null;
  private reverbWetGain: GainNode | null = null;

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
  private crossfadeSec = 0;
  private crossfadeTriggeredSeq = -1;
  private fadeInPending = false;

  private sleepTimerEndAt: number | null = null;
  private sleepTimerTotalMinutes = 0;
  private sleepTimerInterval: number | null = null;
  private sleepTimerFading = false;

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
    const base = this.volume <= 1 ? this.volume : Math.min(1.12, 1 + (this.volume - 1) * 0.45);
    if (this.sleepTimerFading && this.sleepTimerEndAt) {
      const remMs = Math.max(0, this.sleepTimerEndAt - Date.now());
      const fadeFactor = Math.min(1, remMs / 15000);
      return base * fadeFactor;
    }
    return base;
  }

  private applyInternalGain(smoothSeconds = 0.02) {
    const cleanLevel = this.getCleanMasterLevel();
    if (this.mediaSource && this.masterGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(cleanLevel, now, Math.max(0.01, smoothSeconds));
      if (this.audioEl) {
        this.audioEl.volume = 1;
      }
    } else if (this.audioEl) {
      const baseVol = this.muted ? 0 : this.volume;
      const sleepFactor =
        this.sleepTimerFading && this.sleepTimerEndAt
          ? Math.min(1, Math.max(0, this.sleepTimerEndAt - Date.now()) / 15000)
          : 1;
      this.audioEl.volume = Math.max(0, Math.min(1, baseVol * sleepFactor));
    }
  }

  private createProceduralImpulseResponse(ctx: AudioContext, durationSec = 1.45, decay = 2.4): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        data[i] = (Math.random() * 2 - 1) * env * 0.42;
      }
    }
    return impulse;
  }

  private createDistortionCurve(amount: number): Float32Array<ArrayBuffer> {
    const samples = 512;
    const buffer = new ArrayBuffer(samples * 4);
    const curve = new Float32Array(buffer);
    const k = Math.max(0.01, amount * 42);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
    }
    return curve;
  }

  private getReverbRoomParams(room: ReverbRoomType): { duration: number; decay: number } {
    switch (room) {
      case 'hall':
        return { duration: 2.3, decay: 2.0 };
      case 'club':
        return { duration: 0.9, decay: 3.1 };
      case 'cathedral':
        return { duration: 3.6, decay: 1.5 };
      case 'arena':
        return { duration: 2.9, decay: 1.75 };
      default:
        return { duration: 1.15, decay: 2.75 };
    }
  }

  private applyEQNodes() {
    if (!this.ctx || this.eqFilters.length === 0) return;
    const now = this.ctx.currentTime;
    const eqEnabled = this.eqConfig.eqEnabled !== false;
    const toneEnabled = this.eqConfig.toneEnabled !== false;
    const limitEnabled = this.eqConfig.limitEnabled !== false;
    const dsp = { ...DEFAULT_DSP_EFFECTS, ...(this.eqConfig.dsp || {}) };
    const isGraphic31 = (this.eqConfig.bandCount ?? 5) > 5;

    // 5-band anchor filters (used when bandCount === 5)
    this.eqFilters.forEach((filter, idx) => {
      const targetGain = eqEnabled && !isGraphic31 ? this.eqConfig.bands[idx] ?? 0 : 0;
      filter.gain.cancelScheduledValues(now);
      filter.gain.setTargetAtTime(targetGain, now, 0.03);
    });

    // 31-band ISO graphic filters (used when bandCount is 10 / 20 / 31)
    const bands31 = this.eqConfig.graphicBands31;
    this.eq31Filters.forEach((filter, idx) => {
      const targetGain = eqEnabled && isGraphic31 ? bands31?.[idx] ?? 0 : 0;
      filter.gain.cancelScheduledValues(now);
      filter.gain.setTargetAtTime(targetGain, now, 0.03);
    });

    // 6-band parametric EQ filters
    const paramBands = this.eqConfig.parametricBands || [];
    this.parametricFilters.forEach((filter, idx) => {
      const p = paramBands[idx];
      if (!p || !p.enabled || !eqEnabled) {
        filter.type = 'peaking';
        filter.gain.setTargetAtTime(0, now, 0.03);
        return;
      }
      const mappedType: BiquadFilterType =
        p.type === 'lowcut'
          ? 'highpass'
          : p.type === 'highcut'
          ? 'lowpass'
          : p.type === 'bell'
          ? 'peaking'
          : p.type;
      filter.type = mappedType;
      filter.frequency.setTargetAtTime(Math.max(20, Math.min(20000, p.frequency)), now, 0.025);
      filter.Q.setTargetAtTime(Math.max(0.3, Math.min(10, p.q)), now, 0.025);
      const gainDb = mappedType === 'highpass' || mappedType === 'lowpass' ? 0 : p.gain;
      filter.gain.setTargetAtTime(Math.max(-15, Math.min(15, gainDb)), now, 0.03);
    });

    if (this.bassBoostFilter) {
      const boost = toneEnabled ? Math.max(0, Math.min(12, this.eqConfig.bassBoostDb ?? 0)) : 0;
      this.bassBoostFilter.gain.cancelScheduledValues(now);
      this.bassBoostFilter.gain.setTargetAtTime(boost, now, 0.04);
    }

    // Loudness contour (bass + air shelf compensation)
    if (this.loudnessLowFilter && this.loudnessHighFilter) {
      const loud = toneEnabled ? Math.max(0, Math.min(1, dsp.loudness)) : 0;
      this.loudnessLowFilter.gain.setTargetAtTime(loud * 6.5, now, 0.04);
      this.loudnessHighFilter.gain.setTargetAtTime(loud * 4.5, now, 0.04);
    }

    // Gentle high-cut noise reduction filter when enabled
    if (this.noiseCutFilter) {
      this.noiseCutFilter.frequency.setTargetAtTime(dsp.noiseReduction ? 11500 : 22000, now, 0.04);
    }

    // Preamp with smart headroom protection
    if (this.preampGain) {
      const activeBandArr = isGraphic31 && bands31?.length ? bands31 : this.eqConfig.bands;
      const maxPositiveParam = eqEnabled
        ? Math.max(
            0,
            ...(this.eqConfig.parametricBands || [])
              .filter((b) => b.enabled && b.type !== 'lowcut' && b.type !== 'highcut')
              .map((b) => b.gain)
          )
        : 0;
      const maxPositiveBand = eqEnabled ? Math.max(0, ...activeBandArr, maxPositiveParam) : 0;
      const boost = toneEnabled ? Math.max(0, Math.min(12, this.eqConfig.bassBoostDb ?? 0)) : 0;
      const loudnessDb = toneEnabled ? Math.max(0, Math.min(1, dsp.loudness)) * 6.5 : 0;
      const autoHeadroomDb =
        maxPositiveBand > 0 || boost > 0 || loudnessDb > 0
          ? -Math.min(10, maxPositiveBand * 0.35 + boost * 0.25 + loudnessDb * 0.35)
          : 0;
      const safePreampDb = Math.max(-12, Math.min(6, this.eqConfig.preampDb)) + autoHeadroomDb;
      const linearPreamp = Math.pow(10, safePreampDb / 20);
      this.preampGain.gain.cancelScheduledValues(now);
      this.preampGain.gain.setTargetAtTime(linearPreamp, now, 0.035);
    }

    // Real compressor stage
    if (this.compressorNode) {
      if (dsp.compressorEnabled) {
        this.compressorNode.threshold.setTargetAtTime(dsp.compressorThreshold, now, 0.03);
        this.compressorNode.ratio.setTargetAtTime(Math.max(1, Math.min(20, dsp.compressorRatio)), now, 0.03);
        this.compressorNode.attack.setTargetAtTime(Math.max(0.001, Math.min(0.2, dsp.compressorAttack)), now, 0.03);
        this.compressorNode.release.setTargetAtTime(Math.max(0.02, Math.min(1, dsp.compressorRelease)), now, 0.03);
        this.compressorNode.knee.setTargetAtTime(Math.max(0, Math.min(40, dsp.compressorKnee)), now, 0.03);
      } else {
        this.compressorNode.threshold.setTargetAtTime(0, now, 0.03);
        this.compressorNode.ratio.setTargetAtTime(1, now, 0.03);
      }
    }

    // Brickwall safety limiter
    if (this.limiter) {
      this.limiter.threshold.setTargetAtTime(
        limitEnabled ? Math.max(-12, Math.min(0, dsp.limiterThreshold)) : 0,
        now,
        0.02
      );
      this.limiter.ratio.setTargetAtTime(limitEnabled ? 18 : 1, now, 0.02);
    }

    // Balance L/R + mono (StereoPannerNode only allows 'explicit' or 'clamped-max')
    if (this.balancePanner) {
      const bal = Number.isFinite(this.eqConfig.balance)
        ? Math.max(-1, Math.min(1, this.eqConfig.balance as number))
        : 0;
      this.balancePanner.pan.setTargetAtTime(bal, now, 0.03);
      try {
        this.balancePanner.channelCount = this.eqConfig.mono ? 1 : 2;
        this.balancePanner.channelCountMode = this.eqConfig.mono ? 'explicit' : 'clamped-max';
      } catch {
        // Ignore on engines with fixed StereoPannerNode channel configuration
      }
    }

    // Spatial / Virtualizer width
    if (this.spatialWetGain && this.dryGain) {
      const depth = Math.max(0, Math.min(1, this.eqConfig.spatialDepth));
      const virtualizer = Math.max(0, Math.min(1, this.eqConfig.virtualizer ?? 0));
      const effectiveWidth =
        !this.eqConfig.mono && (this.eqConfig.spatial3D || virtualizer > 0)
          ? this.eqConfig.spatial3D
            ? Math.max(depth, virtualizer)
            : virtualizer * 0.85
          : 0;
      const wet = effectiveWidth > 0 ? 0.18 * effectiveWidth : 0;
      const dry = effectiveWidth > 0 ? 1 - wet * 0.35 : 1;
      this.spatialWetGain.gain.cancelScheduledValues(now);
      this.dryGain.gain.cancelScheduledValues(now);
      this.spatialWetGain.gain.setTargetAtTime(wet, now, 0.04);
      this.dryGain.gain.setTargetAtTime(dry, now, 0.04);
      if (this.spatialPanL && this.spatialPanR) {
        const panAmount = Math.min(0.95, 0.55 + effectiveWidth * 0.4);
        this.spatialPanL.pan.setTargetAtTime(-panAmount, now, 0.05);
        this.spatialPanR.pan.setTargetAtTime(panAmount, now, 0.05);
      }
    }

    // Reverb room & mix
    if (this.reverbConvolver && this.activeReverbRoom !== dsp.reverbRoom) {
      this.activeReverbRoom = dsp.reverbRoom;
      const params = this.getReverbRoomParams(dsp.reverbRoom);
      this.reverbConvolver.buffer = this.createProceduralImpulseResponse(
        this.ctx,
        params.duration,
        params.decay
      );
    }
    if (this.reverbWetGain) {
      const mix = Math.max(0, Math.min(1, this.eqConfig.reverbMix ?? 0));
      this.reverbWetGain.gain.cancelScheduledValues(now);
      this.reverbWetGain.gain.setTargetAtTime(mix * 0.42, now, 0.05);
    }

    // Echo / Delay
    if (this.echoDelayNode && this.echoFeedbackGain && this.echoWetGain) {
      this.echoDelayNode.delayTime.setTargetAtTime(Math.max(0.05, Math.min(0.95, dsp.echoDelayMs / 1000)), now, 0.05);
      this.echoFeedbackGain.gain.setTargetAtTime(Math.max(0, Math.min(0.75, dsp.echoFeedback)), now, 0.04);
      this.echoWetGain.gain.setTargetAtTime(Math.max(0, Math.min(1, dsp.echoMix)) * 0.42, now, 0.04);
    }

    // Chorus / Flanger LFO modulation
    if (this.modWetGain && this.modLfo && this.modLfoGain && this.modDelayNode) {
      const isFlanger = dsp.flangerMix >= dsp.chorusMix && dsp.flangerMix > 0.01;
      const amount = Math.max(dsp.chorusMix, dsp.flangerMix);
      this.modDelayNode.delayTime.setTargetAtTime(isFlanger ? 0.005 : 0.022, now, 0.04);
      this.modLfo.frequency.setTargetAtTime(isFlanger ? 0.35 : 1.15, now, 0.04);
      this.modLfoGain.gain.setTargetAtTime(isFlanger ? 0.0028 * dsp.flangerMix : 0.004 * dsp.chorusMix, now, 0.04);
      this.modWetGain.gain.setTargetAtTime(amount * 0.36, now, 0.04);
    }

    // Phaser LFO dual allpass
    if (this.phaserWetGain && this.phaserLfo && this.phaserLfoGain) {
      this.phaserLfo.frequency.setTargetAtTime(0.45 + dsp.phaserMix * 0.85, now, 0.05);
      this.phaserLfoGain.gain.setTargetAtTime(650 * dsp.phaserMix, now, 0.05);
      this.phaserWetGain.gain.setTargetAtTime(dsp.phaserMix * 0.32, now, 0.05);
    }

    // Distortion WaveShaper
    if (this.distortionNode && this.distortionWetGain) {
      if (dsp.distortionAmount > 0.01) {
        if (Math.abs(dsp.distortionAmount - this.lastDistortionAmount) > 0.005) {
          this.distortionNode.curve = this.createDistortionCurve(dsp.distortionAmount);
          this.lastDistortionAmount = dsp.distortionAmount;
        }
        this.distortionNode.oversample = '2x';
      } else {
        this.distortionNode.oversample = 'none';
      }
      this.distortionWetGain.gain.setTargetAtTime(dsp.distortionAmount * 0.24, now, 0.04);
    }

    // Harmonic Exciter (gentle high-frequency air shimmer)
    if (this.harmonicExciterGain) {
      this.harmonicExciterGain.gain.setTargetAtTime(dsp.harmonicMix * 0.28, now, 0.04);
    }

    // Playback speed
    if (this.audioEl && this.eqConfig.playbackRate) {
      const rate = Math.max(0.5, Math.min(2, this.eqConfig.playbackRate));
      if (Math.abs(this.audioEl.playbackRate - rate) > 0.005) {
        this.audioEl.playbackRate = rate;
      }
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
        this.analyser.fftSize = 512;
        this.analyser.smoothingTimeConstant = 0.78;

        this.bassBoostFilter = this.ctx.createBiquadFilter();
        this.bassBoostFilter.type = 'lowshelf';
        this.bassBoostFilter.frequency.value = 85;
        this.bassBoostFilter.gain.value = 0;

        this.loudnessLowFilter = this.ctx.createBiquadFilter();
        this.loudnessLowFilter.type = 'lowshelf';
        this.loudnessLowFilter.frequency.value = 100;
        this.loudnessLowFilter.gain.value = 0;

        this.loudnessHighFilter = this.ctx.createBiquadFilter();
        this.loudnessHighFilter.type = 'highshelf';
        this.loudnessHighFilter.frequency.value = 8500;
        this.loudnessHighFilter.gain.value = 0;

        this.noiseCutFilter = this.ctx.createBiquadFilter();
        this.noiseCutFilter.type = 'lowpass';
        this.noiseCutFilter.frequency.value = 22000;
        this.noiseCutFilter.Q.value = 0.6;

        // 5-band anchor filters
        const freqs = [60, 230, 910, 3600, 14000];
        this.eqFilters = freqs.map((f, idx) => {
          const filter = this.ctx!.createBiquadFilter();
          filter.type = idx === 0 ? 'lowshelf' : idx === freqs.length - 1 ? 'highshelf' : 'peaking';
          filter.frequency.value = f;
          filter.Q.value = 1.05;
          return filter;
        });

        // 31-band ISO graphic EQ filters
        this.eq31Filters = ISO_31_FREQUENCIES.map((f, idx) => {
          const filter = this.ctx!.createBiquadFilter();
          filter.type =
            idx === 0 ? 'lowshelf' : idx === ISO_31_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
          filter.frequency.value = f;
          filter.Q.value = 4.2;
          filter.gain.value = 0;
          return filter;
        });

        // 6-band Parametric EQ filters
        this.parametricFilters = Array.from({ length: 6 }, () => {
          const filter = this.ctx!.createBiquadFilter();
          filter.type = 'peaking';
          filter.frequency.value = 1000;
          filter.Q.value = 1.0;
          filter.gain.value = 0;
          return filter;
        });

        // Series EQ chain: preamp -> bassBoost -> loudness -> noiseCut -> eq5 -> eq31 -> parametric
        this.preampGain.connect(this.bassBoostFilter);
        this.bassBoostFilter.connect(this.loudnessLowFilter);
        this.loudnessLowFilter.connect(this.loudnessHighFilter);
        this.loudnessHighFilter.connect(this.noiseCutFilter);

        let cursor: AudioNode = this.noiseCutFilter;
        for (const f of this.eqFilters) {
          cursor.connect(f);
          cursor = f;
        }
        for (const f of this.eq31Filters) {
          cursor.connect(f);
          cursor = f;
        }
        for (const f of this.parametricFilters) {
          cursor.connect(f);
          cursor = f;
        }
        const eqOut = cursor;

        // Compressor + Balance stage before parallel wet sends
        this.compressorNode = this.ctx.createDynamicsCompressor();
        this.compressorNode.threshold.value = 0;
        this.compressorNode.ratio.value = 1;
        eqOut.connect(this.compressorNode);

        this.balancePanner = this.ctx.createStereoPanner();
        this.balancePanner.pan.value = 0;
        this.compressorNode.connect(this.balancePanner);
        const busOut = this.balancePanner;

        this.dryGain = this.ctx.createGain();
        this.spatialWetGain = this.ctx.createGain();

        // Spatial Haas stereo widening branch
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

        busOut.connect(this.dryGain);
        this.dryGain.connect(this.masterGain);

        busOut.connect(this.spatialHighPass);
        this.spatialHighPass.connect(this.spatialDelayL);
        this.spatialHighPass.connect(this.spatialDelayR);
        this.spatialDelayL.connect(this.spatialPanL);
        this.spatialDelayR.connect(this.spatialPanR);
        this.spatialPanL.connect(this.spatialWetGain);
        this.spatialPanR.connect(this.spatialWetGain);
        this.spatialWetGain.connect(this.masterGain);

        // Reverb convolver procedural (offline/APK safe)
        this.reverbConvolver = this.ctx.createConvolver();
        this.reverbConvolver.buffer = this.createProceduralImpulseResponse(this.ctx, 1.15, 2.75);
        this.reverbWetGain = this.ctx.createGain();
        this.reverbWetGain.gain.value = 0;
        busOut.connect(this.reverbConvolver);
        this.reverbConvolver.connect(this.reverbWetGain);
        this.reverbWetGain.connect(this.masterGain);

        // Echo / Delay branch with feedback loop
        this.echoDelayNode = this.ctx.createDelay(1.0);
        this.echoDelayNode.delayTime.value = 0.28;
        this.echoFeedbackGain = this.ctx.createGain();
        this.echoFeedbackGain.gain.value = 0.35;
        this.echoWetGain = this.ctx.createGain();
        this.echoWetGain.gain.value = 0;
        busOut.connect(this.echoDelayNode);
        this.echoDelayNode.connect(this.echoFeedbackGain);
        this.echoFeedbackGain.connect(this.echoDelayNode);
        this.echoDelayNode.connect(this.echoWetGain);
        this.echoWetGain.connect(this.masterGain);

        // Chorus / Flanger LFO modulation branch
        this.modDelayNode = this.ctx.createDelay(0.1);
        this.modDelayNode.delayTime.value = 0.022;
        this.modLfo = this.ctx.createOscillator();
        this.modLfo.type = 'sine';
        this.modLfo.frequency.value = 1.15;
        this.modLfoGain = this.ctx.createGain();
        this.modLfoGain.gain.value = 0;
        this.modLfo.connect(this.modLfoGain);
        this.modLfoGain.connect(this.modDelayNode.delayTime);
        this.modLfo.start();
        this.modWetGain = this.ctx.createGain();
        this.modWetGain.gain.value = 0;
        busOut.connect(this.modDelayNode);
        this.modDelayNode.connect(this.modWetGain);
        this.modWetGain.connect(this.masterGain);

        // Phaser dual all-pass LFO branch
        this.phaserFilter1 = this.ctx.createBiquadFilter();
        this.phaserFilter1.type = 'allpass';
        this.phaserFilter1.frequency.value = 750;
        this.phaserFilter2 = this.ctx.createBiquadFilter();
        this.phaserFilter2.type = 'allpass';
        this.phaserFilter2.frequency.value = 1400;
        this.phaserLfo = this.ctx.createOscillator();
        this.phaserLfo.frequency.value = 0.5;
        this.phaserLfoGain = this.ctx.createGain();
        this.phaserLfoGain.gain.value = 0;
        this.phaserLfo.connect(this.phaserLfoGain);
        this.phaserLfoGain.connect(this.phaserFilter1.frequency);
        this.phaserLfoGain.connect(this.phaserFilter2.frequency);
        this.phaserLfo.start();
        this.phaserWetGain = this.ctx.createGain();
        this.phaserWetGain.gain.value = 0;
        busOut.connect(this.phaserFilter1);
        this.phaserFilter1.connect(this.phaserFilter2);
        this.phaserFilter2.connect(this.phaserWetGain);
        this.phaserWetGain.connect(this.masterGain);

        // Distortion / Warm Saturation branch
        this.distortionNode = this.ctx.createWaveShaper();
        this.distortionNode.curve = this.createDistortionCurve(0.1);
        this.distortionNode.oversample = '2x';
        this.distortionWetGain = this.ctx.createGain();
        this.distortionWetGain.gain.value = 0;
        busOut.connect(this.distortionNode);
        this.distortionNode.connect(this.distortionWetGain);
        this.distortionWetGain.connect(this.masterGain);

        // Harmonic Exciter (high-frequency shimmer)
        this.harmonicExciterFilter = this.ctx.createBiquadFilter();
        this.harmonicExciterFilter.type = 'highpass';
        this.harmonicExciterFilter.frequency.value = 3800;
        this.harmonicExciterGain = this.ctx.createGain();
        this.harmonicExciterGain.gain.value = 0;
        busOut.connect(this.harmonicExciterFilter);
        this.harmonicExciterFilter.connect(this.harmonicExciterGain);
        this.harmonicExciterGain.connect(this.masterGain);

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
      if (this.echoFeedbackGain) {
        this.echoFeedbackGain.gain.cancelScheduledValues(now);
        this.echoFeedbackGain.gain.setValueAtTime(0, now);
      }
      if (this.echoWetGain) {
        this.echoWetGain.gain.cancelScheduledValues(now);
        this.echoWetGain.gain.setValueAtTime(0, now);
      }
      if (this.reverbWetGain) {
        this.reverbWetGain.gain.cancelScheduledValues(now);
        this.reverbWetGain.gain.setValueAtTime(0, now);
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
        // Crossfade real: inicia fade-out suave antes de terminar la canción
        if (
          this.crossfadeSec >= 1 &&
          this.isPlaying &&
          this.duration > this.crossfadeSec + 3 &&
          this.crossfadeTriggeredSeq !== seq
        ) {
          const remaining = this.duration - this.currentTime;
          if (remaining <= this.crossfadeSec && remaining > 0.15) {
            this.crossfadeTriggeredSeq = seq;
            this.fadeInPending = true;
            if (this.ctx && this.masterGain && this.mediaSource) {
              const now = this.ctx.currentTime;
              this.masterGain.gain.cancelScheduledValues(now);
              this.masterGain.gain.setValueAtTime(Math.max(0.001, this.masterGain.gain.value), now);
              this.masterGain.gain.linearRampToValueAtTime(0.001, now + remaining);
            }
          }
        }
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
      if (this.fadeInPending && this.crossfadeSec >= 1 && this.ctx && this.masterGain && this.mediaSource) {
        const now = this.ctx.currentTime;
        const target = this.getCleanMasterLevel();
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(0.001, now);
        this.masterGain.gain.linearRampToValueAtTime(target, now + Math.min(3.5, this.crossfadeSec * 0.7));
        this.fadeInPending = false;
      } else {
        this.applyInternalGain();
      }
      this.applyEQNodes();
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

  getSleepTimerState(): SleepTimerState {
    if (!this.sleepTimerEndAt) {
      return {
        active: false,
        endAt: null,
        remainingSec: 0,
        totalMinutes: 0,
        fadingOut: false,
      };
    }
    const remainingSec = Math.max(0, Math.ceil((this.sleepTimerEndAt - Date.now()) / 1000));
    return {
      active: remainingSec > 0,
      endAt: this.sleepTimerEndAt,
      remainingSec,
      totalMinutes: this.sleepTimerTotalMinutes,
      fadingOut: this.sleepTimerFading,
    };
  }

  startSleepTimer(minutes: number) {
    this.cancelSleepTimer(false);
    const safeMins = Math.max(1, Math.min(240, Math.round(minutes)));
    this.sleepTimerTotalMinutes = safeMins;
    this.sleepTimerEndAt = Date.now() + safeMins * 60 * 1000;
    this.sleepTimerFading = false;

    this.sleepTimerInterval = window.setInterval(() => {
      if (!this.sleepTimerEndAt) {
        this.cancelSleepTimer();
        return;
      }
      const remMs = this.sleepTimerEndAt - Date.now();
      if (remMs <= 15000 && remMs > 0) {
        this.sleepTimerFading = true;
        this.applyInternalGain(0.15);
      }
      if (remMs <= 0) {
        this.pause();
        this.cancelSleepTimer(false);
        this.applyInternalGain(0.05);
      }
      this.emit();
    }, 1000);
    this.emit();
  }

  cancelSleepTimer(shouldEmit = true) {
    if (this.sleepTimerInterval !== null) {
      window.clearInterval(this.sleepTimerInterval);
      this.sleepTimerInterval = null;
    }
    this.sleepTimerEndAt = null;
    this.sleepTimerTotalMinutes = 0;
    this.sleepTimerFading = false;
    this.applyInternalGain(0.05);
    if (shouldEmit) this.emit();
  }

  setCrossfadeSec(sec: number) {
    this.crossfadeSec = Math.max(0, Math.min(8, Math.round(sec)));
    this.emit();
  }

  getDiagnostics(): AudioEngineDiagnostics {
    return {
      contextState: this.ctx ? this.ctx.state : 'uninitialized',
      sampleRate: this.ctx ? this.ctx.sampleRate : null,
      activeTrackId: this.activeTrack?.id || null,
      isPlaying: this.isPlaying,
      isLoading: this.isLoading,
      hasMediaSource: Boolean(this.mediaSource),
      sinkId: this.sinkId || 'default',
      crossfadeSec: this.crossfadeSec,
      sleepTimerActive: Boolean(this.sleepTimerEndAt),
      cachedUrlsCount: audioCache.size(),
      lastError: this.error,
    };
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
      sleepTimer: this.getSleepTimerState(),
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

  getTimeDomainData(target: Uint8Array<ArrayBuffer>): boolean {
    if (this.analyser && this.isPlaying && !this.muted) {
      this.analyser.getByteTimeDomainData(target);
      return true;
    }
    return false;
  }

  getAudioMeters(): AudioMetersSnapshot {
    if (!this.analyser || !this.isPlaying || this.muted) {
      return { rmsDb: -60, peakDb: -60, vuPercent: 0, clipping: false, lufsApprox: -60 };
    }
    const len = this.analyser.fftSize;
    if (!this.meterBuffer || this.meterBuffer.length !== len) {
      this.meterBuffer = new Float32Array(new ArrayBuffer(len * 4));
    }
    const buf = this.meterBuffer;
    this.analyser.getFloatTimeDomainData(buf);
    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < len; i++) {
      const s = buf[i];
      const abs = Math.abs(s);
      if (abs > peak) peak = abs;
      sumSq += s * s;
    }
    const rms = Math.sqrt(sumSq / len);
    const rmsDb = rms > 0.00001 ? Math.max(-60, 20 * Math.log10(rms)) : -60;
    const peakDb = peak > 0.00001 ? Math.max(-60, 20 * Math.log10(peak)) : -60;
    const now = performance.now();
    if (peakDb > this.peakHoldDb || now - this.peakHoldTime > 1200) {
      this.peakHoldDb = peakDb;
      this.peakHoldTime = now;
    }
    const vuPercent = Math.max(0, Math.min(100, ((rmsDb + 48) / 48) * 100));
    return {
      rmsDb: Math.round(rmsDb * 10) / 10,
      peakDb: Math.round(this.peakHoldDb * 10) / 10,
      vuPercent: Math.round(vuPercent),
      clipping: peak >= 0.98,
      lufsApprox: Math.round((rmsDb - 0.691) * 10) / 10,
    };
  }

  setPlaybackRate(rate: number) {
    const clamped = Math.max(0.5, Math.min(2, rate));
    this.eqConfig = { ...this.eqConfig, playbackRate: clamped };
    if (this.audioEl) {
      this.audioEl.playbackRate = clamped;
    }
    this.emit();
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
