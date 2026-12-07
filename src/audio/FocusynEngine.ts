import { FocusynState, NOISE_IDS, NoiseId, SOUNDSCAPE_IDS, SoundscapeId } from '../types/audio';
import { getCircadianProfile } from '../utils/circadian';
import { EntrainmentBus } from './EntrainmentBus';
import { GenerativeMusicEngine } from './GenerativeMusicEngine';
import { MasterChain } from './MasterChain';
import { NoiseBus } from './NoiseBus';
import { SoundscapeBus } from './SoundscapeBus';
import { loadFocusynWorklets } from './worklets/dspWorkletCode';

export interface TelemetrySnapshot {
  isPlaying: boolean;
  sampleRate: number;
  workletActive: boolean;
  rmsLeft: number;
  rmsRight: number;
  eqAnimateOffsets: number[];
}

export class FocusynEngine {
  private ctx: AudioContext | null = null;
  private masterChain: MasterChain | null = null;
  private entrainment: EntrainmentBus | null = null;
  private noiseBus: NoiseBus | null = null;
  private soundscapeBus: SoundscapeBus | null = null;
  private musicEngine: GenerativeMusicEngine | null = null;
  private workletReady = false;

  private isPlaying = false;
  private latestState: FocusynState | null = null;
  private driftTimer: number | null = null;
  private driftPhase = 0;
  private eqAnimateOffsets: number[] = new Array(10).fill(0);
  private rampHzOverride: number | null = null;
  private rampAmDepthOverride: number | null = null;
  private wakeLock: WakeLockSentinel | null = null;

  private spectrumBuffer = new Uint8Array(1024);
  private waveBuffer = new Float32Array(2048);

  public async ensureInitialized(state: FocusynState) {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'playback' });
      this.workletReady = await loadFocusynWorklets(this.ctx);

      this.masterChain = new MasterChain(this.ctx, true);
      this.entrainment = new EntrainmentBus(this.ctx, this.masterChain.input);

      // Route noise + soundscapes -> bilateral pan -> AM gain -> master
      this.entrainment.ambienceBilateralPan.connect(this.entrainment.noiseAmGain);
      this.entrainment.noiseAmGain.connect(this.masterChain.input);

      // Route generative music -> bilateral pan -> AM gain -> master
      this.entrainment.musicBilateralPan.connect(this.entrainment.musicAmGain);
      this.entrainment.musicAmGain.connect(this.masterChain.input);

      this.noiseBus = new NoiseBus(this.ctx, this.entrainment.ambienceBilateralPan, this.workletReady);
      this.soundscapeBus = new SoundscapeBus(this.ctx, this.entrainment.ambienceBilateralPan, this.workletReady);
      this.musicEngine = new GenerativeMusicEngine(
        this.ctx,
        this.entrainment.musicBilateralPan,
        state.generative,
      );

      this.spectrumBuffer = new Uint8Array(this.masterChain.analyser?.frequencyBinCount ?? 512);
      this.waveBuffer = new Float32Array(this.masterChain.analyser?.fftSize ?? 2048);
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  public async play(state: FocusynState) {
    this.latestState = state;
    await this.ensureInitialized(state);
    this.isPlaying = true;
    this.musicEngine?.start();
    this.startDriftLoop();
    this.applyState(state);
    this.requestWakeLock();
    this.updateMediaSession(true);
  }

  public pause() {
    this.isPlaying = false;
    if (this.latestState && this.masterChain) {
      this.masterChain.update(this.latestState, false, this.eqAnimateOffsets);
    }
    this.stopDriftLoop();
    this.musicEngine?.stop();
    this.releaseWakeLock();
    this.updateMediaSession(false);
  }

  public setRampOverrides(beatHz: number | null, amDepth: number | null) {
    this.rampHzOverride = beatHz;
    this.rampAmDepthOverride = amDepth;
    if (this.latestState) {
      this.applyState(this.latestState);
    }
  }

  public applyState(state: FocusynState) {
    this.latestState = state;
    if (!this.ctx || !this.masterChain || !this.entrainment || !this.noiseBus || !this.soundscapeBus || !this.musicEngine) {
      return;
    }

    const circadian = state.master.circadianEnabled ? getCircadianProfile() : null;
    const hzBias = circadian ? circadian.hzBias : 0;
    const brightnessBias = circadian ? circadian.brightnessBias : 0;

    // Apply optional frequency ramp override cleanly without mutating UI slider state
    const effectiveEntrainment =
      this.rampHzOverride !== null || this.rampAmDepthOverride !== null
        ? {
            ...state.entrainment,
            binaural: {
              ...state.entrainment.binaural,
              beatHz: this.rampHzOverride ?? state.entrainment.binaural.beatHz,
            },
            isochronic: {
              ...state.entrainment.isochronic,
              pulseHz: this.rampHzOverride ?? state.entrainment.isochronic.pulseHz,
            },
            monaural: {
              ...state.entrainment.monaural,
              beatHz: this.rampHzOverride ?? state.entrainment.monaural.beatHz,
            },
            phaseLockAM: {
              ...state.entrainment.phaseLockAM,
              rateHz: this.rampHzOverride ?? state.entrainment.phaseLockAM.rateHz,
              depth: this.rampAmDepthOverride ?? state.entrainment.phaseLockAM.depth,
            },
          }
        : state.entrainment;

    const effectiveMaster = circadian
      ? {
          ...state,
          master: {
            ...state.master,
            warmth: Math.min(1, state.master.warmth + circadian.warmthBoost),
          },
        }
      : state;

    const noiseDrifts = this.computeLayerDrifts(NOISE_IDS, state.master.driftEnabled, state.master.driftDepth);
    const soundDrifts = this.computeLayerDrifts(SOUNDSCAPE_IDS, state.master.driftEnabled, state.master.driftDepth);

    this.noiseBus.update(state.noises, noiseDrifts, brightnessBias);
    this.soundscapeBus.update(state.soundscapes, soundDrifts, brightnessBias);
    this.entrainment.update(effectiveEntrainment, hzBias);
    this.musicEngine.update(state.generative);
    this.masterChain.update(effectiveMaster, this.isPlaying, this.eqAnimateOffsets);
  }

  private computeLayerDrifts<T extends string>(ids: T[], enabled: boolean, depth: number): Partial<Record<T, number>> {
    const out: Partial<Record<T, number>> = {};
    if (!enabled || depth <= 0.01) return out;
    ids.forEach((id, i) => {
      // Multi-sine quasi-non-repeating organic swell (-0.28..+0.28)
      const val =
        Math.sin(this.driftPhase * 0.65 + i * 1.37) * 0.55 +
        Math.sin(this.driftPhase * 0.23 + i * 2.91) * 0.45;
      out[id] = val * 0.26 * depth;
    });
    return out;
  }

  private startDriftLoop() {
    if (this.driftTimer !== null) return;
    this.driftTimer = window.setInterval(() => {
      if (!this.isPlaying || !this.latestState) return;
      const s = this.latestState;
      this.driftPhase += 0.14 * Math.max(0.1, s.master.driftSpeed);

      if (s.eq.animateEnabled) {
        const speed = s.eq.animateSpeed;
        const depthDb = s.eq.animateDepth * 5.5;
        this.eqAnimateOffsets = this.eqAnimateOffsets.map((_, idx) => {
          const w =
            Math.sin(this.driftPhase * speed * 0.9 + idx * 0.92) * 0.6 +
            Math.cos(this.driftPhase * speed * 0.37 + idx * 1.7) * 0.4;
          return w * depthDb;
        });
      } else if (this.eqAnimateOffsets.some((v) => v !== 0)) {
        this.eqAnimateOffsets = new Array(10).fill(0);
      }

      if (s.master.driftEnabled || s.eq.animateEnabled) {
        this.applyState(s);
      }
    }, 250);
  }

  private stopDriftLoop() {
    if (this.driftTimer !== null) {
      clearInterval(this.driftTimer);
      this.driftTimer = null;
    }
  }

  public getEqAnimateOffsets(): number[] {
    return this.eqAnimateOffsets;
  }

  public async playTransitionChime(state: FocusynState) {
    await this.ensureInitialized(state);
    this.masterChain?.playTransitionChime();
  }

  public async startCalibrationTone(state: FocusynState, hz: number, dbOffset: number) {
    await this.ensureInitialized(state);
    // Map -12..+12 dB slider to audible sine level
    const gain = 0.05 * Math.pow(10, dbOffset / 24);
    this.masterChain?.startCalibrationTone(hz, gain);
  }

  public updateCalibrationTone(dbOffset: number) {
    const gain = 0.05 * Math.pow(10, dbOffset / 24);
    this.masterChain?.updateCalibrationToneGain(gain);
  }

  public stopCalibrationTone() {
    this.masterChain?.stopCalibrationTone();
  }

  public getAnalyserData(): { spectrum: Uint8Array; wave: Float32Array; rms: number } {
    const analyser = this.masterChain?.analyser;
    if (!analyser || !this.isPlaying) {
      return { spectrum: this.spectrumBuffer, wave: this.waveBuffer, rms: 0 };
    }
    analyser.getByteFrequencyData(this.spectrumBuffer);
    analyser.getFloatTimeDomainData(this.waveBuffer);
    let sum = 0;
    for (let i = 0; i < this.waveBuffer.length; i += 4) {
      const v = this.waveBuffer[i];
      sum += v * v;
    }
    const rms = Math.sqrt(sum / (this.waveBuffer.length / 4));
    return { spectrum: this.spectrumBuffer, wave: this.waveBuffer, rms };
  }

  public getInfo(): { sampleRate: number; workletReady: boolean; isPlaying: boolean } {
    return {
      sampleRate: this.ctx?.sampleRate ?? 48000,
      workletReady: this.workletReady,
      isPlaying: this.isPlaying,
    };
  }

  private async requestWakeLock() {
    try {
      if ('wakeLock' in navigator && !this.wakeLock) {
        this.wakeLock = await navigator.wakeLock.request('screen');
      }
    } catch {
      // ignore if unsupported or denied
    }
  }

  private releaseWakeLock() {
    try {
      this.wakeLock?.release();
      this.wakeLock = null;
    } catch {
      // ignore
    }
  }

  private updateMediaSession(playing: boolean) {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: 'Focusyn Studio',
        artist: 'Procedural Neural Audio',
        album: this.latestState?.session.intent || 'Deep Focus Session',
      });
      navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
    } catch {
      // ignore
    }
  }

  public registerMediaHandlers(onPlay: () => void, onPause: () => void) {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.setActionHandler('play', onPlay);
      navigator.mediaSession.setActionHandler('pause', onPause);
    } catch {
      // ignore
    }
  }
}

export const focusynEngine = new FocusynEngine();
