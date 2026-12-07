import { describe, expect, it } from 'vitest';
import { FOCUSYN_PRESETS } from '../data/presets';
import { createDefaultState } from '../types/audio';
import { decodeHashToState, encodeStateToHash, exportPresetJson, importPresetJson } from '../utils/urlCodec';

describe('urlCodec', () => {
  it('round-trips a custom FocusynState through URL hash', () => {
    const original = FOCUSYN_PRESETS[2].build(); // ADHD Brown Anchor
    original.master.volume = 0.63;
    original.eq.bands = [2, 1, 0, -1, -2, -2, -3, -4, -5, -6];
    original.session.intent = 'Biochemistry Lecture 4';

    const hash = encodeStateToHash(original);
    expect(hash.startsWith('#p=')).toBe(true);

    const decoded = decodeHashToState(hash);
    expect(decoded).not.toBeNull();
    expect(decoded?.master.volume).toBeCloseTo(0.63, 2);
    expect(decoded?.noises.brown.volume).toBeCloseTo(original.noises.brown.volume, 2);
    expect(decoded?.noises.pink.volume).toBe(0);
    expect(decoded?.entrainment.phaseLockAM.depth).toBeCloseTo(0.65, 2);
    expect(decoded?.eq.bands).toEqual([2, 1, 0, -1, -2, -2, -3, -4, -5, -6]);
    expect(decoded?.session.intent).toBe('Biochemistry Lecture 4');
  });

  it('returns null gracefully on invalid or empty hashes', () => {
    expect(decodeHashToState('')).toBeNull();
    expect(decodeHashToState('#other=123')).toBeNull();
    expect(decodeHashToState('#p=%%%not_valid_base64%%%')).toBeNull();
  });

  it('exports and imports valid preset JSON and rejects corrupt JSON', () => {
    const state = createDefaultState();
    const raw = exportPresetJson('Deep Test', state);
    const imported = importPresetJson(raw);
    expect(imported).not.toBeNull();
    expect(imported?.name).toBe('Deep Test');
    expect(imported?.state.entrainment.binaural.beatHz).toBe(state.entrainment.binaural.beatHz);
    expect(importPresetJson('{not valid')).toBeNull();
  });
});
