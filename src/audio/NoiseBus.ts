import { LayerChannelState, NOISE_IDS, NoiseId } from '../types/audio';
import { createColoredNoiseBuffer } from './worklets/dspWorkletCode';

interface ActiveNoiseChannel {
  source: AudioNode;
  stopSource: () => void;
  toneFilter: BiquadFilterNode;
  panner: StereoPannerNode;
  gain: GainNode;
}

export function toneToFrequency(tone: number, brightnessBias = 0): number {
  const t = Math.max(0, Math.min(1, tone + brightnessBias));
  // Exponential mapping from 280 Hz (dark warm) to 18000 Hz (full spectrum)
  return 280 * Math.pow(18000 / 280, t);
}

export class NoiseBus {
  private ctx: BaseAudioContext;
  private output: AudioNode;
  private useWorklet: boolean;
  private channels = new Map<NoiseId, ActiveNoiseChannel>();

  constructor(ctx: BaseAudioContext, output: AudioNode, useWorklet: boolean) {
    this.ctx = ctx;
    this.output = output;
    this.useWorklet = useWorklet;
  }

  public setUseWorklet(useWorklet: boolean) {
    this.useWorklet = useWorklet;
  }

  public update(
    noises: Record<NoiseId, LayerChannelState>,
    driftOffsets: Partial<Record<NoiseId, number>>,
    brightnessBias = 0,
  ) {
    const now = this.ctx.currentTime;
    for (const id of NOISE_IDS) {
      const cfg = noises[id];
      const active = this.channels.get(id);
      const shouldBeActive = cfg.volume > 0.002;

      if (!shouldBeActive) {
        if (active) {
          active.gain.gain.setTargetAtTime(0, now, 0.03);
          this.channels.delete(id);
          setTimeout(() => {
            try {
              active.stopSource();
              active.source.disconnect();
              active.toneFilter.disconnect();
              active.panner.disconnect();
              active.gain.disconnect();
            } catch {
              // ignore cleanup errors on closed contexts
            }
          }, 140);
        }
        continue;
      }

      let ch = active;
      if (!ch) {
        ch = this.createChannel(id);
        this.channels.set(id, ch);
      }

      const driftMul = cfg.drift ? 1 + (driftOffsets[id] ?? 0) : 1;
      const targetVol = Math.max(0, Math.min(1, cfg.volume * driftMul)) * 0.95;
      ch.gain.gain.setTargetAtTime(targetVol, now, 0.05);
      ch.panner.pan.setTargetAtTime(Math.max(-1, Math.min(1, cfg.pan)), now, 0.05);
      ch.toneFilter.frequency.setTargetAtTime(toneToFrequency(cfg.tone, brightnessBias), now, 0.06);
    }
  }

  private createChannel(id: NoiseId): ActiveNoiseChannel {
    let source: AudioNode;
    let stopSource = () => {};

    if (this.useWorklet && typeof AudioWorkletNode !== 'undefined') {
      const worklet = new AudioWorkletNode(this.ctx, 'focusyn-noise-processor', {
        numberOfInputs: 0,
        numberOfOutputs: 1,
        outputChannelCount: [2],
        processorOptions: { type: id },
      });
      source = worklet;
    } else {
      const buf = createColoredNoiseBuffer(this.ctx, id, 10);
      const bufSrc = this.ctx.createBufferSource();
      bufSrc.buffer = buf;
      bufSrc.loop = true;
      bufSrc.start();
      source = bufSrc;
      stopSource = () => {
        try {
          bufSrc.stop();
        } catch {
          // ignore
        }
      };
    }

    const toneFilter = this.ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    toneFilter.frequency.value = 8000;
    toneFilter.Q.value = 0.65;

    const panner = this.ctx.createStereoPanner();
    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    source.connect(toneFilter);
    toneFilter.connect(panner);
    panner.connect(gain);
    gain.connect(this.output);

    return { source, stopSource, toneFilter, panner, gain };
  }

  public dispose() {
    for (const id of Array.from(this.channels.keys())) {
      const ch = this.channels.get(id);
      if (ch) {
        try {
          ch.stopSource();
          ch.source.disconnect();
          ch.toneFilter.disconnect();
          ch.panner.disconnect();
          ch.gain.disconnect();
        } catch {
          // ignore
        }
      }
      this.channels.delete(id);
    }
  }
}
