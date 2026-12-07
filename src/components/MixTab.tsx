import React from 'react';
import { VolumeX, Waves, Wind } from 'lucide-react';
import { Locale, NOISE_META, SOUNDSCAPE_META, T } from '../i18n/translations';
import {
  FocusynState,
  LayerChannelState,
  NOISE_IDS,
  NoiseId,
  SOUNDSCAPE_IDS,
  SoundscapeId,
} from '../types/audio';
import { Fader } from './Fader';

interface MixTabProps {
  state: FocusynState;
  locale: Locale;
  onUpdateNoise: (id: NoiseId, patch: Partial<LayerChannelState>) => void;
  onUpdateSoundscape: (id: SoundscapeId, patch: Partial<LayerChannelState>) => void;
  onClearAllLayers: () => void;
}

export const MixTab: React.FC<MixTabProps> = ({
  state,
  locale,
  onUpdateNoise,
  onUpdateSoundscape,
  onClearAllLayers,
}) => {
  const t = T[locale];

  const activeCount =
    NOISE_IDS.filter((id) => state.noises[id].volume > 0.002).length +
    SOUNDSCAPE_IDS.filter((id) => state.soundscapes[id].volume > 0.002).length;

  const groups: Array<'nature' | 'spaces' | 'rhythmic'> = ['nature', 'spaces', 'rhythmic'];

  return (
    <div className="rack-panel">
      {/* Summary bar */}
      <div className="section-head">
        <div>
          <h2 className="section-title">
            <Waves size={18} style={{ color: 'var(--accent-amber)' }} />
            <span>{t.mix.coloredNoises}</span>
            <span className="tag-badge amber">
              {activeCount} {t.mix.activeLayers}
            </span>
          </h2>
          <div className="section-sub">{t.mix.noisesHint}</div>
        </div>
        {activeCount > 0 && (
          <button type="button" className="btn btn-sm btn-coral" onClick={onClearAllLayers}>
            <VolumeX size={14} />
            <span>{t.mix.clearAll}</span>
          </button>
        )}
      </div>

      {/* 7 Colored Noises */}
      <div className="module-grid-3">
        {NOISE_IDS.map((id) => {
          const cfg = state.noises[id];
          const meta = NOISE_META[id];
          const isActive = cfg.volume > 0.002;
          return (
            <div key={id} className={`module-card ${isActive ? 'active-layer' : ''}`}>
              <div className="card-top">
                <div>
                  <div className="card-title">
                    <span>{meta.name[locale]}</span>
                  </div>
                  <div className="card-desc">{meta.desc[locale]}</div>
                </div>
                <button
                  type="button"
                  className={`tag-badge ${isActive ? 'amber' : ''}`}
                  onClick={() => onUpdateNoise(id, { volume: isActive ? 0 : 0.35 })}
                  style={{ cursor: 'pointer' }}
                >
                  {meta.tag}
                </button>
              </div>

              <Fader
                label={locale === 'cs' ? (isActive ? 'Úroveň' : 'Vypnuto') : isActive ? 'Level' : 'Off'}
                valueText={`${Math.round(cfg.volume * 100)}%`}
                min={0}
                max={1}
                step={0.01}
                value={cfg.volume}
                onChange={(v) => onUpdateNoise(id, { volume: v })}
              />

              {isActive && (
                <div className="mini-controls">
                  <Fader
                    label={t.mix.pan}
                    valueText={cfg.pan === 0 ? 'C' : cfg.pan > 0 ? `R${Math.round(cfg.pan * 100)}` : `L${Math.round(-cfg.pan * 100)}`}
                    min={-1}
                    max={1}
                    step={0.02}
                    value={cfg.pan}
                    onChange={(pan) => onUpdateNoise(id, { pan })}
                    accent="cyan"
                  />
                  <Fader
                    label={t.mix.tone}
                    valueText={`${Math.round(cfg.tone * 100)}%`}
                    min={0}
                    max={1}
                    step={0.01}
                    value={cfg.tone}
                    onChange={(tone) => onUpdateNoise(id, { tone })}
                  />
                  <button
                    type="button"
                    className={`pill-choice ${cfg.drift ? 'selected' : ''}`}
                    onClick={() => onUpdateNoise(id, { drift: !cfg.drift })}
                  >
                    {t.mix.layerDrift}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 12 Procedural Soundscapes grouped */}
      <div className="section-head" style={{ marginTop: 6 }}>
        <h2 className="section-title">
          <Wind size={18} style={{ color: 'var(--accent-cyan)' }} />
          <span>{t.mix.soundscapes}</span>
        </h2>
      </div>

      {groups.map((grp) => {
        const items = SOUNDSCAPE_IDS.filter((id) => SOUNDSCAPE_META[id].group === grp);
        return (
          <div key={grp} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="quick-flow-label">{t.mix.groups[grp]}</div>
            <div className="module-grid-3">
              {items.map((id) => {
                const cfg = state.soundscapes[id];
                const meta = SOUNDSCAPE_META[id];
                const isActive = cfg.volume > 0.002;
                return (
                  <div key={id} className={`module-card ${isActive ? 'active-cyan' : ''}`}>
                    <div className="card-top">
                      <div>
                        <div className="card-title">{meta.name[locale]}</div>
                        <div className="card-desc">{meta.desc[locale]}</div>
                      </div>
                      <button
                        type="button"
                        className={`pill-choice ${isActive ? 'selected-cyan' : ''}`}
                        onClick={() => onUpdateSoundscape(id, { volume: isActive ? 0 : 0.42 })}
                      >
                        {isActive ? 'ON' : 'OFF'}
                      </button>
                    </div>

                    <Fader
                      label={locale === 'cs' ? (isActive ? 'Úroveň' : 'Vypnuto') : isActive ? 'Level' : 'Off'}
                      valueText={`${Math.round(cfg.volume * 100)}%`}
                      min={0}
                      max={1}
                      step={0.01}
                      value={cfg.volume}
                      onChange={(v) => onUpdateSoundscape(id, { volume: v })}
                      accent="cyan"
                    />

                    {isActive && (
                      <div className="mini-controls">
                        <Fader
                          label={t.mix.pan}
                          valueText={cfg.pan === 0 ? 'C' : cfg.pan > 0 ? `R${Math.round(cfg.pan * 100)}` : `L${Math.round(-cfg.pan * 100)}`}
                          min={-1}
                          max={1}
                          step={0.02}
                          value={cfg.pan}
                          onChange={(pan) => onUpdateSoundscape(id, { pan })}
                          accent="cyan"
                        />
                        <Fader
                          label={t.mix.tone}
                          valueText={`${Math.round(cfg.tone * 100)}%`}
                          min={0}
                          max={1}
                          step={0.01}
                          value={cfg.tone}
                          onChange={(tone) => onUpdateSoundscape(id, { tone })}
                        />
                        <button
                          type="button"
                          className={`pill-choice ${cfg.drift ? 'selected-cyan' : ''}`}
                          onClick={() => onUpdateSoundscape(id, { drift: !cfg.drift })}
                        >
                          {t.mix.layerDrift}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};
