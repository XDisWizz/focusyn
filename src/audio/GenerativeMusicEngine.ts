import { FocusynState, GenerativeScale } from '../types/audio';

const SCALE_INTERVALS: Record<GenerativeScale, number[]> = {
  lydian: [0, 2, 4, 6, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  pentatonic: [0, 2, 4, 7, 9],
  hirajoshi: [0, 2, 3, 7, 8],
  justDrone: [0, 7, 12, 19, 24],
  subHarmonic: [0, 5, 7, 12, 14],
};

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Generates a lush stereo impulse response mathematically for ConvolverNode reverb.
 */
function createReverbImpulse(ctx: BaseAudioContext, seconds = 3.2, decay = 2.6): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * seconds);
  const impulse = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let prev = 0;
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      const white = (Math.random() * 2 - 1) * env;
      // Gentle damping on reverb tail
      prev = prev * 0.45 + white * 0.55;
      data[i] = prev * 0.65;
    }
  }
  return impulse;
}

/**
 * Algorithmic ambient synthesizer using a lookahead Web Audio scheduler,
 * Markov harmonic chord degrees, 4 polyphonic synth voices, stereo Convolver reverb,
 * and ping-pong filtered feedback delay.
 */
export class GenerativeMusicEngine {
  private ctx: BaseAudioContext;
  private cfg: FocusynState['generative'];
  private isPlaying = false;
  private timerId: number | null = null;
  private nextStepTime = 0;
  private stepCount = 0;
  private currentDegree = 0;

  private masterGain: GainNode;
  private warmthFilter: BiquadFilterNode;
  private dryGain: GainNode;
  private reverbNode: ConvolverNode;
  private reverbGain: GainNode;
  private delayLeft: DelayNode;
  private delayRight: DelayNode;
  private delayFeedback: GainNode;
  private delayWet: GainNode;

  constructor(ctx: BaseAudioContext, output: AudioNode, initial: FocusynState['generative']) {
    this.ctx = ctx;
    this.cfg = initial;

    this.warmthFilter = ctx.createBiquadFilter();
    this.warmthFilter.type = 'lowpass';
    this.warmthFilter.frequency.value = 3400;
    this.warmthFilter.Q.value = 0.6;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0;

    this.dryGain = ctx.createGain();
    this.dryGain.gain.value = 0.72;

    this.reverbNode = ctx.createConvolver();
    this.reverbNode.buffer = createReverbImpulse(ctx, 3.2, 2.5);
    this.reverbGain = ctx.createGain();
    this.reverbGain.gain.value = 0.5;

    // Cross-coupled stereo feedback delay
    this.delayLeft = ctx.createDelay(2.0);
    this.delayLeft.delayTime.value = 0.375;
    this.delayRight = ctx.createDelay(2.0);
    this.delayRight.delayTime.value = 0.56;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 1900;
    this.delayFeedback = ctx.createGain();
    this.delayFeedback.gain.value = 0.38;
    this.delayWet = ctx.createGain();
    this.delayWet.gain.value = 0.25;

    const merger = ctx.createChannelMerger(2);
    this.delayLeft.connect(merger, 0, 0);
    this.delayRight.connect(merger, 0, 1);
    merger.connect(this.delayWet);

    this.delayLeft.connect(delayFilter);
    delayFilter.connect(this.delayFeedback);
    this.delayFeedback.connect(this.delayRight);
    this.delayRight.connect(this.delayFeedback);

    this.warmthFilter.connect(this.dryGain);
    this.warmthFilter.connect(this.reverbNode);
    this.warmthFilter.connect(this.delayLeft);

    this.reverbNode.connect(this.reverbGain);
    this.dryGain.connect(this.masterGain);
    this.reverbGain.connect(this.masterGain);
    this.delayWet.connect(this.masterGain);
    this.masterGain.connect(output);

    this.update(initial);
  }

  public update(cfg: FocusynState['generative']) {
    this.cfg = cfg;
    const now = this.ctx.currentTime;
    const activeVol = cfg.enabled ? cfg.volume * 0.75 : 0;
    this.masterGain.gain.setTargetAtTime(activeVol, now, 0.08);
    // Warmth 1 = dark cozy 950Hz, 0 = bright 8000Hz
    const cutoff = 950 + Math.pow(1 - cfg.warmth, 1.5) * 7200;
    this.warmthFilter.frequency.setTargetAtTime(cutoff, now, 0.08);
    this.reverbGain.gain.setTargetAtTime(cfg.reverbMix * 0.78, now, 0.08);
    this.delayWet.gain.setTargetAtTime(cfg.delayMix * 0.55, now, 0.08);
    const beatSec = 60 / Math.max(40, cfg.bpm);
    this.delayLeft.delayTime.setTargetAtTime(Math.min(1.5, beatSec * 0.75), now, 0.1);
    this.delayRight.delayTime.setTargetAtTime(Math.min(1.5, beatSec * 1.125), now, 0.1);
  }

  public start() {
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.nextStepTime = this.ctx.currentTime + 0.05;
    this.timerId = window.setInterval(() => this.schedulerTick(), 45);
  }

  public stop() {
    this.isPlaying = false;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private schedulerTick() {
    if (!this.isPlaying || !this.cfg.enabled || this.cfg.volume <= 0.002) {
      this.nextStepTime = this.ctx.currentTime + 0.1;
      return;
    }

    const stepDur = 60 / Math.max(40, this.cfg.bpm) / 2; // eighth-note grid
    while (this.nextStepTime < this.ctx.currentTime + 0.22) {
      this.scheduleStep(this.nextStepTime, stepDur);
      this.nextStepTime += stepDur;
      this.stepCount++;
    }
  }

  private pickScaleNote(octaveOffset: number, degreeOverride?: number): number {
    const intervals = SCALE_INTERVALS[this.cfg.scale];
    const deg = degreeOverride ?? Math.floor(Math.random() * intervals.length);
    const wrappedIdx = ((deg % intervals.length) + intervals.length) % intervals.length;
    const extraOct = Math.floor(deg / intervals.length);
    return this.cfg.rootNote + octaveOffset * 12 + extraOct * 12 + intervals[wrappedIdx];
  }

  private advanceMarkovDegree() {
    const intervals = SCALE_INTERVALS[this.cfg.scale];
    const moves = this.cfg.complexity > 0.5 ? [-2, -1, 0, 1, 2, 3] : [-1, 0, 1, 2];
    const delta = moves[Math.floor(Math.random() * moves.length)];
    this.currentDegree = (this.currentDegree + delta + intervals.length) % intervals.length;
  }

  private scheduleStep(time: number, stepDur: number) {
    const { voices, density } = this.cfg;

    // Every 16 steps (2 bars), move Markov chord center & spawn pad + bass
    if (this.stepCount % 16 === 0) {
      this.advanceMarkovDegree();
      const padDur = stepDur * 15.5;
      if (voices.pad > 0.02) {
        const root = this.pickScaleNote(0, this.currentDegree);
        const fifth = this.pickScaleNote(0, this.currentDegree + 2);
        const ninth = this.pickScaleNote(1, this.currentDegree + 1);
        this.triggerPadVoice(midiToFreq(root), time, padDur, voices.pad * 0.13, -0.25);
        this.triggerPadVoice(midiToFreq(fifth), time, padDur, voices.pad * 0.1, 0.25);
        if (this.cfg.complexity > 0.3) {
          this.triggerPadVoice(midiToFreq(ninth), time + 0.2, padDur * 0.9, voices.pad * 0.075, 0);
        }
      }
      if (voices.bass > 0.02) {
        const bassMidi = this.pickScaleNote(-1, this.currentDegree);
        this.triggerBassVoice(midiToFreq(bassMidi), time, stepDur * 14, voices.bass * 0.18);
      }
    }

    // Felt pluck / soft electric piano
    if (voices.pluck > 0.02 && Math.random() < 0.18 + density * 0.45) {
      const degOffset = Math.floor(Math.random() * 4);
      const oct = Math.random() < 0.65 ? 1 : 0;
      const freq = midiToFreq(this.pickScaleNote(oct, this.currentDegree + degOffset));
      this.triggerPluckVoice(freq, time, 1.8 + Math.random() * 1.4, voices.pluck * 0.15);
    }

    // High crystalline shimmer chimes
    if (voices.shimmer > 0.02 && this.stepCount % 2 === 0 && Math.random() < 0.1 + density * 0.28) {
      const freq = midiToFreq(this.pickScaleNote(2, this.currentDegree + Math.floor(Math.random() * 5)));
      this.triggerShimmerVoice(freq, time, 2.8, voices.shimmer * 0.065);
    }
  }

  private triggerPadVoice(freq: number, time: number, dur: number, amp: number, panVal: number) {
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 1.003, time);

    const g = this.ctx.createGain();
    const atk = Math.min(2.4, dur * 0.35);
    const rel = Math.min(2.8, dur * 0.4);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(amp, time + atk);
    g.gain.setValueAtTime(amp * 0.85, time + Math.max(atk, dur - rel));
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    const pan = this.ctx.createStereoPanner();
    pan.pan.value = panVal;

    osc1.connect(g);
    osc2.connect(g);
    g.connect(pan);
    pan.connect(this.warmthFilter);

    osc1.start(time);
    osc2.start(time);
    osc1.stop(time + dur + 0.05);
    osc2.stop(time + dur + 0.05);
  }

  private triggerBassVoice(freq: number, time: number, dur: number, amp: number) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(amp, time + 1.2);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(g);
    g.connect(this.warmthFilter);
    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  private triggerPluckVoice(freq: number, time: number, dur: number, amp: number) {
    const osc = this.ctx.createOscillator();
    const sub = this.ctx.createOscillator();
    osc.type = 'triangle';
    sub.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    sub.frequency.setValueAtTime(freq * 2, time);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(4800, freq * 4.5), time);
    lp.frequency.exponentialRampToValueAtTime(Math.max(260, freq * 1.1), time + dur * 0.7);

    const subG = this.ctx.createGain();
    subG.gain.value = 0.25;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(amp, time + 0.018);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    const pan = this.ctx.createStereoPanner();
    pan.pan.value = Math.random() * 0.9 - 0.45;

    osc.connect(lp);
    sub.connect(subG);
    subG.connect(lp);
    lp.connect(g);
    g.connect(pan);
    pan.connect(this.warmthFilter);

    osc.start(time);
    sub.start(time);
    osc.stop(time + dur + 0.05);
    sub.stop(time + dur + 0.05);
  }

  private triggerShimmerVoice(freq: number, time: number, dur: number, amp: number) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(amp, time + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.4 - 0.7;
    osc.connect(g);
    g.connect(pan);
    pan.connect(this.warmthFilter);
    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  public dispose() {
    this.stop();
    try {
      this.masterGain.disconnect();
      this.warmthFilter.disconnect();
      this.reverbNode.disconnect();
      this.delayLeft.disconnect();
      this.delayRight.disconnect();
    } catch {
      // ignore
    }
  }
}
