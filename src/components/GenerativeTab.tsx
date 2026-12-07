import React from 'react';
import { Music } from 'lucide-react';
import { Locale, T } from '../i18n/translations';
import { FocusynState, GenerativeScale } from '../types/audio';
import { Fader } from './Fader';

interface GenerativeTabProps {
  state: FocusynState;
  locale: Locale;
  onUpdateGenerative: (updater: (prev: FocusynState['generative']) => FocusynState['generative']) => void;
}

const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

function formatMidi(midi: number): string {
  const name = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${name}${octave}`;
}

export const GenerativeTab: React.FC<GenerativeTabProps> = ({ state, locale, onUpdateGenerative }) => {
  const t = T[locale];
  const g = state.generative;
  const scales: GenerativeScale[] = ['lydian', 'dorian', 'pentatonic', 'hirajoshi', 'justDrone', 'subHarmonic'];

  return (
    <div className="rack-panel">
      <div className={`module-card ${g.enabled ? 'active-layer' : ''}`}>
        <div className="card-top">
          <div>
            <div className="card-title">
              <Music size={18} style={{ color: 'var(--accent-amber)' }} />
              <span>{t.gen.title}</span>
            </div>
            <div className="card-desc">{t.gen.desc}</div>
          </div>
          <button
            type="button"
            className={`pill-choice ${g.enabled ? 'selected' : ''}`}
            onClick={() => onUpdateGenerative((p) => ({ ...p, enabled: !p.enabled }))}
          >
            {g.enabled ? t.gen.activeBadge : t.gen.offBadge}
          </button>
        </div>

        <div className="module-grid-2">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Fader
              label={t.masterVol}
              valueText={`${Math.round(g.volume * 100)}%`}
              min={0}
              max={1}
              step={0.01}
              value={g.volume}
              onChange={(volume) => onUpdateGenerative((p) => ({ ...p, volume }))}
            />

            <div>
              <div className="fader-label" style={{ marginBottom: 6 }}>
                {t.gen.scale}
              </div>
              <div className="pill-group">
                {scales.map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    className={`pill-choice ${g.scale === sc ? 'selected' : ''}`}
                    onClick={() => onUpdateGenerative((p) => ({ ...p, scale: sc }))}
                  >
                    {t.gen.scales[sc]}
                  </button>
                ))}
              </div>
            </div>

            <Fader
              label={t.gen.root}
              valueText={formatMidi(g.rootNote)}
              min={45}
              max={64}
              step={1}
              value={g.rootNote}
              onChange={(rootNote) => onUpdateGenerative((p) => ({ ...p, rootNote }))}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Fader
              label={t.gen.bpm}
              valueText={`${g.bpm}`}
              min={40}
              max={110}
              step={1}
              value={g.bpm}
              accent="cyan"
              onChange={(bpm) => onUpdateGenerative((p) => ({ ...p, bpm }))}
            />
            <Fader
              label={t.gen.density}
              valueText={`${Math.round(g.density * 100)}%`}
              min={0}
              max={1}
              step={0.02}
              value={g.density}
              accent="cyan"
              onChange={(density) => onUpdateGenerative((p) => ({ ...p, density }))}
            />
            <Fader
              label={t.gen.complexity}
              valueText={`${Math.round(g.complexity * 100)}%`}
              min={0}
              max={1}
              step={0.02}
              value={g.complexity}
              accent="cyan"
              onChange={(complexity) => onUpdateGenerative((p) => ({ ...p, complexity }))}
            />
          </div>
        </div>
      </div>

      {/* 4 Polyphonic Voices + Acoustic Space */}
      <div className="module-grid-2">
        <div className="module-card">
          <div className="card-title">{t.gen.voicesTitle}</div>
          <Fader
            label={t.gen.voices.pad}
            valueText={`${Math.round(g.voices.pad * 100)}%`}
            min={0}
            max={1}
            step={0.01}
            value={g.voices.pad}
            onChange={(pad) =>
              onUpdateGenerative((p) => ({ ...p, voices: { ...p.voices, pad } }))
            }
          />
          <Fader
            label={t.gen.voices.pluck}
            valueText={`${Math.round(g.voices.pluck * 100)}%`}
            min={0}
            max={1}
            step={0.01}
            value={g.voices.pluck}
            onChange={(pluck) =>
              onUpdateGenerative((p) => ({ ...p, voices: { ...p.voices, pluck } }))
            }
          />
          <Fader
            label={t.gen.voices.bass}
            valueText={`${Math.round(g.voices.bass * 100)}%`}
            min={0}
            max={1}
            step={0.01}
            value={g.voices.bass}
            onChange={(bass) =>
              onUpdateGenerative((p) => ({ ...p, voices: { ...p.voices, bass } }))
            }
          />
          <Fader
            label={t.gen.voices.shimmer}
            valueText={`${Math.round(g.voices.shimmer * 100)}%`}
            min={0}
            max={1}
            step={0.01}
            value={g.voices.shimmer}
            onChange={(shimmer) =>
              onUpdateGenerative((p) => ({ ...p, voices: { ...p.voices, shimmer } }))
            }
          />
        </div>

        <div className="module-card">
          <div className="card-title">{t.gen.spaceTitle}</div>
          <Fader
            label={t.gen.warmth}
            valueText={`${Math.round(g.warmth * 100)}%`}
            min={0}
            max={1}
            step={0.01}
            value={g.warmth}
            accent="cyan"
            onChange={(warmth) => onUpdateGenerative((p) => ({ ...p, warmth }))}
          />
          <Fader
            label={t.gen.reverb}
            valueText={`${Math.round(g.reverbMix * 100)}%`}
            min={0}
            max={1}
            step={0.01}
            value={g.reverbMix}
            accent="cyan"
            onChange={(reverbMix) => onUpdateGenerative((p) => ({ ...p, reverbMix }))}
          />
          <Fader
            label={t.gen.delay}
            valueText={`${Math.round(g.delayMix * 100)}%`}
            min={0}
            max={1}
            step={0.01}
            value={g.delayMix}
            accent="cyan"
            onChange={(delayMix) => onUpdateGenerative((p) => ({ ...p, delayMix }))}
          />
        </div>
      </div>
    </div>
  );
};
