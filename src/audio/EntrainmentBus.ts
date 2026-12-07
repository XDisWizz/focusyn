import { BinauralTimbre, FocusynState } from '../types/audio';

interface BinauralNodes {
  leftOscs: OscillatorNode[];
  rightOscs: OscillatorNode[];
  leftPan: StereoPannerNode;
  rightPan: StereoPannerNode;
  gain: GainNode;
  timbre: BinauralTimbre;
}

interface IsochronicNodes {
  osc: OscillatorNode;
  gateGain: GainNode;
  lfoOsc: OscillatorNode;
  lfoDepth: GainNode;
  lfoShapeFilter: BiquadFilterNode;
  outGain: GainNode;
}

interface MonauralNodes {
  oscA: OscillatorNode;
  oscB: OscillatorNode;
  outGain: GainNode;
}

/**
 * Manages 5 simultaneous neuro-acoustic entrainment modalities:
 * 1. Binaural beats (4 harmonic timbres + stereo width)
 * 2. Isochronic pulses (click-free smoothed gate)
 * 3. Monaural beats (acoustic summation)
 * 4. Neural Phase-Locking AM (modulates noise/music gain nodes directly)
 * 5. Bilateral 8D Auto-Pan (modulates StereoPannerNodes for ambience/music)
 */
export class EntrainmentBus {
  private ctx: BaseAudioContext;
  private output: AudioNode;

  // External modulation nodes wired into Noise/Soundscape and Music buses
  public readonly noiseAmGain: GainNode;
  public readonly musicAmGain: GainNode;
  public readonly ambienceBilateralPan: StereoPannerNode;
  public readonly musicBilateralPan: StereoPannerNode;

  private binaural: BinauralNodes | null = null;
  private isochronic: IsochronicNodes | null = null;
  private monaural: MonauralNodes | null = null;

  private amOsc: OscillatorNode | null = null;
  private amNoiseDepth: GainNode;
  private amMusicDepth: GainNode;

  private panOsc: OscillatorNode | null = null;
  private panAmbienceDepth: GainNode;
  private panMusicDepth: GainNode;

  constructor(ctx: BaseAudioContext, output: AudioNode) {
    this.ctx = ctx;
    this.output = output;

    this.noiseAmGain = ctx.createGain();
    this.noiseAmGain.gain.value = 1;
    this.musicAmGain = ctx.createGain();
    this.musicAmGain.gain.value = 1;

    this.amNoiseDepth = ctx.createGain();
    this.amNoiseDepth.gain.value = 0;
    this.amMusicDepth = ctx.createGain();
    this.amMusicDepth.gain.value = 0;
    this.amNoiseDepth.connect(this.noiseAmGain.gain);
    this.amMusicDepth.connect(this.musicAmGain.gain);

    this.ambienceBilateralPan = ctx.createStereoPanner();
    this.musicBilateralPan = ctx.createStereoPanner();

    this.panAmbienceDepth = ctx.createGain();
    this.panAmbienceDepth.gain.value = 0;
    this.panMusicDepth = ctx.createGain();
    this.panMusicDepth.gain.value = 0;
    this.panAmbienceDepth.connect(this.ambienceBilateralPan.pan);
    this.panMusicDepth.connect(this.musicBilateralPan.pan);
  }

  public update(ent: FocusynState['entrainment'], hzBias = 0) {
    this.updateBinaural(ent.binaural, hzBias);
    this.updateIsochronic(ent.isochronic, hzBias);
    this.updateMonaural(ent.monaural, hzBias);
    this.updatePhaseLockAM(ent.phaseLockAM, hzBias);
    this.updateBilateralPan(ent.bilateralPan);
  }

  private clampHz(hz: number) {
    return Math.max(0.5, Math.min(55, hz));
  }

  private updateBinaural(cfg: FocusynState['entrainment']['binaural'], hzBias: number) {
    const now = this.ctx.currentTime;
    const active = cfg.enabled && cfg.volume > 0.002;
    if (!active) {
      if (this.binaural) {
        const old = this.binaural;
        this.binaural = null;
        old.gain.gain.setTargetAtTime(0, now, 0.04);
        setTimeout(() => this.disposeBinaural(old), 150);
      }
      return;
    }

    if (this.binaural && this.binaural.timbre !== cfg.timbre) {
      this.disposeBinaural(this.binaural);
      this.binaural = null;
    }

    if (!this.binaural) {
      this.binaural = this.createBinaural(cfg.timbre);
    }

    const beat = this.clampHz(cfg.beatHz + hzBias);
    const leftBase = Math.max(40, cfg.carrierHz - beat / 2);
    const rightBase = Math.max(40, cfg.carrierHz + beat / 2);
    const ratios = this.getTimbreRatios(cfg.timbre);

    ratios.forEach((ratio, idx) => {
      this.binaural!.leftOscs[idx]?.frequency.setTargetAtTime(leftBase * ratio, now, 0.04);
      this.binaural!.rightOscs[idx]?.frequency.setTargetAtTime(rightBase * ratio, now, 0.04);
    });

    const w = Math.max(0, Math.min(1, cfg.width));
    this.binaural.leftPan.pan.setTargetAtTime(-w, now, 0.05);
    this.binaural.rightPan.pan.setTargetAtTime(w, now, 0.05);
    this.binaural.gain.gain.setTargetAtTime(cfg.volume * 0.55, now, 0.06);
  }

  private getTimbreRatios(timbre: BinauralTimbre): number[] {
    switch (timbre) {
      case 'warm':
        return [1, 2, 3];
      case 'bowl':
        return [1, 2.756];
      case 'organ':
        return [1, 1.5, 2];
      default:
        return [1];
    }
  }

  private getTimbreWeights(timbre: BinauralTimbre): number[] {
    switch (timbre) {
      case 'warm':
        return [0.78, 0.16, 0.06];
      case 'bowl':
        return [0.82, 0.18];
      case 'organ':
        return [0.68, 0.18, 0.14];
      default:
        return [1];
    }
  }

  private createBinaural(timbre: BinauralTimbre): BinauralNodes {
    const ratios = this.getTimbreRatios(timbre);
    const weights = this.getTimbreWeights(timbre);
    const leftOscs: OscillatorNode[] = [];
    const rightOscs: OscillatorNode[] = [];

    const leftPan = this.ctx.createStereoPanner();
    leftPan.pan.value = -0.9;
    const rightPan = this.ctx.createStereoPanner();
    rightPan.pan.value = 0.9;

    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    ratios.forEach((_, idx) => {
      const lOsc = this.ctx.createOscillator();
      lOsc.type = 'sine';
      const lG = this.ctx.createGain();
      lG.gain.value = weights[idx];
      lOsc.connect(lG);
      lG.connect(leftPan);
      lOsc.start();
      leftOscs.push(lOsc);

      const rOsc = this.ctx.createOscillator();
      rOsc.type = 'sine';
      const rG = this.ctx.createGain();
      rG.gain.value = weights[idx];
      rOsc.connect(rG);
      rG.connect(rightPan);
      rOsc.start();
      rightOscs.push(rOsc);
    });

    leftPan.connect(gain);
    rightPan.connect(gain);
    gain.connect(this.output);

    return { leftOscs, rightOscs, leftPan, rightPan, gain, timbre };
  }

  private disposeBinaural(nodes: BinauralNodes) {
    for (const o of [...nodes.leftOscs, ...nodes.rightOscs]) {
      try {
        o.stop();
        o.disconnect();
      } catch {
        // ignore
      }
    }
    try {
      nodes.leftPan.disconnect();
      nodes.rightPan.disconnect();
      nodes.gain.disconnect();
    } catch {
      // ignore
    }
  }

  private updateIsochronic(cfg: FocusynState['entrainment']['isochronic'], hzBias: number) {
    const now = this.ctx.currentTime;
    const active = cfg.enabled && cfg.volume > 0.002;
    if (!active) {
      if (this.isochronic) {
        const old = this.isochronic;
        this.isochronic = null;
        old.outGain.gain.setTargetAtTime(0, now, 0.04);
        setTimeout(() => this.disposeIsochronic(old), 150);
      }
      return;
    }

    if (!this.isochronic) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const gateGain = this.ctx.createGain();
      gateGain.gain.value = 0.5;

      const lfoOsc = this.ctx.createOscillator();
      lfoOsc.type = 'sine';
      const lfoShapeFilter = this.ctx.createBiquadFilter();
      lfoShapeFilter.type = 'lowpass';
      lfoShapeFilter.frequency.value = 180;

      const lfoDepth = this.ctx.createGain();
      lfoDepth.gain.value = 0.45;

      const outGain = this.ctx.createGain();
      outGain.gain.value = 0;

      lfoOsc.connect(lfoShapeFilter);
      lfoShapeFilter.connect(lfoDepth);
      lfoDepth.connect(gateGain.gain);

      osc.connect(gateGain);
      gateGain.connect(outGain);
      outGain.connect(this.output);

      osc.start();
      lfoOsc.start();
      this.isochronic = { osc, gateGain, lfoOsc, lfoDepth, lfoShapeFilter, outGain };
    }

    const pulseHz = this.clampHz(cfg.pulseHz + hzBias);
    // Use smooth rounded square/sine blend depending on softness & dutyCycle
    const isSoft = cfg.softness > 0.35;
    this.isochronic.lfoOsc.type = isSoft ? 'sine' : 'triangle';
    this.isochronic.lfoOsc.frequency.setTargetAtTime(pulseHz, now, 0.04);
    this.isochronic.lfoShapeFilter.frequency.setTargetAtTime(
      Math.max(pulseHz * 2.2, 220 * (1.2 - cfg.softness)),
      now,
      0.05,
    );
    const center = Math.max(0.25, Math.min(0.75, cfg.dutyCycle));
    this.isochronic.gateGain.gain.setTargetAtTime(center * 0.55, now, 0.04);
    this.isochronic.lfoDepth.gain.setTargetAtTime(center * 0.52, now, 0.04);
    this.isochronic.osc.frequency.setTargetAtTime(cfg.carrierHz, now, 0.04);
    this.isochronic.outGain.gain.setTargetAtTime(cfg.volume * 0.62, now, 0.06);
  }

  private disposeIsochronic(nodes: IsochronicNodes) {
    try {
      nodes.osc.stop();
      nodes.lfoOsc.stop();
      nodes.osc.disconnect();
      nodes.lfoOsc.disconnect();
      nodes.lfoShapeFilter.disconnect();
      nodes.lfoDepth.disconnect();
      nodes.gateGain.disconnect();
      nodes.outGain.disconnect();
    } catch {
      // ignore
    }
  }

  private updateMonaural(cfg: FocusynState['entrainment']['monaural'], hzBias: number) {
    const now = this.ctx.currentTime;
    const active = cfg.enabled && cfg.volume > 0.002;
    if (!active) {
      if (this.monaural) {
        const old = this.monaural;
        this.monaural = null;
        old.outGain.gain.setTargetAtTime(0, now, 0.04);
        setTimeout(() => {
          try {
            old.oscA.stop();
            old.oscB.stop();
            old.oscA.disconnect();
            old.oscB.disconnect();
            old.outGain.disconnect();
          } catch {
            // ignore
          }
        }, 150);
      }
      return;
    }

    if (!this.monaural) {
      const oscA = this.ctx.createOscillator();
      const oscB = this.ctx.createOscillator();
      oscA.type = 'sine';
      oscB.type = 'sine';
      const outGain = this.ctx.createGain();
      outGain.gain.value = 0;
      oscA.connect(outGain);
      oscB.connect(outGain);
      outGain.connect(this.output);
      oscA.start();
      oscB.start();
      this.monaural = { oscA, oscB, outGain };
    }

    const beat = this.clampHz(cfg.beatHz + hzBias);
    this.monaural.oscA.frequency.setTargetAtTime(Math.max(40, cfg.carrierHz - beat / 2), now, 0.04);
    this.monaural.oscB.frequency.setTargetAtTime(Math.max(40, cfg.carrierHz + beat / 2), now, 0.04);
    this.monaural.outGain.gain.setTargetAtTime(cfg.volume * 0.38, now, 0.06);
  }

  private updatePhaseLockAM(cfg: FocusynState['entrainment']['phaseLockAM'], hzBias: number) {
    const now = this.ctx.currentTime;
    if (!cfg.enabled || cfg.depth <= 0.01) {
      this.noiseAmGain.gain.setTargetAtTime(1, now, 0.08);
      this.musicAmGain.gain.setTargetAtTime(1, now, 0.08);
      this.amNoiseDepth.gain.setTargetAtTime(0, now, 0.08);
      this.amMusicDepth.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    if (!this.amOsc) {
      this.amOsc = this.ctx.createOscillator();
      this.amOsc.type = 'sine';
      this.amOsc.connect(this.amNoiseDepth);
      this.amOsc.connect(this.amMusicDepth);
      this.amOsc.start();
    }

    this.amOsc.type = cfg.shape === 'softPulse' ? 'triangle' : 'sine';
    this.amOsc.frequency.setTargetAtTime(this.clampHz(cfg.rateHz + hzBias), now, 0.06);

    // Offset + depth + loudness makeup compensation so AM never causes an overall drop
    const depth = Math.max(0, Math.min(0.92, cfg.depth));
    const makeup = 1 / Math.max(0.58, 1 - depth * 0.42);
    const applyNoise = cfg.target === 'noise' || cfg.target === 'both';
    const applyMusic = cfg.target === 'music' || cfg.target === 'both';

    this.noiseAmGain.gain.setTargetAtTime(applyNoise ? (1 - depth * 0.5) * makeup : 1, now, 0.06);
    this.amNoiseDepth.gain.setTargetAtTime(applyNoise ? depth * 0.5 * makeup : 0, now, 0.06);

    this.musicAmGain.gain.setTargetAtTime(applyMusic ? (1 - depth * 0.5) * makeup : 1, now, 0.06);
    this.amMusicDepth.gain.setTargetAtTime(applyMusic ? depth * 0.5 * makeup : 0, now, 0.06);
  }

  private updateBilateralPan(cfg: FocusynState['entrainment']['bilateralPan']) {
    const now = this.ctx.currentTime;
    if (!cfg.enabled || cfg.depth <= 0.01) {
      this.panAmbienceDepth.gain.setTargetAtTime(0, now, 0.08);
      this.panMusicDepth.gain.setTargetAtTime(0, now, 0.08);
      this.ambienceBilateralPan.pan.setTargetAtTime(0, now, 0.08);
      this.musicBilateralPan.pan.setTargetAtTime(0, now, 0.08);
      return;
    }

    if (!this.panOsc) {
      this.panOsc = this.ctx.createOscillator();
      this.panOsc.type = 'sine';
      this.panOsc.connect(this.panAmbienceDepth);
      this.panOsc.connect(this.panMusicDepth);
      this.panOsc.start();
    }

    this.panOsc.frequency.setTargetAtTime(Math.max(0.03, Math.min(0.8, cfg.rateHz)), now, 0.08);
    const applyAmb = cfg.target === 'ambience' || cfg.target === 'both';
    const applyMus = cfg.target === 'music' || cfg.target === 'both';

    this.panAmbienceDepth.gain.setTargetAtTime(applyAmb ? cfg.depth : 0, now, 0.08);
    this.panMusicDepth.gain.setTargetAtTime(applyMus ? cfg.depth : 0, now, 0.08);
  }

  public dispose() {
    if (this.binaural) this.disposeBinaural(this.binaural);
    if (this.isochronic) this.disposeIsochronic(this.isochronic);
    if (this.monaural) {
      try {
        this.monaural.oscA.stop();
        this.monaural.oscB.stop();
      } catch {
        // ignore
      }
    }
    try {
      this.amOsc?.stop();
      this.panOsc?.stop();
    } catch {
      // ignore
    }
  }
}
