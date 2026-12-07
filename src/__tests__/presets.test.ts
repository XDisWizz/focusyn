import { describe, expect, it } from 'vitest';
import { EQ_PRESETS, FOCUSYN_PRESETS, QUICK_FLOW_PRESETS, SESSION_PROTOCOLS } from '../data/presets';
import { NOISE_IDS, SOUNDSCAPE_IDS } from '../types/audio';

describe('presets and protocols', () => {
  it('contains 14 unique curated presets with valid bounds', () => {
    expect(FOCUSYN_PRESETS.length).toBe(14);
    expect(QUICK_FLOW_PRESETS.length).toBe(6);

    const ids = new Set(FOCUSYN_PRESETS.map((p) => p.id));
    expect(ids.size).toBe(FOCUSYN_PRESETS.length);

    for (const preset of FOCUSYN_PRESETS) {
      const s = preset.build();
      expect(s.master.volume).toBeGreaterThan(0);
      expect(s.master.volume).toBeLessThanOrEqual(1);
      expect(s.eq.bands.length).toBe(10);
      expect(s.calibration.offsets.length).toBe(6);

      const hasSound =
        NOISE_IDS.some((id) => s.noises[id].volume > 0) ||
        SOUNDSCAPE_IDS.some((id) => s.soundscapes[id].volume > 0) ||
        s.generative.enabled;
      expect(hasSound).toBe(true);
    }
  });

  it('contains valid session ramp protocols and 10-band EQ presets', () => {
    expect(SESSION_PROTOCOLS.length).toBe(6);
    for (const proto of SESSION_PROTOCOLS) {
      expect(proto.segments.length).toBeGreaterThan(0);
      for (const seg of proto.segments) {
        expect(seg.durationMin).toBeGreaterThan(0);
        expect(seg.startHz).toBeGreaterThanOrEqual(0.5);
        expect(seg.endHz).toBeGreaterThanOrEqual(0.5);
      }
    }

    for (const eq of EQ_PRESETS) {
      expect(eq.bands.length).toBe(10);
    }
  });
});
