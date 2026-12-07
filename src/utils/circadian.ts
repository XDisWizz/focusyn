export type CircadianPhase = 'morning' | 'midday' | 'afternoon' | 'evening' | 'night';

export interface CircadianProfile {
  phase: CircadianPhase;
  label: { cs: string; en: string };
  hzBias: number; // additive Hz bias for active focus bands
  warmthBoost: number; // additive warmth 0..0.25
  brightnessBias: number; // -0.15..+0.08
}

export function getCircadianProfile(hour = new Date().getHours()): CircadianProfile {
  if (hour >= 6 && hour < 11) {
    return {
      phase: 'morning',
      label: { cs: 'Ranní náběh (+1.5 Hz)', en: 'Morning Lift (+1.5 Hz)' },
      hzBias: 1.5,
      warmthBoost: 0,
      brightnessBias: 0.06,
    };
  }
  if (hour >= 11 && hour < 14) {
    return {
      phase: 'midday',
      label: { cs: 'Polední špička (+1 Hz)', en: 'Midday Peak (+1 Hz)' },
      hzBias: 1.0,
      warmthBoost: 0.02,
      brightnessBias: 0.03,
    };
  }
  if (hour >= 14 && hour < 18) {
    return {
      phase: 'afternoon',
      label: { cs: 'Odpolední kotva (+0.5 Hz)', en: 'Afternoon Anchor (+0.5 Hz)' },
      hzBias: 0.5,
      warmthBoost: 0.06,
      brightnessBias: -0.02,
    };
  }
  if (hour >= 18 && hour < 22) {
    return {
      phase: 'evening',
      label: { cs: 'Večerní teplo (-1.5 Hz)', en: 'Evening Warmth (-1.5 Hz)' },
      hzBias: -1.5,
      warmthBoost: 0.14,
      brightnessBias: -0.08,
    };
  }
  return {
    phase: 'night',
    label: { cs: 'Noční studium (-2.5 Hz)', en: 'Late Night Soft (-2.5 Hz)' },
    hzBias: -2.5,
    warmthBoost: 0.22,
    brightnessBias: -0.14,
  };
}
