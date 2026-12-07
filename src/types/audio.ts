export type NoiseId =
  | 'white'
  | 'pink'
  | 'brown'
  | 'velvet'
  | 'violet'
  | 'blue'
  | 'grey';

export type SoundscapeId =
  | 'heavyRain'
  | 'windowRain'
  | 'thunder'
  | 'ocean'
  | 'wind'
  | 'fireplace'
  | 'cafe'
  | 'crickets'
  | 'starship'
  | 'train'
  | 'catPurr'
  | 'clock';

export type BinauralTimbre = 'sine' | 'warm' | 'bowl' | 'organ';
export type AmTarget = 'noise' | 'music' | 'both';
export type AmShape = 'sine' | 'softPulse';
export type BilateralTarget = 'ambience' | 'music' | 'both';

export type GenerativeScale =
  | 'lydian'
  | 'dorian'
  | 'pentatonic'
  | 'hirajoshi'
  | 'justDrone'
  | 'subHarmonic';

export type SessionPhase = 'focus' | 'break' | 'warmup' | 'cooldown';

export interface LayerChannelState {
  volume: number; // 0..1
  pan: number; // -1..1
  tone: number; // 0..1 (maps to filter cutoff 280Hz..18000Hz)
  drift: boolean;
}

export interface RampSegment {
  id: string;
  label: string;
  durationMin: number; // 1..180
  startHz: number; // 0.5..60
  endHz: number; // 0.5..60
  phase: SessionPhase;
  amDepth: number; // 0..1
}

export interface FocusynState {
  master: {
    volume: number; // 0..1
    muted: boolean;
    warmth: number; // 0..1
    stereoWidth: number; // 0..1.5
    safeLimiter: boolean;
    fadeSeconds: number; // 0.2..6
    driftEnabled: boolean;
    driftSpeed: number; // 0.1..2
    driftDepth: number; // 0..1
    circadianEnabled: boolean;
  };
  noises: Record<NoiseId, LayerChannelState>;
  soundscapes: Record<SoundscapeId, LayerChannelState>;
  entrainment: {
    binaural: {
      enabled: boolean;
      volume: number; // 0..1
      carrierHz: number; // 60..500
      beatHz: number; // 0.5..50
      timbre: BinauralTimbre;
      width: number; // 0..1
    };
    isochronic: {
      enabled: boolean;
      volume: number;
      carrierHz: number;
      pulseHz: number; // 0.5..50
      dutyCycle: number; // 0.2..0.8
      softness: number; // 0.05..1
    };
    monaural: {
      enabled: boolean;
      volume: number;
      carrierHz: number;
      beatHz: number; // 0.5..50
    };
    phaseLockAM: {
      enabled: boolean;
      target: AmTarget;
      rateHz: number; // 0.5..50
      depth: number; // 0..0.95
      shape: AmShape;
    };
    bilateralPan: {
      enabled: boolean;
      target: BilateralTarget;
      rateHz: number; // 0.04..0.6
      depth: number; // 0..1
    };
  };
  generative: {
    enabled: boolean;
    volume: number;
    scale: GenerativeScale;
    rootNote: number; // MIDI 45..64
    bpm: number; // 40..110
    density: number; // 0..1
    complexity: number; // 0..1
    warmth: number; // 0..1
    reverbMix: number; // 0..1
    delayMix: number; // 0..1
    voices: {
      pad: number; // 0..1
      pluck: number; // 0..1
      bass: number; // 0..1
      shimmer: number; // 0..1
    };
  };
  eq: {
    bands: number[]; // length 10, -12..+12 dB
    animateEnabled: boolean;
    animateSpeed: number; // 0.1..2
    animateDepth: number; // 0..1 (up to +-6dB)
  };
  calibration: {
    enabled: boolean;
    offsets: number[]; // length 6 for [125, 250, 500, 1000, 2000, 4000] Hz, -12..+12 dB
    notchEnabled: boolean;
    notchHz: number; // 800..14000
    notchQ: number; // 1.5..20
  };
  session: {
    protocolId: string;
    segments: RampSegment[];
    autoAdvance: boolean;
    chimeEnabled: boolean;
    intent: string;
  };
}

export const NOISE_IDS: NoiseId[] = [
  'white',
  'pink',
  'brown',
  'velvet',
  'violet',
  'blue',
  'grey',
];

export const SOUNDSCAPE_IDS: SoundscapeId[] = [
  'heavyRain',
  'windowRain',
  'thunder',
  'ocean',
  'wind',
  'fireplace',
  'cafe',
  'crickets',
  'starship',
  'train',
  'catPurr',
  'clock',
];

export const EQ_FREQUENCIES = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const;
export const CALIBRATION_FREQUENCIES = [125, 250, 500, 1000, 2000, 4000] as const;

export function createDefaultLayer(volume = 0, tone = 0.72, pan = 0, drift = true): LayerChannelState {
  return { volume, pan, tone, drift };
}

export function createDefaultState(): FocusynState {
  return {
    master: {
      volume: 0.75,
      muted: false,
      warmth: 0.28,
      stereoWidth: 1.0,
      safeLimiter: true,
      fadeSeconds: 1.8,
      driftEnabled: true,
      driftSpeed: 0.45,
      driftDepth: 0.35,
      circadianEnabled: false,
    },
    noises: {
      white: createDefaultLayer(0, 0.75),
      pink: createDefaultLayer(0.28, 0.65),
      brown: createDefaultLayer(0.32, 0.55),
      velvet: createDefaultLayer(0, 0.7),
      violet: createDefaultLayer(0, 0.8),
      blue: createDefaultLayer(0, 0.75),
      grey: createDefaultLayer(0, 0.72),
    },
    soundscapes: {
      heavyRain: createDefaultLayer(0, 0.7),
      windowRain: createDefaultLayer(0.22, 0.68, -0.08),
      thunder: createDefaultLayer(0, 0.6, 0.08),
      ocean: createDefaultLayer(0, 0.65),
      wind: createDefaultLayer(0, 0.65),
      fireplace: createDefaultLayer(0, 0.72, 0.12),
      cafe: createDefaultLayer(0, 0.7, -0.1),
      crickets: createDefaultLayer(0, 0.75, 0.15),
      starship: createDefaultLayer(0, 0.65),
      train: createDefaultLayer(0, 0.68),
      catPurr: createDefaultLayer(0, 0.6),
      clock: createDefaultLayer(0, 0.72, -0.12),
    },
    entrainment: {
      binaural: {
        enabled: true,
        volume: 0.22,
        carrierHz: 180,
        beatHz: 14,
        timbre: 'warm',
        width: 0.92,
      },
      isochronic: {
        enabled: false,
        volume: 0.16,
        carrierHz: 210,
        pulseHz: 14,
        dutyCycle: 0.45,
        softness: 0.4,
      },
      monaural: {
        enabled: false,
        volume: 0.14,
        carrierHz: 160,
        beatHz: 14,
      },
      phaseLockAM: {
        enabled: true,
        target: 'both',
        rateHz: 14,
        depth: 0.38,
        shape: 'sine',
      },
      bilateralPan: {
        enabled: false,
        target: 'music',
        rateHz: 0.12,
        depth: 0.45,
      },
    },
    generative: {
      enabled: true,
      volume: 0.34,
      scale: 'dorian',
      rootNote: 50, // D3
      bpm: 64,
      density: 0.48,
      complexity: 0.45,
      warmth: 0.62,
      reverbMix: 0.55,
      delayMix: 0.3,
      voices: {
        pad: 0.72,
        pluck: 0.42,
        bass: 0.45,
        shimmer: 0.25,
      },
    },
    eq: {
      bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      animateEnabled: false,
      animateSpeed: 0.4,
      animateDepth: 0.35,
    },
    calibration: {
      enabled: false,
      offsets: [0, 0, 0, 0, 0, 0],
      notchEnabled: false,
      notchHz: 4200,
      notchQ: 8,
    },
    session: {
      protocolId: 'deep-50-10',
      segments: [
        { id: 's1', label: 'Warmup Alpha', durationMin: 5, startHz: 10, endHz: 14, phase: 'warmup', amDepth: 0.25 },
        { id: 's2', label: 'Deep Beta Focus', durationMin: 40, startHz: 14, endHz: 16, phase: 'focus', amDepth: 0.42 },
        { id: 's3', label: 'Cooldown Alpha', durationMin: 5, startHz: 14, endHz: 10, phase: 'cooldown', amDepth: 0.2 },
        { id: 's4', label: 'Restorative Break', durationMin: 10, startHz: 8, endHz: 7.5, phase: 'break', amDepth: 0.15 },
      ],
      autoAdvance: true,
      chimeEnabled: true,
      intent: '',
    },
  };
}

export function cloneState(state: FocusynState): FocusynState {
  return JSON.parse(JSON.stringify(state)) as FocusynState;
}
