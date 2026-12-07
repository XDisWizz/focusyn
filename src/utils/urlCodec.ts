import {
  cloneState,
  createDefaultState,
  FocusynState,
  NOISE_IDS,
  SOUNDSCAPE_IDS,
} from '../types/audio';

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 = typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  if (typeof atob === 'function') {
    const bin = atob(padded);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(padded, 'base64'));
}

function clamp(n: unknown, min: number, max: number, fallback: number): number {
  if (typeof n !== 'number' || Number.isNaN(n) || !Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function deepMergeState(raw: unknown): FocusynState {
  const base = createDefaultState();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;

  if (obj.master && typeof obj.master === 'object') {
    const m = obj.master as Record<string, unknown>;
    base.master.volume = clamp(m.volume, 0, 1, base.master.volume);
    base.master.muted = typeof m.muted === 'boolean' ? m.muted : base.master.muted;
    base.master.warmth = clamp(m.warmth, 0, 1, base.master.warmth);
    base.master.stereoWidth = clamp(m.stereoWidth, 0, 1.5, base.master.stereoWidth);
    base.master.safeLimiter = typeof m.safeLimiter === 'boolean' ? m.safeLimiter : base.master.safeLimiter;
    base.master.fadeSeconds = clamp(m.fadeSeconds, 0.2, 6, base.master.fadeSeconds);
    base.master.driftEnabled = typeof m.driftEnabled === 'boolean' ? m.driftEnabled : base.master.driftEnabled;
    base.master.driftSpeed = clamp(m.driftSpeed, 0.1, 2, base.master.driftSpeed);
    base.master.driftDepth = clamp(m.driftDepth, 0, 1, base.master.driftDepth);
    base.master.circadianEnabled =
      typeof m.circadianEnabled === 'boolean' ? m.circadianEnabled : base.master.circadianEnabled;
  }

  if (obj.noises && typeof obj.noises === 'object') {
    const nObj = obj.noises as Record<string, unknown>;
    for (const id of NOISE_IDS) {
      const ch = nObj[id];
      if (ch && typeof ch === 'object') {
        const c = ch as Record<string, unknown>;
        base.noises[id] = {
          volume: clamp(c.volume, 0, 1, 0),
          pan: clamp(c.pan, -1, 1, 0),
          tone: clamp(c.tone, 0, 1, 0.7),
          drift: typeof c.drift === 'boolean' ? c.drift : true,
        };
      } else if (obj.noises) {
        // When a serialized delta omits zeroed noise channels, zero defaults cleanly
        base.noises[id].volume = 0;
      }
    }
  }

  if (obj.soundscapes && typeof obj.soundscapes === 'object') {
    const sObj = obj.soundscapes as Record<string, unknown>;
    for (const id of SOUNDSCAPE_IDS) {
      const ch = sObj[id];
      if (ch && typeof ch === 'object') {
        const c = ch as Record<string, unknown>;
        base.soundscapes[id] = {
          volume: clamp(c.volume, 0, 1, 0),
          pan: clamp(c.pan, -1, 1, 0),
          tone: clamp(c.tone, 0, 1, 0.7),
          drift: typeof c.drift === 'boolean' ? c.drift : true,
        };
      } else {
        base.soundscapes[id].volume = 0;
      }
    }
  }

  if (obj.entrainment && typeof obj.entrainment === 'object') {
    const e = obj.entrainment as Record<string, unknown>;
    if (e.binaural && typeof e.binaural === 'object') {
      const b = e.binaural as Record<string, unknown>;
      base.entrainment.binaural.enabled = Boolean(b.enabled);
      base.entrainment.binaural.volume = clamp(b.volume, 0, 1, base.entrainment.binaural.volume);
      base.entrainment.binaural.carrierHz = clamp(b.carrierHz, 60, 500, base.entrainment.binaural.carrierHz);
      base.entrainment.binaural.beatHz = clamp(b.beatHz, 0.5, 50, base.entrainment.binaural.beatHz);
      if (b.timbre === 'sine' || b.timbre === 'warm' || b.timbre === 'bowl' || b.timbre === 'organ') {
        base.entrainment.binaural.timbre = b.timbre;
      }
      base.entrainment.binaural.width = clamp(b.width, 0, 1, base.entrainment.binaural.width);
    }
    if (e.isochronic && typeof e.isochronic === 'object') {
      const iso = e.isochronic as Record<string, unknown>;
      base.entrainment.isochronic.enabled = Boolean(iso.enabled);
      base.entrainment.isochronic.volume = clamp(iso.volume, 0, 1, base.entrainment.isochronic.volume);
      base.entrainment.isochronic.carrierHz = clamp(iso.carrierHz, 60, 500, base.entrainment.isochronic.carrierHz);
      base.entrainment.isochronic.pulseHz = clamp(iso.pulseHz, 0.5, 50, base.entrainment.isochronic.pulseHz);
      base.entrainment.isochronic.dutyCycle = clamp(iso.dutyCycle, 0.2, 0.8, base.entrainment.isochronic.dutyCycle);
      base.entrainment.isochronic.softness = clamp(iso.softness, 0.05, 1, base.entrainment.isochronic.softness);
    }
    if (e.monaural && typeof e.monaural === 'object') {
      const m = e.monaural as Record<string, unknown>;
      base.entrainment.monaural.enabled = Boolean(m.enabled);
      base.entrainment.monaural.volume = clamp(m.volume, 0, 1, base.entrainment.monaural.volume);
      base.entrainment.monaural.carrierHz = clamp(m.carrierHz, 60, 500, base.entrainment.monaural.carrierHz);
      base.entrainment.monaural.beatHz = clamp(m.beatHz, 0.5, 50, base.entrainment.monaural.beatHz);
    }
    if (e.phaseLockAM && typeof e.phaseLockAM === 'object') {
      const am = e.phaseLockAM as Record<string, unknown>;
      base.entrainment.phaseLockAM.enabled = Boolean(am.enabled);
      if (am.target === 'noise' || am.target === 'music' || am.target === 'both') {
        base.entrainment.phaseLockAM.target = am.target;
      }
      base.entrainment.phaseLockAM.rateHz = clamp(am.rateHz, 0.5, 50, base.entrainment.phaseLockAM.rateHz);
      base.entrainment.phaseLockAM.depth = clamp(am.depth, 0, 0.95, base.entrainment.phaseLockAM.depth);
      if (am.shape === 'sine' || am.shape === 'softPulse') {
        base.entrainment.phaseLockAM.shape = am.shape;
      }
    }
    if (e.bilateralPan && typeof e.bilateralPan === 'object') {
      const bp = e.bilateralPan as Record<string, unknown>;
      base.entrainment.bilateralPan.enabled = Boolean(bp.enabled);
      if (bp.target === 'ambience' || bp.target === 'music' || bp.target === 'both') {
        base.entrainment.bilateralPan.target = bp.target;
      }
      base.entrainment.bilateralPan.rateHz = clamp(bp.rateHz, 0.04, 0.6, base.entrainment.bilateralPan.rateHz);
      base.entrainment.bilateralPan.depth = clamp(bp.depth, 0, 1, base.entrainment.bilateralPan.depth);
    }
  }

  if (obj.generative && typeof obj.generative === 'object') {
    const g = obj.generative as Record<string, unknown>;
    base.generative.enabled = Boolean(g.enabled);
    base.generative.volume = clamp(g.volume, 0, 1, base.generative.volume);
    if (
      g.scale === 'lydian' ||
      g.scale === 'dorian' ||
      g.scale === 'pentatonic' ||
      g.scale === 'hirajoshi' ||
      g.scale === 'justDrone' ||
      g.scale === 'subHarmonic'
    ) {
      base.generative.scale = g.scale;
    }
    base.generative.rootNote = Math.round(clamp(g.rootNote, 45, 64, base.generative.rootNote));
    base.generative.bpm = Math.round(clamp(g.bpm, 40, 110, base.generative.bpm));
    base.generative.density = clamp(g.density, 0, 1, base.generative.density);
    base.generative.complexity = clamp(g.complexity, 0, 1, base.generative.complexity);
    base.generative.warmth = clamp(g.warmth, 0, 1, base.generative.warmth);
    base.generative.reverbMix = clamp(g.reverbMix, 0, 1, base.generative.reverbMix);
    base.generative.delayMix = clamp(g.delayMix, 0, 1, base.generative.delayMix);
    if (g.voices && typeof g.voices === 'object') {
      const v = g.voices as Record<string, unknown>;
      base.generative.voices.pad = clamp(v.pad, 0, 1, base.generative.voices.pad);
      base.generative.voices.pluck = clamp(v.pluck, 0, 1, base.generative.voices.pluck);
      base.generative.voices.bass = clamp(v.bass, 0, 1, base.generative.voices.bass);
      base.generative.voices.shimmer = clamp(v.shimmer, 0, 1, base.generative.voices.shimmer);
    }
  }

  if (obj.eq && typeof obj.eq === 'object') {
    const eq = obj.eq as Record<string, unknown>;
    if (Array.isArray(eq.bands) && eq.bands.length === 10) {
      base.eq.bands = eq.bands.map((v) => clamp(v, -12, 12, 0));
    }
    base.eq.animateEnabled = Boolean(eq.animateEnabled);
    base.eq.animateSpeed = clamp(eq.animateSpeed, 0.1, 2, base.eq.animateSpeed);
    base.eq.animateDepth = clamp(eq.animateDepth, 0, 1, base.eq.animateDepth);
  }

  if (obj.calibration && typeof obj.calibration === 'object') {
    const cal = obj.calibration as Record<string, unknown>;
    base.calibration.enabled = Boolean(cal.enabled);
    if (Array.isArray(cal.offsets) && cal.offsets.length === 6) {
      base.calibration.offsets = cal.offsets.map((v) => clamp(v, -12, 12, 0));
    }
    base.calibration.notchEnabled = Boolean(cal.notchEnabled);
    base.calibration.notchHz = clamp(cal.notchHz, 800, 14000, base.calibration.notchHz);
    base.calibration.notchQ = clamp(cal.notchQ, 1.5, 20, base.calibration.notchQ);
  }

  if (obj.session && typeof obj.session === 'object') {
    const ses = obj.session as Record<string, unknown>;
    if (typeof ses.protocolId === 'string') base.session.protocolId = ses.protocolId;
    if (typeof ses.autoAdvance === 'boolean') base.session.autoAdvance = ses.autoAdvance;
    if (typeof ses.chimeEnabled === 'boolean') base.session.chimeEnabled = ses.chimeEnabled;
    if (typeof ses.intent === 'string') base.session.intent = ses.intent.slice(0, 120);
    if (Array.isArray(ses.segments) && ses.segments.length > 0) {
      base.session.segments = ses.segments
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .slice(0, 12)
        .map((seg, i) => ({
          id: typeof seg.id === 'string' ? seg.id : `seg-${i + 1}`,
          label: typeof seg.label === 'string' ? seg.label.slice(0, 40) : `Segment ${i + 1}`,
          durationMin: Math.round(clamp(seg.durationMin, 1, 180, 25)),
          startHz: clamp(seg.startHz, 0.5, 50, 14),
          endHz: clamp(seg.endHz, 0.5, 50, 14),
          phase:
            seg.phase === 'focus' || seg.phase === 'break' || seg.phase === 'warmup' || seg.phase === 'cooldown'
              ? seg.phase
              : 'focus',
          amDepth: clamp(seg.amDepth, 0, 0.95, 0.35),
        }));
    }
  }

  return base;
}

/**
 * Strip zero-volume noise/soundscape entries to keep share URLs concise.
 */
function compactState(state: FocusynState): unknown {
  const c = cloneState(state);
  const noises: Record<string, unknown> = {};
  for (const id of NOISE_IDS) {
    if (c.noises[id].volume > 0.001) noises[id] = c.noises[id];
  }
  const soundscapes: Record<string, unknown> = {};
  for (const id of SOUNDSCAPE_IDS) {
    if (c.soundscapes[id].volume > 0.001) soundscapes[id] = c.soundscapes[id];
  }
  return {
    master: c.master,
    noises,
    soundscapes,
    entrainment: c.entrainment,
    generative: c.generative,
    eq: c.eq,
    calibration: c.calibration,
    session: c.session,
  };
}

export function encodeStateToHash(state: FocusynState): string {
  const json = JSON.stringify(compactState(state));
  const bytes = new TextEncoder().encode(json);
  return `#p=${toBase64Url(bytes)}`;
}

export function decodeHashToState(hash: string): FocusynState | null {
  try {
    const clean = hash.startsWith('#') ? hash.slice(1) : hash;
    if (!clean.startsWith('p=')) return null;
    const payload = clean.slice(2);
    if (!payload) return null;
    const bytes = fromBase64Url(payload);
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as unknown;
    return deepMergeState(parsed);
  } catch {
    return null;
  }
}

export function exportPresetJson(name: string, state: FocusynState): string {
  return JSON.stringify(
    {
      app: 'Focusyn',
      version: 1,
      name,
      exportedAt: new Date().toISOString(),
      state: compactState(state),
    },
    null,
    2,
  );
}

export function importPresetJson(rawJson: string): { name: string; state: FocusynState } | null {
  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;
    const candidate = parsed.state ?? parsed;
    const state = deepMergeState(candidate);
    const name = typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim().slice(0, 60) : 'Imported Mix';
    return { name, state };
  } catch {
    return null;
  }
}
