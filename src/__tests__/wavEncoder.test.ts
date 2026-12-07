import { describe, expect, it } from 'vitest';
import { encodeStereoWav } from '../audio/WavExporter';

describe('encodeStereoWav', () => {
  it('produces a valid RIFF/WAVE 16-bit stereo PCM header and payload', () => {
    const sampleRate = 44100;
    const frames = 100;
    const left = new Float32Array(frames);
    const right = new Float32Array(frames);
    left[0] = 0.5;
    right[0] = -0.5;
    left[1] = 2.5; // should clamp cleanly to +1
    right[1] = -2.5; // should clamp cleanly to -1

    const wav = encodeStereoWav(left, right, sampleRate);
    expect(wav.byteLength).toBe(44 + frames * 4);

    const view = new DataView(wav.buffer);
    const tag = (offset: number) =>
      String.fromCharCode(wav[offset], wav[offset + 1], wav[offset + 2], wav[offset + 3]);

    expect(tag(0)).toBe('RIFF');
    expect(view.getUint32(4, true)).toBe(36 + frames * 4);
    expect(tag(8)).toBe('WAVE');
    expect(tag(12)).toBe('fmt ');
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(2); // Stereo
    expect(view.getUint32(24, true)).toBe(sampleRate);
    expect(view.getUint16(34, true)).toBe(16); // 16-bit
    expect(tag(36)).toBe('data');
    expect(view.getUint32(40, true)).toBe(frames * 4);

    // Clamping verification
    expect(view.getInt16(48, true)).toBe(0x7fff);
    expect(view.getInt16(50, true)).toBe(-0x8000);
  });
});
