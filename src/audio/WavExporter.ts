import { FocusynState, NOISE_IDS } from '../types/audio';
import { EntrainmentBus } from './EntrainmentBus';
import { MasterChain } from './MasterChain';
import { toneToFrequency } from './NoiseBus';
import { createColoredNoiseBuffer } from './worklets/dspWorkletCode';

/**
 * Encodes stereo AudioBuffer PCM float samples into a valid 16-bit stereo RIFF/WAVE Uint8Array.
 */
export function encodeStereoWav(left: Float32Array, right: Float32Array, sampleRate: number): Uint8Array {
  const numFrames = Math.min(left.length, right.length);
  const numChannels = 2;
  const bytesPerSample = 2;
  const dataByteLength = numFrames * numChannels * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataByteLength);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLength, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // AudioFormat = PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true); // BitsPerSample
  writeStr(36, 'data');
  view.setUint32(40, dataByteLength, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    view.setInt16(offset + 2, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    offset += 4;
  }

  return new Uint8Array(buffer);
}

/**
 * Offline renders the current Focusyn state (noises, entrainment, AM phase-lock,
 * and generative harmonic pad) into a lossless 16-bit PCM .wav Blob.
 */
export async function renderFocusynToWav(state: FocusynState, durationSeconds: number): Promise<Blob> {
  const sampleRate = 44100;
  const totalFrames = Math.floor(sampleRate * durationSeconds);
  const offline = new OfflineAudioContext(2, totalFrames, sampleRate);

  const master = new MasterChain(offline, false);
  const ent = new EntrainmentBus(offline, master.input);
  ent.ambienceBilateralPan.connect(ent.noiseAmGain);
  ent.noiseAmGain.connect(master.input);
  ent.musicBilateralPan.connect(ent.musicAmGain);
  ent.musicAmGain.connect(master.input);

  // Render active colored noises
  for (const id of NOISE_IDS) {
    const ch = state.noises[id];
    if (ch.volume <= 0.002) continue;
    const src = offline.createBufferSource();
    src.buffer = createColoredNoiseBuffer(offline, id, 12);
    src.loop = true;
    const lp = offline.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = toneToFrequency(ch.tone);
    const pan = offline.createStereoPanner();
    pan.pan.value = ch.pan;
    const g = offline.createGain();
    g.gain.value = ch.volume * 0.95;
    src.connect(lp);
    lp.connect(pan);
    pan.connect(g);
    g.connect(ent.ambienceBilateralPan);
    src.start(0);
  }

  // Render ambient noise approximations for key soundscapes if active
  const rainVol = Math.max(state.soundscapes.heavyRain.volume, state.soundscapes.windowRain.volume);
  if (rainVol > 0.002) {
    const src = offline.createBufferSource();
    src.buffer = createColoredNoiseBuffer(offline, 'pink', 12);
    src.loop = true;
    const bp = offline.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = state.soundscapes.heavyRain.volume > 0 ? 1450 : 950;
    bp.Q.value = 0.55;
    const g = offline.createGain();
    g.gain.value = rainVol * 1.05;
    src.connect(bp);
    bp.connect(g);
    g.connect(ent.ambienceBilateralPan);
    src.start(0);
  }

  if (state.soundscapes.ocean.volume > 0.002 || state.soundscapes.fireplace.volume > 0.002 || state.soundscapes.starship.volume > 0.002) {
    const bedVol = Math.max(
      state.soundscapes.ocean.volume,
      state.soundscapes.fireplace.volume,
      state.soundscapes.starship.volume,
    );
    const src = offline.createBufferSource();
    src.buffer = createColoredNoiseBuffer(offline, 'brown', 12);
    src.loop = true;
    const lp = offline.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    const g = offline.createGain();
    g.gain.value = bedVol * 1.05;
    src.connect(lp);
    lp.connect(g);
    g.connect(ent.ambienceBilateralPan);
    src.start(0);
  }

  // Render subtle sustained harmonic drone if generative music is enabled
  if (state.generative.enabled && state.generative.volume > 0.002) {
    const rootFreq = 440 * Math.pow(2, (state.generative.rootNote - 69) / 12);
    const chord = [rootFreq, rootFreq * 1.5, rootFreq * 2];
    chord.forEach((f, idx) => {
      const osc = offline.createOscillator();
      osc.type = idx === 1 ? 'triangle' : 'sine';
      osc.frequency.value = f;
      const g = offline.createGain();
      g.gain.value = state.generative.volume * state.generative.voices.pad * (idx === 0 ? 0.18 : 0.11);
      osc.connect(g);
      g.connect(ent.musicBilateralPan);
      osc.start(0);
    });
  }

  ent.update(state.entrainment);
  master.update(state, true);

  // Smooth 2s fade-in and fade-out directly on master input
  const fade = Math.min(2.0, durationSeconds * 0.15);
  master.input.gain.setValueAtTime(0.0001, 0);
  master.input.gain.linearRampToValueAtTime(1, fade);
  master.input.gain.setValueAtTime(1, durationSeconds - fade);
  master.input.gain.linearRampToValueAtTime(0.0001, durationSeconds);

  const rendered = await offline.startRendering();
  const left = rendered.getChannelData(0);
  const right = rendered.numberOfChannels > 1 ? rendered.getChannelData(1) : left;
  const wavBytes = encodeStereoWav(left, right, rendered.sampleRate);
  const arrayCopy = new Uint8Array(wavBytes.byteLength);
  arrayCopy.set(wavBytes);
  return new Blob([arrayCopy.buffer], { type: 'audio/wav' });
}
