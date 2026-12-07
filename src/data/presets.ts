import {
  cloneState,
  createDefaultLayer,
  createDefaultState,
  FocusynState,
  RampSegment,
} from '../types/audio';

export type PresetCategory = 'focus' | 'adhd' | 'study' | 'creative' | 'calm';

export interface FocusynPreset {
  id: string;
  category: PresetCategory;
  quickFlow?: boolean;
  targetHz: number;
  tags: string[];
  name: { cs: string; en: string };
  subtitle: { cs: string; en: string };
  build: () => FocusynState;
}

export interface SessionProtocol {
  id: string;
  name: { cs: string; en: string };
  description: { cs: string; en: string };
  segments: RampSegment[];
}

export interface EqPreset {
  id: string;
  name: { cs: string; en: string };
  bands: number[];
}

export interface BrainwaveBand {
  id: string;
  range: string;
  defaultHz: number;
  name: { cs: string; en: string };
  benefit: { cs: string; en: string };
}

export const BRAINWAVE_BANDS: BrainwaveBand[] = [
  {
    id: 'delta',
    range: '1–4 Hz',
    defaultHz: 2.5,
    name: { cs: 'Delta (regenerace)', en: 'Delta (Deep Rest)' },
    benefit: {
      cs: 'Hluboké zklidnění, spánek a regenerace mezi intenzivními bloky.',
      en: 'Deep restoration, sleep preparation, and nervous-system recovery.',
    },
  },
  {
    id: 'theta',
    range: '4–8 Hz',
    defaultHz: 6.0,
    name: { cs: 'Theta (kreativita & vhled)', en: 'Theta (Creativity & Insight)' },
    benefit: {
      cs: 'Asociativní myšlení, brainstorming, meditace a snižování stresu před zkouškou.',
      en: 'Associative thinking, ideation, meditative calm, and exam-anxiety relief.',
    },
  },
  {
    id: 'alpha',
    range: '8–12 Hz',
    defaultHz: 10.0,
    name: { cs: 'Alpha (čtení & vstřebávání)', en: 'Alpha (Reading & Flow)' },
    benefit: {
      cs: 'Uvolněná pozornost bez únavy – ideální pro čtení skript a pasivní učení.',
      en: 'Relaxed alertness without strain — ideal for reading and comprehension.',
    },
  },
  {
    id: 'smr',
    range: '12–15 Hz',
    defaultHz: 13.5,
    name: { cs: 'SMR (klidná fixace)', en: 'SMR (Calm Focus)' },
    benefit: {
      cs: 'Senzomotorický rytmus: tlumí neklid a stabilizuje pracovní pozornost (skvělé pro ADHD).',
      en: 'Sensorimotor rhythm: reduces motor restlessness and stabilizes sustained attention.',
    },
  },
  {
    id: 'beta',
    range: '15–24 Hz',
    defaultHz: 16.5,
    name: { cs: 'Beta (analýza & výkon)', en: 'Beta (Analytical Work)' },
    benefit: {
      cs: 'Aktivní řešení úloh, programování, matematika, psaní esejí a aktivní vybavování.',
      en: 'Active problem solving, coding, math, writing, and active recall.',
    },
  },
  {
    id: 'gamma',
    range: '36–44 Hz',
    defaultHz: 40.0,
    name: { cs: 'Gamma 40 Hz (špičková paměť)', en: 'Gamma 40 Hz (Peak Binding)' },
    benefit: {
      cs: 'Vysokofrekvenční synchronizace pracovní paměti a propojování souvislostí.',
      en: 'High-frequency working memory binding and rapid information synthesis.',
    },
  },
];

export const EQ_PRESETS: EqPreset[] = [
  { id: 'flat', name: { cs: 'Rovný (Flat)', en: 'Flat Reference' }, bands: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  {
    id: 'speech-mask',
    name: { cs: 'Maskování řeči', en: 'Speech Masking' },
    bands: [1.5, 2, 1.5, 3, 4.5, 4, 2.5, -1, -3, -4.5],
  },
  {
    id: 'warm-study',
    name: { cs: 'Teplé studium', en: 'Warm Study' },
    bands: [2, 3, 2, 0.5, -1, -1.5, -2.5, -4, -5.5, -7],
  },
  {
    id: 'deep-sub',
    name: { cs: 'Hluboké basy', en: 'Deep Sub Anchor' },
    bands: [5.5, 4.5, 2.5, 0, -2, -3, -4, -5, -6, -7],
  },
  {
    id: 'crisp-focus',
    name: { cs: 'Čistý fokus', en: 'Crisp Focus' },
    bands: [-1, 0, 1, 1.5, 0, 1, 2, 1.5, 0, -1.5],
  },
  {
    id: 'anti-fatigue',
    name: { cs: 'Proti únavě uší', en: 'Anti-Fatigue' },
    bands: [1, 1.5, 1, 0, -1, -2.5, -4, -5, -5, -6],
  },
];

export const SESSION_PROTOCOLS: SessionProtocol[] = [
  {
    id: 'pomodoro-25-5',
    name: { cs: 'Pomodoro 25 / 5', en: 'Pomodoro 25 / 5' },
    description: {
      cs: 'Klasický 25min fokus blok (14 → 16 Hz) s 5min Alpha přestávkou.',
      en: 'Classic 25m focus sprint (14 → 16 Hz) followed by a 5m Alpha reset.',
    },
    segments: [
      { id: 'p1', label: 'Focus Sprint', durationMin: 25, startHz: 14, endHz: 16, phase: 'focus', amDepth: 0.4 },
      { id: 'p2', label: 'Alpha Reset', durationMin: 5, startHz: 10, endHz: 8.5, phase: 'break', amDepth: 0.15 },
    ],
  },
  {
    id: 'deep-50-10',
    name: { cs: 'Hluboká práce 50 / 10', en: 'Deep Work 50 / 10' },
    description: {
      cs: '5min náběh z Alpha do Beta, 40min hluboký blok, 5min dojezd + 10min pauza.',
      en: '5m Alpha-to-Beta ramp, 40m sustained Beta, 5m cooldown, 10m restorative break.',
    },
    segments: [
      { id: 'd1', label: 'Warmup Alpha → Beta', durationMin: 5, startHz: 10, endHz: 14, phase: 'warmup', amDepth: 0.25 },
      { id: 'd2', label: 'Deep Beta Focus', durationMin: 40, startHz: 14, endHz: 16, phase: 'focus', amDepth: 0.42 },
      { id: 'd3', label: 'Soft Landing', durationMin: 5, startHz: 15, endHz: 10, phase: 'cooldown', amDepth: 0.2 },
      { id: 'd4', label: 'Restorative Break', durationMin: 10, startHz: 8, endHz: 7.5, phase: 'break', amDepth: 0.14 },
    ],
  },
  {
    id: 'ultradian-90-20',
    name: { cs: 'Ultradiánní cyklus 90 / 20', en: 'Ultradian Cycle 90 / 20' },
    description: {
      cs: 'Respektuje přirozený 90min biologický cyklus pozornosti (BRAC).',
      en: 'Aligned with the human 90-minute Basic Rest-Activity biological cycle.',
    },
    segments: [
      { id: 'u1', label: 'Neural Entry', durationMin: 10, startHz: 10.5, endHz: 14.5, phase: 'warmup', amDepth: 0.3 },
      { id: 'u2', label: 'Peak Flow Block', durationMin: 70, startHz: 14.5, endHz: 17, phase: 'focus', amDepth: 0.45 },
      { id: 'u3', label: 'Integration Fade', durationMin: 10, startHz: 16, endHz: 9.5, phase: 'cooldown', amDepth: 0.22 },
      { id: 'u4', label: 'Ultradian Recovery', durationMin: 20, startHz: 7.5, endHz: 6, phase: 'break', amDepth: 0.12 },
    ],
  },
  {
    id: 'gamma-40-sprint',
    name: { cs: '40 Hz Gamma Sprint (30m)', en: '40 Hz Gamma Sprint (30m)' },
    description: {
      cs: 'Rychlý náběh na 40 Hz pro intenzivní memorování a zkouškové opakování.',
      en: 'Rapid ascent to 40 Hz Gamma for intense memorization and recall drills.',
    },
    segments: [
      { id: 'g1', label: 'Beta Bridge', durationMin: 5, startHz: 14, endHz: 32, phase: 'warmup', amDepth: 0.32 },
      { id: 'g2', label: '40 Hz Gamma Peak', durationMin: 20, startHz: 40, endHz: 40, phase: 'focus', amDepth: 0.46 },
      { id: 'g3', label: 'Alpha Consolidation', durationMin: 5, startHz: 12, endHz: 9, phase: 'cooldown', amDepth: 0.18 },
    ],
  },
  {
    id: 'exam-ramp',
    name: { cs: 'Zkoušková rampa (60m)', en: 'Exam Ramp (60m)' },
    description: {
      cs: 'Postupný vzestup z 10 Hz přes 16 Hz na 40 Hz vrchol a následné uložení v 10 Hz.',
      en: 'Progressive ramp: 10 Hz Alpha → 16 Hz Beta → 40 Hz peak → 10 Hz memory lock.',
    },
    segments: [
      { id: 'e1', label: 'Calm Entry', durationMin: 10, startHz: 10, endHz: 14, phase: 'warmup', amDepth: 0.25 },
      { id: 'e2', label: 'Active Recall', durationMin: 25, startHz: 14, endHz: 18, phase: 'focus', amDepth: 0.44 },
      { id: 'e3', label: 'Gamma Synthesis', durationMin: 15, startHz: 38, endHz: 40, phase: 'focus', amDepth: 0.48 },
      { id: 'e4', label: 'Memory Lock', durationMin: 10, startHz: 11, endHz: 9, phase: 'cooldown', amDepth: 0.18 },
    ],
  },
  {
    id: 'power-nap-20',
    name: { cs: '20min Kognitivní Reset', en: '20m Cognitive Reset' },
    description: {
      cs: 'Krátký sestup do Theta 4.5 Hz a jemný návrat do bdělých 12 Hz.',
      en: 'Gentle descent to 4.5 Hz Theta followed by a crisp wake-up climb to 12 Hz.',
    },
    segments: [
      { id: 'n1', label: 'Theta Descent', durationMin: 6, startHz: 10, endHz: 4.5, phase: 'warmup', amDepth: 0.18 },
      { id: 'n2', label: 'Deep Reset', durationMin: 10, startHz: 4.5, endHz: 4.5, phase: 'break', amDepth: 0.12 },
      { id: 'n3', label: 'Alert Return', durationMin: 4, startHz: 5, endHz: 12, phase: 'cooldown', amDepth: 0.28 },
    ],
  },
];

function zeroLayers<T extends string>(obj: Record<T, { volume: number; pan: number; tone: number; drift: boolean }>) {
  for (const k of Object.keys(obj) as T[]) {
    obj[k].volume = 0;
  }
}

function makePresetState(mutator: (s: FocusynState) => void): FocusynState {
  const s = createDefaultState();
  zeroLayers(s.noises);
  zeroLayers(s.soundscapes);
  s.entrainment.binaural.enabled = false;
  s.entrainment.isochronic.enabled = false;
  s.entrainment.monaural.enabled = false;
  s.entrainment.phaseLockAM.enabled = false;
  s.entrainment.bilateralPan.enabled = false;
  s.generative.enabled = false;
  mutator(s);
  return s;
}

export const FOCUSYN_PRESETS: FocusynPreset[] = [
  {
    id: 'deep-focus-14',
    category: 'focus',
    quickFlow: true,
    targetHz: 14,
    tags: ['14 Hz SMR', 'Phase-Lock AM', 'Dorian'],
    name: { cs: 'Hluboký Fokus 14 Hz', en: 'Deep Focus 14 Hz' },
    subtitle: {
      cs: 'SMR binaurální vlny + růžový a hnědý šum s neurální AM modulací a jemným padem.',
      en: 'SMR binaural bed + pink/brown stochastic masking with neural AM and soft Dorian pad.',
    },
    build: () =>
      makePresetState((s) => {
        s.noises.pink = createDefaultLayer(0.32, 0.62, 0, true);
        s.noises.brown = createDefaultLayer(0.36, 0.5, 0, true);
        s.soundscapes.windowRain = createDefaultLayer(0.18, 0.66, -0.06, true);
        s.entrainment.binaural = {
          enabled: true,
          volume: 0.24,
          carrierHz: 180,
          beatHz: 14,
          timbre: 'warm',
          width: 0.92,
        };
        s.entrainment.phaseLockAM = {
          enabled: true,
          target: 'both',
          rateHz: 14,
          depth: 0.42,
          shape: 'sine',
        };
        s.generative = {
          ...s.generative,
          enabled: true,
          volume: 0.34,
          scale: 'dorian',
          rootNote: 50,
          bpm: 64,
          density: 0.45,
          warmth: 0.65,
          voices: { pad: 0.78, pluck: 0.35, bass: 0.5, shimmer: 0.2 },
        };
      }),
  },
  {
    id: 'gamma-peak-40',
    category: 'study',
    quickFlow: true,
    targetHz: 40,
    tags: ['40 Hz Gamma', 'Isochronic', 'Lydian'],
    name: { cs: '40 Hz Gamma Peak', en: '40 Hz Gamma Peak' },
    subtitle: {
      cs: 'MIT 40 Hz pulzující synchronizace pro pracovní paměť, memorování a řešení komplexních úloh.',
      en: '40 Hz phase-locked pulses + Lydian plucks engineered for peak memory binding.',
    },
    build: () =>
      makePresetState((s) => {
        s.noises.pink = createDefaultLayer(0.28, 0.72, 0, true);
        s.noises.velvet = createDefaultLayer(0.18, 0.78, 0, true);
        s.entrainment.binaural = {
          enabled: true,
          volume: 0.18,
          carrierHz: 220,
          beatHz: 40,
          timbre: 'sine',
          width: 0.88,
        };
        s.entrainment.isochronic = {
          enabled: true,
          volume: 0.16,
          carrierHz: 220,
          pulseHz: 40,
          dutyCycle: 0.45,
          softness: 0.48,
        };
        s.entrainment.phaseLockAM = {
          enabled: true,
          target: 'noise',
          rateHz: 40,
          depth: 0.36,
          shape: 'sine',
        };
        s.generative = {
          ...s.generative,
          enabled: true,
          volume: 0.32,
          scale: 'lydian',
          rootNote: 53,
          bpm: 76,
          density: 0.55,
          complexity: 0.52,
          warmth: 0.58,
          voices: { pad: 0.6, pluck: 0.62, bass: 0.35, shimmer: 0.38 },
        };
      }),
  },
  {
    id: 'adhd-brown-anchor',
    category: 'adhd',
    quickFlow: true,
    targetHz: 16,
    tags: ['ADHD Anchor', '65% AM', 'Brown + Velvet'],
    name: { cs: 'ADHD Brown Kotva', en: 'ADHD Brown Anchor' },
    subtitle: {
      cs: 'Hutný hnědý a sametový šum se silným 16 Hz neurálním fázovým zámkem bez rušivých melodií.',
      en: 'Sculpted brown & velvet noise driven by strong 16 Hz neural AM — zero distraction.',
    },
    build: () =>
      makePresetState((s) => {
        s.noises.brown = createDefaultLayer(0.56, 0.46, 0, true);
        s.noises.velvet = createDefaultLayer(0.26, 0.64, 0, true);
        s.soundscapes.fireplace = createDefaultLayer(0.16, 0.65, 0.08, true);
        s.entrainment.isochronic = {
          enabled: true,
          volume: 0.14,
          carrierHz: 174,
          pulseHz: 16,
          dutyCycle: 0.48,
          softness: 0.55,
        };
        s.entrainment.phaseLockAM = {
          enabled: true,
          target: 'noise',
          rateHz: 16,
          depth: 0.65,
          shape: 'softPulse',
        };
        s.eq.bands = [2, 3, 2, 0.5, -1, -2, -3, -4.5, -5.5, -7];
      }),
  },
  {
    id: 'reading-rain',
    category: 'study',
    quickFlow: true,
    targetHz: 10,
    tags: ['10 Hz Alpha', 'Window Rain', 'Reading'],
    name: { cs: 'Čtení v dešti (10 Hz)', en: 'Reading & Retention' },
    subtitle: {
      cs: 'Déšť na okenní tabuli, vzdálená bouřka a 10 Hz Alpha vlny pro dlouhé soustředěné čtení.',
      en: 'Window rain, distant rolling thunder, and 10 Hz Alpha waves for deep reading.',
    },
    build: () =>
      makePresetState((s) => {
        s.noises.pink = createDefaultLayer(0.18, 0.58, 0, true);
        s.soundscapes.windowRain = createDefaultLayer(0.52, 0.7, -0.05, true);
        s.soundscapes.thunder = createDefaultLayer(0.26, 0.55, 0.12, true);
        s.entrainment.binaural = {
          enabled: true,
          volume: 0.18,
          carrierHz: 164,
          beatHz: 10,
          timbre: 'warm',
          width: 0.85,
        };
        s.entrainment.phaseLockAM = {
          enabled: true,
          target: 'music',
          rateHz: 10,
          depth: 0.28,
          shape: 'sine',
        };
        s.generative = {
          ...s.generative,
          enabled: true,
          volume: 0.28,
          scale: 'pentatonic',
          rootNote: 52,
          bpm: 56,
          density: 0.36,
          warmth: 0.72,
          voices: { pad: 0.65, pluck: 0.55, bass: 0.3, shimmer: 0.15 },
        };
      }),
  },
  {
    id: 'creative-theta',
    category: 'creative',
    quickFlow: true,
    targetHz: 7.5,
    tags: ['7.5 Hz Schumann', '8D Pan', 'Ocean'],
    name: { cs: 'Kreativní Alpha–Theta', en: 'Creative Alpha–Theta' },
    subtitle: {
      cs: '7.5 Hz rozhraní Alpha/Theta, jemný 8D prostorový pohyb, mořské vlny a lydické zvonky.',
      en: '7.5 Hz Alpha-Theta border, gentle 8D bilateral pan, ocean surf, and Lydian chimes.',
    },
    build: () =>
      makePresetState((s) => {
        s.noises.pink = createDefaultLayer(0.16, 0.55, 0, true);
        s.soundscapes.ocean = createDefaultLayer(0.46, 0.68, 0, true);
        s.soundscapes.wind = createDefaultLayer(0.16, 0.6, 0.1, true);
        s.entrainment.binaural = {
          enabled: true,
          volume: 0.22,
          carrierHz: 144,
          beatHz: 7.5,
          timbre: 'bowl',
          width: 0.95,
        };
        s.entrainment.bilateralPan = {
          enabled: true,
          target: 'music',
          rateHz: 0.11,
          depth: 0.52,
        };
        s.generative = {
          ...s.generative,
          enabled: true,
          volume: 0.42,
          scale: 'lydian',
          rootNote: 55,
          bpm: 54,
          density: 0.48,
          reverbMix: 0.72,
          delayMix: 0.44,
          voices: { pad: 0.72, pluck: 0.48, bass: 0.32, shimmer: 0.52 },
        };
      }),
  },
  {
    id: 'starship-voyage',
    category: 'focus',
    quickFlow: true,
    targetHz: 13,
    tags: ['Space Drone', '13 Hz SMR', 'Sub Bass'],
    name: { cs: 'Hluboký Vesmír (SMR)', en: 'Deep Space Sanctuary' },
    subtitle: {
      cs: 'Tlumený motor hvězdné lodi, hluboký sub-harmonický dron a 13 Hz SMR pro nerušené kódování.',
      en: 'Warm starship hull hum, sub-harmonic drone, and 13 Hz SMR for tunnel-vision flow.',
    },
    build: () =>
      makePresetState((s) => {
        s.noises.brown = createDefaultLayer(0.42, 0.44, 0, true);
        s.soundscapes.starship = createDefaultLayer(0.54, 0.62, 0, true);
        s.entrainment.binaural = {
          enabled: true,
          volume: 0.2,
          carrierHz: 136.1,
          beatHz: 13,
          timbre: 'organ',
          width: 0.9,
        };
        s.entrainment.phaseLockAM = {
          enabled: true,
          target: 'noise',
          rateHz: 13,
          depth: 0.34,
          shape: 'sine',
        };
        s.generative = {
          ...s.generative,
          enabled: true,
          volume: 0.32,
          scale: 'subHarmonic',
          rootNote: 48,
          bpm: 48,
          density: 0.32,
          warmth: 0.78,
          reverbMix: 0.7,
          voices: { pad: 0.85, pluck: 0.1, bass: 0.65, shimmer: 0.22 },
        };
      }),
  },
  {
    id: 'open-office-mask',
    category: 'focus',
    targetHz: 15,
    tags: ['Speech Shield', 'Grey Noise', 'Café'],
    name: { cs: 'Štít proti hovoru', en: 'Speech Masking Shield' },
    subtitle: {
      cs: 'Psychoakustický šedý + růžový šum tvarovaný přímo proti lidské řeči v open-space či knihovně.',
      en: 'Psychoacoustic grey + pink noise contoured specifically to mask human speech.',
    },
    build: () =>
      makePresetState((s) => {
        s.noises.grey = createDefaultLayer(0.46, 0.74, 0, false);
        s.noises.pink = createDefaultLayer(0.32, 0.66, 0, true);
        s.soundscapes.cafe = createDefaultLayer(0.24, 0.68, 0, true);
        s.entrainment.phaseLockAM = {
          enabled: true,
          target: 'noise',
          rateHz: 15,
          depth: 0.3,
          shape: 'sine',
        };
        s.eq.bands = [1.5, 2, 1.5, 3, 4.5, 4, 2.5, -1, -3, -4.5];
      }),
  },
  {
    id: 'coding-flow',
    category: 'focus',
    targetHz: 15.5,
    tags: ['15.5 Hz Beta', 'Hirajoshi', 'Coding'],
    name: { cs: 'Programátorský Flow', en: 'Deep Coding Flow' },
    subtitle: {
      cs: 'Japonská stupnice Hirajoshi, lehký puls 15.5 Hz a čistá strukturovaná textura bez rušení.',
      en: 'Hirajoshi algorithmic plucks, 15.5 Hz Beta lock, and clean brown/starship bed.',
    },
    build: () =>
      makePresetState((s) => {
        s.noises.brown = createDefaultLayer(0.3, 0.54, 0, true);
        s.soundscapes.starship = createDefaultLayer(0.28, 0.65, 0, true);
        s.entrainment.binaural = {
          enabled: true,
          volume: 0.2,
          carrierHz: 196,
          beatHz: 15.5,
          timbre: 'warm',
          width: 0.9,
        };
        s.entrainment.phaseLockAM = {
          enabled: true,
          target: 'both',
          rateHz: 15.5,
          depth: 0.4,
          shape: 'sine',
        };
        s.generative = {
          ...s.generative,
          enabled: true,
          volume: 0.36,
          scale: 'hirajoshi',
          rootNote: 52,
          bpm: 72,
          density: 0.52,
          complexity: 0.58,
          warmth: 0.55,
          voices: { pad: 0.58, pluck: 0.66, bass: 0.42, shimmer: 0.28 },
        };
      }),
  },
  {
    id: 'exam-sprint',
    category: 'study',
    targetHz: 18,
    tags: ['18 Hz Beta', 'Clock Anchor', 'Recall'],
    name: { cs: 'Zkouškový Sprint (18 Hz)', en: 'Exam Recall Sprint' },
    subtitle: {
      cs: 'Ostré 18 Hz Beta soustředění, jemný metronom hodin a lehký déšť pro maximální tempo učení.',
      en: 'Crisp 18 Hz Beta focus, subtle clockwork anchor, and light rain for high-output study.',
    },
    build: () =>
      makePresetState((s) => {
        s.noises.pink = createDefaultLayer(0.28, 0.72, 0, true);
        s.soundscapes.heavyRain = createDefaultLayer(0.24, 0.68, 0, true);
        s.soundscapes.clock = createDefaultLayer(0.18, 0.7, -0.1, false);
        s.entrainment.isochronic = {
          enabled: true,
          volume: 0.16,
          carrierHz: 240,
          pulseHz: 18,
          dutyCycle: 0.42,
          softness: 0.45,
        };
        s.entrainment.phaseLockAM = {
          enabled: true,
          target: 'noise',
          rateHz: 18,
          depth: 0.45,
          shape: 'softPulse',
        };
      }),
  },
  {
    id: 'cozy-library',
    category: 'study',
    targetHz: 11,
    tags: ['Fireplace', 'Rain', 'Clock'],
    name: { cs: 'Půlnoční Knihovna', en: 'Midnight Library' },
    subtitle: {
      cs: 'Praskající krb, déšť na skle, tiché tikání a sametový šum pro pozdní večerní studium.',
      en: 'Crackling hearth, window rain, quiet clock escapement, and velvet noise for late study.',
    },
    build: () =>
      makePresetState((s) => {
        s.noises.velvet = createDefaultLayer(0.22, 0.62, 0, true);
        s.soundscapes.fireplace = createDefaultLayer(0.42, 0.7, 0.15, true);
        s.soundscapes.windowRain = createDefaultLayer(0.38, 0.66, -0.15, true);
        s.soundscapes.clock = createDefaultLayer(0.14, 0.64, -0.22, false);
        s.entrainment.binaural = {
          enabled: true,
          volume: 0.15,
          carrierHz: 160,
          beatHz: 11,
          timbre: 'warm',
          width: 0.8,
        };
        s.eq.bands = [1.5, 2, 1.5, 0, -1, -1.5, -2.5, -3.5, -5, -6];
      }),
  },
  {
    id: 'rainy-cafe',
    category: 'creative',
    targetHz: 12,
    tags: ['Paris Café', 'Heavy Rain', 'Warm Pad'],
    name: { cs: 'Deštivá Pařížská Kavárna', en: 'Rainy Paris Café' },
    subtitle: {
      cs: 'Teplý šum kavárny bez rušivých slov, vydatný déšť a měkké elektrické piano.',
      en: 'Warm unintelligible café murmur, steady rain, and soft felt-piano chords.',
    },
    build: () =>
      makePresetState((s) => {
        s.noises.brown = createDefaultLayer(0.18, 0.5, 0, true);
        s.soundscapes.cafe = createDefaultLayer(0.48, 0.68, -0.05, true);
        s.soundscapes.heavyRain = createDefaultLayer(0.34, 0.64, 0.06, true);
        s.entrainment.binaural = {
          enabled: true,
          volume: 0.14,
          carrierHz: 174,
          beatHz: 12,
          timbre: 'warm',
          width: 0.85,
        };
        s.generative = {
          ...s.generative,
          enabled: true,
          volume: 0.28,
          scale: 'dorian',
          rootNote: 55,
          bpm: 60,
          density: 0.4,
          warmth: 0.74,
          voices: { pad: 0.52, pluck: 0.62, bass: 0.25, shimmer: 0.12 },
        };
      }),
  },
  {
    id: 'night-train',
    category: 'study',
    targetHz: 12.5,
    tags: ['Night Train', '12.5 Hz SMR', 'Rain'],
    name: { cs: 'Noční Expres', en: 'Night Train Study' },
    subtitle: {
      cs: 'Hypnotický rytmus kolejí, déšť na skle a 12.5 Hz SMR pro dlouhé soustředění na cestách.',
      en: 'Hypnotic rail rhythm, rain against glass, and 12.5 Hz SMR for long study sprints.',
    },
    build: () =>
      makePresetState((s) => {
        s.noises.brown = createDefaultLayer(0.24, 0.5, 0, true);
        s.soundscapes.train = createDefaultLayer(0.54, 0.64, 0, true);
        s.soundscapes.windowRain = createDefaultLayer(0.28, 0.62, -0.1, true);
        s.entrainment.binaural = {
          enabled: true,
          volume: 0.18,
          carrierHz: 150,
          beatHz: 12.5,
          timbre: 'warm',
          width: 0.88,
        };
      }),
  },
  {
    id: 'purr-comfort',
    category: 'adhd',
    targetHz: 10,
    tags: ['Cat Purr', 'Anti-Anxiety', '10 Hz Alpha'],
    name: { cs: 'Klid bez úzkosti (Vrnění)', en: 'Anxiety-Free Study (Purr)' },
    subtitle: {
      cs: 'Nízkofrekvenční kočičí vrnění, teplý krb a 10 Hz Alpha vlny proti studijní prokrastinaci.',
      en: 'Rhythmic cat purr, warm hearth, and 10 Hz Alpha to melt study anxiety and start gently.',
    },
    build: () =>
      makePresetState((s) => {
        s.noises.pink = createDefaultLayer(0.2, 0.56, 0, true);
        s.soundscapes.catPurr = createDefaultLayer(0.55, 0.62, 0, true);
        s.soundscapes.fireplace = createDefaultLayer(0.24, 0.66, 0.1, true);
        s.entrainment.binaural = {
          enabled: true,
          volume: 0.16,
          carrierHz: 156,
          beatHz: 10,
          timbre: 'warm',
          width: 0.82,
        };
      }),
  },
  {
    id: 'power-nap-20',
    category: 'calm',
    targetHz: 5.5,
    tags: ['5.5 Hz Theta', 'Ocean', 'Reset'],
    name: { cs: 'Hluboký Reset (5.5 Hz)', en: 'Cognitive Reset (5.5 Hz)' },
    subtitle: {
      cs: 'Oceán, noční cvrčci, 5.5 Hz Theta vlny a čistá Just Intonation harmonie pro odpočinek.',
      en: 'Ocean waves, distant crickets, 5.5 Hz Theta, and pure Just Intonation drone.',
    },
    build: () =>
      makePresetState((s) => {
        s.noises.brown = createDefaultLayer(0.2, 0.45, 0, true);
        s.soundscapes.ocean = createDefaultLayer(0.45, 0.62, 0, true);
        s.soundscapes.crickets = createDefaultLayer(0.16, 0.66, 0.18, true);
        s.entrainment.binaural = {
          enabled: true,
          volume: 0.22,
          carrierHz: 136.1,
          beatHz: 5.5,
          timbre: 'bowl',
          width: 0.96,
        };
        s.generative = {
          ...s.generative,
          enabled: true,
          volume: 0.36,
          scale: 'justDrone',
          rootNote: 48,
          bpm: 44,
          density: 0.28,
          warmth: 0.78,
          reverbMix: 0.78,
          voices: { pad: 0.85, pluck: 0.2, bass: 0.55, shimmer: 0.35 },
        };
      }),
  },
];

export const QUICK_FLOW_PRESETS = FOCUSYN_PRESETS.filter((p) => p.quickFlow);
