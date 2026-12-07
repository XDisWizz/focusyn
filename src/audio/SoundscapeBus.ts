import { LayerChannelState, SOUNDSCAPE_IDS, SoundscapeId } from '../types/audio';
import { toneToFrequency } from './NoiseBus';
import { createColoredNoiseBuffer } from './worklets/dspWorkletCode';

interface ActiveSoundscape {
  toneFilter: BiquadFilterNode;
  panner: StereoPannerNode;
  gain: GainNode;
  cleanup: () => void;
}

/**
 * 100% procedural Web Audio generators for 12 distinct focus soundscapes.
 * Each generator only runs while its volume > 0.002 and tears down cleanly when muted.
 */
export class SoundscapeBus {
  private ctx: BaseAudioContext;
  private output: AudioNode;
  private useWorklet: boolean;
  private active = new Map<SoundscapeId, ActiveSoundscape>();

  constructor(ctx: BaseAudioContext, output: AudioNode, useWorklet: boolean) {
    this.ctx = ctx;
    this.output = output;
    this.useWorklet = useWorklet;
  }

  public setUseWorklet(useWorklet: boolean) {
    this.useWorklet = useWorklet;
  }

  public update(
    soundscapes: Record<SoundscapeId, LayerChannelState>,
    driftOffsets: Partial<Record<SoundscapeId, number>>,
    brightnessBias = 0,
  ) {
    const now = this.ctx.currentTime;
    for (const id of SOUNDSCAPE_IDS) {
      const cfg = soundscapes[id];
      const existing = this.active.get(id);
      const shouldRun = cfg.volume > 0.002;

      if (!shouldRun) {
        if (existing) {
          existing.gain.gain.setTargetAtTime(0, now, 0.04);
          this.active.delete(id);
          setTimeout(() => existing.cleanup(), 160);
        }
        continue;
      }

      let sc = existing;
      if (!sc) {
        sc = this.createSoundscape(id);
        this.active.set(id, sc);
      }

      const driftMul = cfg.drift ? 1 + (driftOffsets[id] ?? 0) : 1;
      const targetVol = Math.max(0, Math.min(1, cfg.volume * driftMul)) * 0.85;
      sc.gain.gain.setTargetAtTime(targetVol, now, 0.06);
      sc.panner.pan.setTargetAtTime(Math.max(-1, Math.min(1, cfg.pan)), now, 0.06);
      sc.toneFilter.frequency.setTargetAtTime(toneToFrequency(cfg.tone, brightnessBias), now, 0.07);
    }
  }

  private spawnNoise(type: 'white' | 'pink' | 'brown' | 'velvet'): { node: AudioNode; stop: () => void } {
    if (this.useWorklet && typeof AudioWorkletNode !== 'undefined') {
      const w = new AudioWorkletNode(this.ctx, 'focusyn-noise-processor', {
        numberOfInputs: 0,
        numberOfOutputs: 1,
        outputChannelCount: [2],
        processorOptions: { type },
      });
      return { node: w, stop: () => w.disconnect() };
    }
    const src = this.ctx.createBufferSource();
    src.buffer = createColoredNoiseBuffer(this.ctx, type, 12);
    src.loop = true;
    src.start();
    return {
      node: src,
      stop: () => {
        try {
          src.stop();
        } catch {
          // ignore
        }
        src.disconnect();
      },
    };
  }

  private createSoundscape(id: SoundscapeId): ActiveSoundscape {
    const toneFilter = this.ctx.createBiquadFilter();
    toneFilter.type = 'lowpass';
    toneFilter.frequency.value = 10000;
    toneFilter.Q.value = 0.6;

    const panner = this.ctx.createStereoPanner();
    const gain = this.ctx.createGain();
    gain.gain.value = 0;

    toneFilter.connect(panner);
    panner.connect(gain);
    gain.connect(this.output);

    const stopCallbacks: Array<() => void> = [];
    const intervals: number[] = [];
    const nodes: AudioNode[] = [toneFilter, panner, gain];

    const track = <T extends AudioNode>(n: T): T => {
      nodes.push(n);
      return n;
    };

    const makeLfo = (hz: number, depth: number, param: AudioParam) => {
      const osc = track(this.ctx.createOscillator());
      osc.type = 'sine';
      osc.frequency.value = hz;
      const g = track(this.ctx.createGain());
      g.gain.value = depth;
      osc.connect(g);
      g.connect(param);
      osc.start();
      stopCallbacks.push(() => {
        try {
          osc.stop();
        } catch {
          // ignore
        }
      });
      return osc;
    };

    switch (id) {
      case 'heavyRain': {
        const bed = this.spawnNoise('pink');
        stopCallbacks.push(bed.stop);
        const bp = track(this.ctx.createBiquadFilter());
        bp.type = 'bandpass';
        bp.frequency.value = 1450;
        bp.Q.value = 0.45;
        const bedGain = track(this.ctx.createGain());
        bedGain.gain.value = 0.85;
        makeLfo(0.08, 0.14, bedGain.gain);
        bed.node.connect(bp);
        bp.connect(bedGain);
        bedGain.connect(toneFilter);

        // Droplet texture
        const drops = this.spawnNoise('white');
        stopCallbacks.push(drops.stop);
        const hp = track(this.ctx.createBiquadFilter());
        hp.type = 'bandpass';
        hp.frequency.value = 3400;
        hp.Q.value = 1.4;
        const dropGain = track(this.ctx.createGain());
        dropGain.gain.value = 0.24;
        makeLfo(0.13, 380, hp.frequency);
        drops.node.connect(hp);
        hp.connect(dropGain);
        dropGain.connect(toneFilter);
        break;
      }

      case 'windowRain': {
        const bed = this.spawnNoise('pink');
        stopCallbacks.push(bed.stop);
        const lp = track(this.ctx.createBiquadFilter());
        lp.type = 'lowpass';
        lp.frequency.value = 1350;
        lp.Q.value = 0.7;
        const g = track(this.ctx.createGain());
        g.gain.value = 0.85;
        makeLfo(0.06, 0.12, g.gain);
        bed.node.connect(lp);
        lp.connect(g);
        g.connect(toneFilter);

        // Occasional window glass droplet taps
        const tapTimer = window.setInterval(() => {
          const now = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const tapGain = this.ctx.createGain();
          const pan = this.ctx.createStereoPanner();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(650 + Math.random() * 1400, now);
          osc.frequency.exponentialRampToValueAtTime(320 + Math.random() * 400, now + 0.04);
          pan.pan.value = Math.random() * 1.4 - 0.7;
          const amp = 0.015 + Math.random() * 0.025;
          tapGain.gain.setValueAtTime(0.0001, now);
          tapGain.gain.linearRampToValueAtTime(amp, now + 0.004);
          tapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
          osc.connect(tapGain);
          tapGain.connect(pan);
          pan.connect(toneFilter);
          osc.start(now);
          osc.stop(now + 0.07);
        }, 280);
        intervals.push(tapTimer);
        break;
      }

      case 'thunder': {
        // Subtle rain air bed + random deep rolling thunderclaps
        const air = this.spawnNoise('brown');
        stopCallbacks.push(air.stop);
        const airLp = track(this.ctx.createBiquadFilter());
        airLp.type = 'lowpass';
        airLp.frequency.value = 260;
        const airGain = track(this.ctx.createGain());
        airGain.gain.value = 0.35;
        air.node.connect(airLp);
        airLp.connect(airGain);
        airGain.connect(toneFilter);

        const triggerThunder = () => {
          const now = this.ctx.currentTime;
          const rumble = this.spawnNoise('brown');
          const lp = this.ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.setValueAtTime(95, now);
          lp.frequency.linearRampToValueAtTime(280 + Math.random() * 160, now + 0.35);
          lp.frequency.exponentialRampToValueAtTime(65, now + 6.5);

          const env = this.ctx.createGain();
          const peak = 0.65 + Math.random() * 0.45;
          env.gain.setValueAtTime(0.0001, now);
          env.gain.linearRampToValueAtTime(peak, now + 0.28);
          env.gain.linearRampToValueAtTime(peak * 0.55, now + 1.4);
          env.gain.linearRampToValueAtTime(peak * 0.72, now + 2.1);
          env.gain.exponentialRampToValueAtTime(0.0005, now + 7.2);

          const pan = this.ctx.createStereoPanner();
          pan.pan.value = Math.random() * 1.2 - 0.6;

          rumble.node.connect(lp);
          lp.connect(env);
          env.connect(pan);
          pan.connect(toneFilter);
          setTimeout(() => rumble.stop(), 7500);
        };

        // Trigger initial soft roll quickly so user hears feedback
        const initialTimer = window.setTimeout(triggerThunder, 600);
        stopCallbacks.push(() => clearTimeout(initialTimer));

        const thunderInterval = window.setInterval(() => {
          if (Math.random() < 0.55) triggerThunder();
        }, 7000);
        intervals.push(thunderInterval);
        break;
      }

      case 'ocean': {
        // Two out-of-phase slow-LFO waves
        const n1 = this.spawnNoise('pink');
        const n2 = this.spawnNoise('brown');
        stopCallbacks.push(n1.stop, n2.stop);

        const f1 = track(this.ctx.createBiquadFilter());
        f1.type = 'lowpass';
        f1.frequency.value = 720;
        f1.Q.value = 0.9;
        makeLfo(0.085, 480, f1.frequency);

        const g1 = track(this.ctx.createGain());
        g1.gain.value = 0.45;
        makeLfo(0.085, 0.36, g1.gain);

        const f2 = track(this.ctx.createBiquadFilter());
        f2.type = 'lowpass';
        f2.frequency.value = 340;
        const g2 = track(this.ctx.createGain());
        g2.gain.value = 0.55;
        makeLfo(0.055, 0.25, g2.gain);

        n1.node.connect(f1);
        f1.connect(g1);
        g1.connect(toneFilter);

        n2.node.connect(f2);
        f2.connect(g2);
        g2.connect(toneFilter);
        break;
      }

      case 'wind': {
        const w1 = this.spawnNoise('pink');
        const w2 = this.spawnNoise('brown');
        stopCallbacks.push(w1.stop, w2.stop);

        const bp1 = track(this.ctx.createBiquadFilter());
        bp1.type = 'bandpass';
        bp1.frequency.value = 460;
        bp1.Q.value = 3.2;
        makeLfo(0.07, 210, bp1.frequency);

        const bp2 = track(this.ctx.createBiquadFilter());
        bp2.type = 'bandpass';
        bp2.frequency.value = 820;
        bp2.Q.value = 2.4;
        makeLfo(0.11, 310, bp2.frequency);

        const g1 = track(this.ctx.createGain());
        g1.gain.value = 0.72;
        makeLfo(0.09, 0.28, g1.gain);

        const g2 = track(this.ctx.createGain());
        g2.gain.value = 0.45;
        makeLfo(0.05, 0.2, g2.gain);

        w1.node.connect(bp1);
        bp1.connect(g1);
        g1.connect(toneFilter);

        w2.node.connect(bp2);
        bp2.connect(g2);
        g2.connect(toneFilter);
        break;
      }

      case 'fireplace': {
        const roar = this.spawnNoise('brown');
        stopCallbacks.push(roar.stop);
        const lp = track(this.ctx.createBiquadFilter());
        lp.type = 'lowpass';
        lp.frequency.value = 340;
        const roarGain = track(this.ctx.createGain());
        roarGain.gain.value = 0.75;
        makeLfo(0.35, 0.14, roarGain.gain);
        roar.node.connect(lp);
        lp.connect(roarGain);
        roarGain.connect(toneFilter);

        // Stochastic crackles
        const crackleTimer = window.setInterval(() => {
          const bursts = 1 + (Math.random() < 0.35 ? 1 : 0);
          for (let i = 0; i < bursts; i++) {
            const delay = Math.random() * 0.14;
            const now = this.ctx.currentTime + delay;
            const buf = this.ctx.createBuffer(1, 512, this.ctx.sampleRate);
            const ch = buf.getChannelData(0);
            for (let s = 0; s < 512; s++) {
              ch[s] = (Math.random() * 2 - 1) * Math.exp(-s / 70);
            }
            const src = this.ctx.createBufferSource();
            src.buffer = buf;
            const hp = this.ctx.createBiquadFilter();
            hp.type = 'bandpass';
            hp.frequency.value = 1800 + Math.random() * 4200;
            hp.Q.value = 1.6;
            const g = this.ctx.createGain();
            g.gain.value = 0.12 + Math.random() * 0.25;
            const pan = this.ctx.createStereoPanner();
            pan.pan.value = Math.random() * 1.1 - 0.55;
            src.connect(hp);
            hp.connect(g);
            g.connect(pan);
            pan.connect(toneFilter);
            src.start(now);
          }
        }, 160);
        intervals.push(crackleTimer);
        break;
      }

      case 'cafe': {
        // Multi-band formant murmur (unintelligible warm chatter) + cup clinks
        const chatter = this.spawnNoise('pink');
        stopCallbacks.push(chatter.stop);

        const formants = [
          { freq: 380, q: 2.2, lfo: 0.42, gain: 0.35, pan: -0.35 },
          { freq: 680, q: 2.8, lfo: 0.67, gain: 0.32, pan: 0.32 },
          { freq: 1180, q: 3.1, lfo: 0.53, gain: 0.24, pan: -0.15 },
          { freq: 1850, q: 2.6, lfo: 0.81, gain: 0.14, pan: 0.22 },
        ];
        for (const fm of formants) {
          const bp = track(this.ctx.createBiquadFilter());
          bp.type = 'bandpass';
          bp.frequency.value = fm.freq;
          bp.Q.value = fm.q;
          const pan = track(this.ctx.createStereoPanner());
          pan.pan.value = fm.pan;
          const g = track(this.ctx.createGain());
          g.gain.value = fm.gain;
          makeLfo(fm.lfo, fm.gain * 0.55, g.gain);
          chatter.node.connect(bp);
          bp.connect(g);
          g.connect(pan);
          pan.connect(toneFilter);
        }

        // Occasional ceramic cup chime
        const clinkTimer = window.setInterval(() => {
          if (Math.random() > 0.35) return;
          const now = this.ctx.currentTime;
          const f = 2200 + Math.random() * 1400;
          const osc = this.ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = f;
          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(0.018, now + 0.004);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
          const pan = this.ctx.createStereoPanner();
          pan.pan.value = Math.random() * 1.4 - 0.7;
          osc.connect(g);
          g.connect(pan);
          pan.connect(toneFilter);
          osc.start(now);
          osc.stop(now + 0.26);
        }, 2800);
        intervals.push(clinkTimer);
        break;
      }

      case 'crickets': {
        const nightAir = this.spawnNoise('pink');
        stopCallbacks.push(nightAir.stop);
        const lp = track(this.ctx.createBiquadFilter());
        lp.type = 'lowpass';
        lp.frequency.value = 600;
        const airG = track(this.ctx.createGain());
        airG.gain.value = 0.22;
        nightAir.node.connect(lp);
        lp.connect(airG);
        airG.connect(toneFilter);

        const chirpTimer = window.setInterval(() => {
          const now = this.ctx.currentTime;
          const baseFreq = Math.random() < 0.5 ? 4280 : 4580;
          const panVal = Math.random() < 0.5 ? -0.45 : 0.45;
          const pulses = 3;
          for (let p = 0; p < pulses; p++) {
            const t0 = now + p * 0.048;
            const osc = this.ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.value = baseFreq + (Math.random() * 40 - 20);
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.0001, t0);
            g.gain.linearRampToValueAtTime(0.032, t0 + 0.008);
            g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.036);
            const pan = this.ctx.createStereoPanner();
            pan.pan.value = panVal;
            osc.connect(g);
            g.connect(pan);
            pan.connect(toneFilter);
            osc.start(t0);
            osc.stop(t0 + 0.04);
          }
        }, 720);
        intervals.push(chirpTimer);
        break;
      }

      case 'starship': {
        const rumble = this.spawnNoise('brown');
        stopCallbacks.push(rumble.stop);
        const lp = track(this.ctx.createBiquadFilter());
        lp.type = 'lowpass';
        lp.frequency.value = 210;
        const rg = track(this.ctx.createGain());
        rg.gain.value = 0.65;
        rumble.node.connect(lp);
        lp.connect(rg);
        rg.connect(toneFilter);

        const freqs = [55, 82.41, 110.25];
        freqs.forEach((f, idx) => {
          const osc = track(this.ctx.createOscillator());
          osc.type = idx === 0 ? 'sine' : 'triangle';
          osc.frequency.value = f;
          const oscLp = track(this.ctx.createBiquadFilter());
          oscLp.type = 'lowpass';
          oscLp.frequency.value = 220;
          const g = track(this.ctx.createGain());
          g.gain.value = idx === 0 ? 0.14 : 0.065;
          makeLfo(0.05 + idx * 0.02, 0.025, g.gain);
          osc.connect(oscLp);
          oscLp.connect(g);
          g.connect(toneFilter);
          osc.start();
          stopCallbacks.push(() => {
            try {
              osc.stop();
            } catch {
              // ignore
            }
          });
        });
        break;
      }

      case 'train': {
        const cabin = this.spawnNoise('brown');
        stopCallbacks.push(cabin.stop);
        const lp = track(this.ctx.createBiquadFilter());
        lp.type = 'lowpass';
        lp.frequency.value = 290;
        const cg = track(this.ctx.createGain());
        cg.gain.value = 0.62;
        cabin.node.connect(lp);
        lp.connect(cg);
        cg.connect(toneFilter);

        // Rhythmic 2-beat rail-joint clack (ba-dum ... ba-dum)
        let step = 0;
        const clackTimer = window.setInterval(() => {
          const now = this.ctx.currentTime;
          const scheduleClack = (offset: number, amp: number) => {
            const t = now + offset;
            const buf = this.ctx.createBuffer(1, 2048, this.ctx.sampleRate);
            const data = buf.getChannelData(0);
            for (let i = 0; i < 2048; i++) {
              data[i] = (Math.random() * 2 - 1) * Math.exp(-i / 360);
            }
            const src = this.ctx.createBufferSource();
            src.buffer = buf;
            const bp = this.ctx.createBiquadFilter();
            bp.type = 'lowpass';
            bp.frequency.value = 380;
            const g = this.ctx.createGain();
            g.gain.value = amp;
            src.connect(bp);
            bp.connect(g);
            g.connect(toneFilter);
            src.start(t);
          };

          if (step % 2 === 0) {
            scheduleClack(0, 0.22);
            scheduleClack(0.14, 0.17);
          } else {
            scheduleClack(0, 0.19);
            scheduleClack(0.14, 0.14);
          }
          step++;
        }, 620);
        intervals.push(clackTimer);
        break;
      }

      case 'catPurr': {
        // 26 Hz fundamental + 52 Hz warm harmonic modulated by 0.24 Hz breathing wave
        const f1 = track(this.ctx.createOscillator());
        f1.type = 'sawtooth';
        f1.frequency.value = 26;

        const lp = track(this.ctx.createBiquadFilter());
        lp.type = 'lowpass';
        lp.frequency.value = 145;
        lp.Q.value = 1.6;

        const breathGain = track(this.ctx.createGain());
        breathGain.gain.value = 0.26;
        makeLfo(0.24, 0.16, breathGain.gain);

        // Soft chest rumble
        const fur = this.spawnNoise('brown');
        stopCallbacks.push(fur.stop);
        const furLp = track(this.ctx.createBiquadFilter());
        furLp.type = 'lowpass';
        furLp.frequency.value = 180;
        const furGain = track(this.ctx.createGain());
        furGain.gain.value = 0.18;
        makeLfo(0.24, 0.08, furGain.gain);

        f1.connect(lp);
        lp.connect(breathGain);
        breathGain.connect(toneFilter);

        fur.node.connect(furLp);
        furLp.connect(furGain);
        furGain.connect(toneFilter);

        f1.start();
        stopCallbacks.push(() => {
          try {
            f1.stop();
          } catch {
            // ignore
          }
        });
        break;
      }

      case 'clock': {
        let tock = false;
        const tickTimer = window.setInterval(() => {
          const now = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(tock ? 1480 : 1820, now);
          osc.frequency.exponentialRampToValueAtTime(320, now + 0.018);

          const bp = this.ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = tock ? 1150 : 1520;
          bp.Q.value = 2.4;

          const g = this.ctx.createGain();
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(0.18, now + 0.002);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

          osc.connect(bp);
          bp.connect(g);
          g.connect(toneFilter);
          osc.start(now);
          osc.stop(now + 0.038);
          tock = !tock;
        }, 1000);
        intervals.push(tickTimer);
        break;
      }
    }

    return {
      toneFilter,
      panner,
      gain,
      cleanup: () => {
        for (const idInt of intervals) clearInterval(idInt);
        for (const fn of stopCallbacks) fn();
        for (const n of nodes) {
          try {
            n.disconnect();
          } catch {
            // ignore
          }
        }
      },
    };
  }

  public dispose() {
    for (const id of Array.from(this.active.keys())) {
      this.active.get(id)?.cleanup();
      this.active.delete(id);
    }
  }
}
