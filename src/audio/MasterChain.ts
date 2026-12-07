import { CALIBRATION_FREQUENCIES, EQ_FREQUENCIES, FocusynState } from '../types/audio';

function createSoftWarmthCurve(amount: number): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  const drive = 1 + amount * 2.4;
  const norm = Math.tanh(drive);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = Math.tanh(x * drive) / norm;
  }
  return curve;
}

/**
 * Interpolates 6 hearing calibration offsets [125, 250, 500, 1k, 2k, 4k]
 * across the 10 graphic EQ bands [31..16k].
 */
function interpolateCalibrationToEq(offsets: number[]): number[] {
  return EQ_FREQUENCIES.map((freq) => {
    if (freq <= CALIBRATION_FREQUENCIES[0]) return offsets[0] ?? 0;
    const lastIdx = CALIBRATION_FREQUENCIES.length - 1;
    if (freq >= CALIBRATION_FREQUENCIES[lastIdx]) return (offsets[lastIdx] ?? 0) * 0.75;

    for (let i = 0; i < lastIdx; i++) {
      const f0 = CALIBRATION_FREQUENCIES[i];
      const f1 = CALIBRATION_FREQUENCIES[i + 1];
      if (freq >= f0 && freq <= f1) {
        const t = Math.log2(freq / f0) / Math.log2(f1 / f0);
        return (offsets[i] ?? 0) * (1 - t) + (offsets[i + 1] ?? 0) * t;
      }
    }
    return 0;
  });
}

export class MasterChain {
  private ctx: BaseAudioContext;
  public readonly input: GainNode;
  private eqFilters: BiquadFilterNode[];
  private notchFilter: BiquadFilterNode;
  private warmthShaper: WaveShaperNode;
  private widthSplitter: ChannelSplitterNode;
  private widthMerger: ChannelMergerNode;
  private makeupGain: GainNode;
  private midGain: GainNode;
  private sideGain: GainNode;
  private limiter: DynamicsCompressorNode;
  private masterGain: GainNode;
  public readonly analyser: AnalyserNode | null;
  private calOsc: OscillatorNode | null = null;
  private calGain: GainNode | null = null;
  private lastWarmth = -1;

  constructor(ctx: BaseAudioContext, withAnalyser = true) {
    this.ctx = ctx;
    this.input = ctx.createGain();
    this.input.gain.value = 1;

    this.eqFilters = EQ_FREQUENCIES.map((freq, idx) => {
      const f = ctx.createBiquadFilter();
      f.type = idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
      f.frequency.value = freq;
      f.Q.value = 1.1;
      f.gain.value = 0;
      return f;
    });

    this.notchFilter = ctx.createBiquadFilter();
    this.notchFilter.type = 'peaking';
    this.notchFilter.frequency.value = 4200;
    this.notchFilter.Q.value = 8;
    this.notchFilter.gain.value = 0;

    this.warmthShaper = ctx.createWaveShaper();
    this.warmthShaper.oversample = '2x';
    this.warmthShaper.curve = createSoftWarmthCurve(0.28);

    // Mid-Side stereo width matrix
    this.widthSplitter = ctx.createChannelSplitter(2);
    this.widthMerger = ctx.createChannelMerger(2);
    this.midGain = ctx.createGain();
    this.sideGain = ctx.createGain();
    this.midGain.gain.value = 1;
    this.sideGain.gain.value = 1;

    // Simple safe stereo cross-matrix: L_out = L*(0.5+0.5w) + R*(0.5-0.5w)
    const lToL = ctx.createGain();
    const rToL = ctx.createGain();
    const rToR = ctx.createGain();
    const lToR = ctx.createGain();
    this.midGain = lToL; // direct path gain
    this.sideGain = rToL; // cross-bleed gain (stored for updates)
    lToL.gain.value = 1;
    rToR.gain.value = 1;
    rToL.gain.value = 0;
    lToR.gain.value = 0;
    // Keep references on internal fields by connecting clean stereo pass-through + crossfeed
    this.widthSplitter.connect(lToL, 0);
    this.widthSplitter.connect(rToL, 1);
    this.widthSplitter.connect(rToR, 1);
    this.widthSplitter.connect(lToR, 0);
    lToL.connect(this.widthMerger, 0, 0);
    rToL.connect(this.widthMerger, 0, 0);
    rToR.connect(this.widthMerger, 0, 1);
    lToR.connect(this.widthMerger, 0, 1);
    (this as unknown as { widthNodes: GainNode[] }).widthNodes = [lToL, rToR, rToL, lToR];

    this.makeupGain = ctx.createGain();
    this.makeupGain.gain.value = 1.35;

    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -1.5;
    this.limiter.knee.value = 6;
    this.limiter.ratio.value = 14;
    this.limiter.attack.value = 0.002;
    this.limiter.release.value = 0.12;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0;

    // Wire chain
    let prev: AudioNode = this.input;
    for (const eq of this.eqFilters) {
      prev.connect(eq);
      prev = eq;
    }
    prev.connect(this.notchFilter);
    this.notchFilter.connect(this.warmthShaper);
    this.warmthShaper.connect(this.widthSplitter);
    this.widthMerger.connect(this.makeupGain);
    this.makeupGain.connect(this.limiter);
    this.limiter.connect(this.masterGain);

    if (withAnalyser && 'createAnalyser' in ctx) {
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.82;
      this.masterGain.connect(this.analyser);
      this.analyser.connect(ctx.destination);
    } else {
      this.analyser = null;
      this.masterGain.connect(ctx.destination);
    }
  }

  public update(state: FocusynState, isPlaying: boolean, eqAnimateOffsets: number[] = []) {
    const now = this.ctx.currentTime;

    // EQ + Calibration + Organic EQ Animate
    const calCurve = state.calibration.enabled
      ? interpolateCalibrationToEq(state.calibration.offsets)
      : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];

    this.eqFilters.forEach((f, i) => {
      const totalDb = Math.max(
        -18,
        Math.min(18, (state.eq.bands[i] ?? 0) + (calCurve[i] ?? 0) + (eqAnimateOffsets[i] ?? 0)),
      );
      f.gain.setTargetAtTime(totalDb, now, 0.08);
    });

    // Tinnitus Notch (use 0 dB peaking passthrough when disabled; low-Q notch would attenuate whole spectrum)
    if (state.calibration.notchEnabled) {
      if (this.notchFilter.type !== 'notch') this.notchFilter.type = 'notch';
      this.notchFilter.frequency.setTargetAtTime(state.calibration.notchHz, now, 0.05);
      this.notchFilter.Q.setTargetAtTime(state.calibration.notchQ, now, 0.05);
    } else {
      if (this.notchFilter.type !== 'peaking') this.notchFilter.type = 'peaking';
      this.notchFilter.gain.setTargetAtTime(0, now, 0.02);
    }

    // Warmth saturation
    if (Math.abs(state.master.warmth - this.lastWarmth) > 0.01) {
      this.lastWarmth = state.master.warmth;
      this.warmthShaper.curve = createSoftWarmthCurve(state.master.warmth);
    }

    // Stereo width [0..1.5]
    const w = state.master.stereoWidth;
    const widthNodes = (this as unknown as { widthNodes: GainNode[] }).widthNodes;
    const direct = 0.5 + 0.5 * w;
    const cross = 0.5 - 0.5 * w;
    widthNodes[0].gain.setTargetAtTime(direct, now, 0.06);
    widthNodes[1].gain.setTargetAtTime(direct, now, 0.06);
    widthNodes[2].gain.setTargetAtTime(cross, now, 0.06);
    widthNodes[3].gain.setTargetAtTime(cross, now, 0.06);

    // Safe limiter toggle (keeps a gentle anti-clipping ceiling when off)
    this.limiter.ratio.setTargetAtTime(state.master.safeLimiter ? 14 : 3.0, now, 0.05);

    // Master output gain with smooth fade and balanced loudness curve
    const target = isPlaying && !state.master.muted ? Math.pow(state.master.volume, 1.15) * 1.05 : 0;
    const tau = Math.max(0.06, state.master.fadeSeconds * 0.32);
    this.masterGain.gain.setTargetAtTime(target, now, tau);
  }

  public playTransitionChime() {
    const now = this.ctx.currentTime;
    const partials = [528, 1056, 1584];
    partials.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = this.ctx.createGain();
      const peak = idx === 0 ? 0.22 : idx === 1 ? 0.08 : 0.03;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.6 - idx * 0.5);
      osc.connect(g);
      g.connect(this.limiter);
      osc.start(now);
      osc.stop(now + 2.7);
    });
  }

  public startCalibrationTone(hz: number, gainVal = 0.08) {
    this.stopCalibrationTone();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = hz;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainVal, now + 0.08);
    osc.connect(g);
    g.connect(this.limiter);
    osc.start(now);
    this.calOsc = osc;
    this.calGain = g;
  }

  public updateCalibrationToneGain(gainVal: number) {
    if (!this.calGain) return;
    this.calGain.gain.setTargetAtTime(Math.max(0.0005, Math.min(0.25, gainVal)), this.ctx.currentTime, 0.04);
  }

  public stopCalibrationTone() {
    if (this.calOsc && this.calGain) {
      const osc = this.calOsc;
      const g = this.calGain;
      this.calOsc = null;
      this.calGain = null;
      const now = this.ctx.currentTime;
      g.gain.setTargetAtTime(0, now, 0.03);
      setTimeout(() => {
        try {
          osc.stop();
          osc.disconnect();
          g.disconnect();
        } catch {
          // ignore
        }
      }, 120);
    }
  }

  public dispose() {
    this.stopCalibrationTone();
    try {
      this.masterGain.disconnect();
      this.limiter.disconnect();
    } catch {
      // ignore
    }
  }
}
