/**
 * Inline AudioWorklet processor source code loaded via Blob URL.
 * Generates stereo uncorrelated colored noises (white, pink, brown, velvet, violet, blue, grey)
 * and stochastic impulse streams for rain droplets and fireplace crackles off the main thread.
 */
export const DSP_WORKLET_CODE = `
class FocusynNoiseProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [];
  }

  constructor(options) {
    super();
    this.noiseType = (options.processorOptions && options.processorOptions.type) || 'pink';
    this.channels = [this.createChannelState(), this.createChannelState()];
  }

  createChannelState() {
    return {
      b0: 0, b1: 0, b2: 0, b3: 0, b4: 0, b5: 0, b6: 0,
      lastOut: 0,
      lastWhite: 0,
      lastPink: 0,
      velvetCounter: Math.floor(Math.random() * 64),
      greyZ1: 0,
      greyZ2: 0,
    };
  }

  process(inputs, outputs) {
    const output = outputs[0];
    if (!output || output.length === 0) return true;

    for (let ch = 0; ch < output.length; ch++) {
      const out = output[ch];
      const st = this.channels[ch % 2];
      const len = out.length;

      if (this.noiseType === 'white') {
        for (let i = 0; i < len; i++) {
          out[i] = (Math.random() * 2 - 1) * 0.55;
        }
      } else if (this.noiseType === 'pink') {
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          st.b0 = 0.99886 * st.b0 + w * 0.0555179;
          st.b1 = 0.99332 * st.b1 + w * 0.0750759;
          st.b2 = 0.96900 * st.b2 + w * 0.1538520;
          st.b3 = 0.86650 * st.b3 + w * 0.3104856;
          st.b4 = 0.55000 * st.b4 + w * 0.5329522;
          st.b5 = -0.7616 * st.b5 - w * 0.0168980;
          const pink = st.b0 + st.b1 + st.b2 + st.b3 + st.b4 + st.b5 + st.b6 + w * 0.5362;
          st.b6 = w * 0.115926;
          out[i] = Math.max(-0.95, Math.min(0.95, pink * 0.19));
        }
      } else if (this.noiseType === 'brown') {
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          st.lastOut = (st.lastOut + 0.022 * w) / 1.022;
          out[i] = Math.max(-0.95, Math.min(0.95, st.lastOut * 4.6));
        }
      } else if (this.noiseType === 'velvet') {
        // Velvet noise: sparse unit impulses (~1200/sec) smoothed slightly for low ear fatigue
        const grid = 36;
        for (let i = 0; i < len; i++) {
          st.velvetCounter++;
          let sample = 0;
          if (st.velvetCounter >= grid) {
            st.velvetCounter = Math.floor(Math.random() * 14);
            sample = Math.random() < 0.5 ? 0.85 : -0.85;
          }
          st.lastOut = st.lastOut * 0.45 + sample * 0.55;
          out[i] = Math.max(-0.95, Math.min(0.95, st.lastOut * 1.45));
        }
      } else if (this.noiseType === 'blue') {
        // +3dB/oct approx: differentiate pink noise slightly
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          st.b0 = 0.99886 * st.b0 + w * 0.0555179;
          st.b1 = 0.99332 * st.b1 + w * 0.0750759;
          st.b2 = 0.96900 * st.b2 + w * 0.1538520;
          const p = (st.b0 + st.b1 + st.b2 + w * 0.5362) * 0.12;
          const diff = p - st.lastPink;
          st.lastPink = p;
          out[i] = Math.max(-0.95, Math.min(0.95, diff * 2.2 + w * 0.22));
        }
      } else if (this.noiseType === 'violet') {
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          const v = (w - st.lastWhite) * 0.48;
          st.lastWhite = w;
          out[i] = Math.max(-0.95, Math.min(0.95, v));
        }
      } else {
        // grey: psychoacoustic inverse-A-weighting warmth + midrange contour for speech masking
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          st.b0 = 0.99765 * st.b0 + w * 0.0990460;
          st.b1 = 0.96300 * st.b1 + w * 0.2965164;
          st.b2 = 0.57000 * st.b2 + w * 1.0526913;
          const warm = (st.b0 + st.b1 + st.b2 + w * 0.1848) * 0.17;
          const air = (w - st.lastWhite) * 0.19;
          st.lastWhite = w;
          out[i] = Math.max(-0.95, Math.min(0.95, warm + air));
        }
      }
    }

    return true;
  }
}

class FocusynImpulseProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'density', defaultValue: 0.0025, minValue: 0.0001, maxValue: 0.05 },
      { name: 'decay', defaultValue: 0.92, minValue: 0.7, maxValue: 0.995 },
    ];
  }

  constructor() {
    super();
    this.env = [0, 0];
  }

  process(inputs, outputs, parameters) {
    const output = outputs[0];
    if (!output || output.length === 0) return true;
    const density = parameters.density[0];
    const decay = parameters.decay[0];

    for (let ch = 0; ch < output.length; ch++) {
      const out = output[ch];
      let e = this.env[ch % 2];
      for (let i = 0; i < out.length; i++) {
        if (Math.random() < density) {
          e = (Math.random() * 0.7 + 0.3) * (Math.random() < 0.5 ? 1 : -1);
        }
        out[i] = e;
        e *= decay;
      }
      this.env[ch % 2] = e;
    }
    return true;
  }
}

registerProcessor('focusyn-noise-processor', FocusynNoiseProcessor);
registerProcessor('focusyn-impulse-processor', FocusynImpulseProcessor);
`;

const loadedContexts = new WeakSet<BaseAudioContext>();

export async function loadFocusynWorklets(ctx: BaseAudioContext): Promise<boolean> {
  if (loadedContexts.has(ctx)) return true;
  if (!ctx.audioWorklet || typeof Blob === 'undefined' || typeof URL === 'undefined') {
    return false;
  }
  try {
    const blob = new Blob([DSP_WORKLET_CODE], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    try {
      await ctx.audioWorklet.addModule(url);
      loadedContexts.add(ctx);
      return true;
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return false;
  }
}

/**
 * Fallback buffer generator used if AudioWorklet is blocked or inside OfflineAudioContext
 * environments where Blob addModule may not run synchronously.
 */
export function createColoredNoiseBuffer(
  ctx: BaseAudioContext,
  type: 'white' | 'pink' | 'brown' | 'velvet' | 'violet' | 'blue' | 'grey',
  seconds = 12,
): AudioBuffer {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * seconds);
  const buffer = ctx.createBuffer(2, len, sr);

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    let lastOut = 0, lastWhite = 0, lastPink = 0;
    let vc = Math.floor(Math.random() * 40);

    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (type === 'white') {
        data[i] = w * 0.55;
      } else if (type === 'pink') {
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        b3 = 0.86650 * b3 + w * 0.3104856;
        b4 = 0.55000 * b4 + w * 0.5329522;
        b5 = -0.7616 * b5 - w * 0.0168980;
        data[i] = Math.max(-0.95, Math.min(0.95, (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.19));
        b6 = w * 0.115926;
      } else if (type === 'brown') {
        lastOut = (lastOut + 0.022 * w) / 1.022;
        data[i] = Math.max(-0.95, Math.min(0.95, lastOut * 4.6));
      } else if (type === 'velvet') {
        vc++;
        let s = 0;
        if (vc >= 36) {
          vc = Math.floor(Math.random() * 14);
          s = Math.random() < 0.5 ? 0.85 : -0.85;
        }
        lastOut = lastOut * 0.45 + s * 0.55;
        data[i] = Math.max(-0.95, Math.min(0.95, lastOut * 1.45));
      } else if (type === 'blue') {
        b0 = 0.99886 * b0 + w * 0.0555179;
        b1 = 0.99332 * b1 + w * 0.0750759;
        b2 = 0.96900 * b2 + w * 0.1538520;
        const p = (b0 + b1 + b2 + w * 0.5362) * 0.12;
        const diff = p - lastPink;
        lastPink = p;
        data[i] = Math.max(-0.95, Math.min(0.95, diff * 2.2 + w * 0.22));
      } else if (type === 'violet') {
        data[i] = Math.max(-0.95, Math.min(0.95, (w - lastWhite) * 0.48));
        lastWhite = w;
      } else {
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.96300 * b1 + w * 0.2965164;
        b2 = 0.57000 * b2 + w * 1.0526913;
        const warm = (b0 + b1 + b2 + w * 0.1848) * 0.17;
        const air = (w - lastWhite) * 0.19;
        lastWhite = w;
        data[i] = Math.max(-0.95, Math.min(0.95, warm + air));
      }
    }

    // Crossfade last 250ms into first 250ms for seamless buffer fallback looping
    const fadeSamples = Math.min(Math.floor(sr * 0.25), Math.floor(len / 4));
    for (let i = 0; i < fadeSamples; i++) {
      const t = i / fadeSamples;
      data[i] = data[i] * t + data[len - fadeSamples + i] * (1 - t);
    }
  }

  return buffer;
}
