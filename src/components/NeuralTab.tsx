import React from 'react';
import { Brain, Headphones, Radio, Speaker, Zap } from 'lucide-react';
import { BRAINWAVE_BANDS } from '../data/presets';
import { Locale, T } from '../i18n/translations';
import { AmShape, AmTarget, BilateralTarget, BinauralTimbre, FocusynState } from '../types/audio';
import { NeuralCore } from '../visual/NeuralCore';
import { Fader } from './Fader';

interface NeuralTabProps {
  state: FocusynState;
  locale: Locale;
  onUpdateEntrainment: (updater: (prev: FocusynState['entrainment']) => FocusynState['entrainment']) => void;
}

export const NeuralTab: React.FC<NeuralTabProps> = ({ state, locale, onUpdateEntrainment }) => {
  const t = T[locale];
  const ent = state.entrainment;
  const activeHz = ent.phaseLockAM.enabled
    ? ent.phaseLockAM.rateHz
    : ent.binaural.enabled
      ? ent.binaural.beatHz
      : ent.isochronic.enabled
        ? ent.isochronic.pulseHz
        : ent.monaural.beatHz;

  const applyBandToAll = (hz: number) => {
    onUpdateEntrainment((prev) => ({
      ...prev,
      binaural: { ...prev.binaural, beatHz: hz },
      isochronic: { ...prev.isochronic, pulseHz: hz },
      monaural: { ...prev.monaural, beatHz: hz },
      phaseLockAM: { ...prev.phaseLockAM, rateHz: hz },
    }));
  };

  return (
    <div className="rack-panel">
      {/* Headphone / Speaker guidance */}
      <div className="info-banner">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Headphones size={18} style={{ color: 'var(--accent-cyan)', flexShrink: 0 }} />
          <span>{t.neural.headphonesNote}</span>
        </div>
        <button
          type="button"
          className="btn btn-sm btn-cyan"
          onClick={() => applyBandToAll(activeHz)}
        >
          {t.neural.syncToAll} <span className="mono-val">{activeHz.toFixed(1)} Hz</span>
        </button>
      </div>

      {/* 3D neural core — densifies with the active frequency */}
      <div className="neural-core-card">
        <NeuralCore hz={activeHz} className="neural-core-canvas" />
        <div className="neural-core-readout">
          <div className="hud-label">{t.neural.bandTitle}</div>
          <div className="hud-value mono-val">
            {activeHz.toFixed(1)}
            <small>Hz</small>
          </div>
        </div>
        <span className="tag-badge cyan">
          {ent.binaural.enabled ? 'Binaural' : ent.isochronic.enabled ? 'Isochronic' : ent.phaseLockAM.enabled ? 'AM' : 'Monaural'}
        </span>
      </div>

      {/* Brainwave Band Selector */}
      <div className="module-card">
        <div className="card-top">
          <div className="card-title">
            <Brain size={17} style={{ color: 'var(--accent-amber)' }} />
            <span>{t.neural.bandTitle}</span>
          </div>
          <span className="tag-badge amber">{activeHz.toFixed(1)} Hz</span>
        </div>
        <div className="module-grid-3">
          {BRAINWAVE_BANDS.map((band) => {
            const isClose = Math.abs(activeHz - band.defaultHz) < 2.2;
            return (
              <button
                key={band.id}
                type="button"
                onClick={() => applyBandToAll(band.defaultHz)}
                className={`module-card ${isClose ? 'active-layer' : ''}`}
                style={{ textAlign: 'left', cursor: 'pointer', padding: 12 }}
              >
                <div className="card-top">
                  <span style={{ fontWeight: 600, fontSize: '0.86rem' }}>{band.name[locale]}</span>
                  <span className={`tag-badge ${isClose ? 'amber' : ''}`}>{band.range}</span>
                </div>
                <div className="card-desc">{band.benefit[locale]}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Neural Phase-Locking AM (Signature Focus Engine) */}
      <div className={`module-card ${ent.phaseLockAM.enabled ? 'active-layer' : ''}`}>
        <div className="card-top">
          <div>
            <div className="card-title">
              <Zap size={17} style={{ color: 'var(--accent-amber)' }} />
              <span>{t.neural.amTitle}</span>
              <span className="tag-badge cyan">
                <Speaker size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                {t.neural.speakerSafe}
              </span>
            </div>
            <div className="card-desc">{t.neural.amDesc}</div>
          </div>
          <button
            type="button"
            className={`pill-choice ${ent.phaseLockAM.enabled ? 'selected' : ''}`}
            onClick={() =>
              onUpdateEntrainment((p) => ({
                ...p,
                phaseLockAM: { ...p.phaseLockAM, enabled: !p.phaseLockAM.enabled },
              }))
            }
          >
            {ent.phaseLockAM.enabled ? 'ACTIVE' : 'OFF'}
          </button>
        </div>

        <div className="module-grid-2">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Fader
              label={t.neural.amRate}
              valueText={`${ent.phaseLockAM.rateHz.toFixed(1)} Hz`}
              min={0.5}
              max={48}
              step={0.5}
              value={ent.phaseLockAM.rateHz}
              onChange={(rateHz) =>
                onUpdateEntrainment((p) => ({
                  ...p,
                  phaseLockAM: { ...p.phaseLockAM, rateHz },
                }))
              }
            />
            <Fader
              label={t.neural.amDepth}
              valueText={`${Math.round(ent.phaseLockAM.depth * 100)}%`}
              min={0}
              max={0.9}
              step={0.01}
              value={ent.phaseLockAM.depth}
              onChange={(depth) =>
                onUpdateEntrainment((p) => ({
                  ...p,
                  phaseLockAM: { ...p.phaseLockAM, depth },
                }))
              }
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div>
              <div className="fader-label" style={{ marginBottom: 5 }}>
                {t.neural.amTarget}
              </div>
              <div className="pill-group">
                {(['noise', 'music', 'both'] as AmTarget[]).map((target) => (
                  <button
                    key={target}
                    type="button"
                    className={`pill-choice ${ent.phaseLockAM.target === target ? 'selected' : ''}`}
                    onClick={() =>
                      onUpdateEntrainment((p) => ({
                        ...p,
                        phaseLockAM: { ...p.phaseLockAM, target },
                      }))
                    }
                  >
                    {t.neural.amTargets[target]}
                  </button>
                ))}
              </div>
            </div>

            <div className="pill-group">
              {[
                { label: t.neural.amDepthSoft, depth: 0.2 },
                { label: t.neural.amDepthMed, depth: 0.4 },
                { label: t.neural.amDepthAdhd, depth: 0.65 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className={`pill-choice ${Math.abs(ent.phaseLockAM.depth - preset.depth) < 0.04 ? 'selected' : ''}`}
                  onClick={() =>
                    onUpdateEntrainment((p) => ({
                      ...p,
                      phaseLockAM: { ...p.phaseLockAM, enabled: true, depth: preset.depth },
                    }))
                  }
                >
                  {preset.label}
                </button>
              ))}
              {(['sine', 'softPulse'] as AmShape[]).map((shape) => (
                <button
                  key={shape}
                  type="button"
                  className={`pill-choice ${ent.phaseLockAM.shape === shape ? 'selected-cyan' : ''}`}
                  onClick={() =>
                    onUpdateEntrainment((p) => ({
                      ...p,
                      phaseLockAM: { ...p.phaseLockAM, shape },
                    }))
                  }
                >
                  {shape === 'sine' ? 'Sine' : 'Soft Pulse'}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Binaural + Isochronic + Monaural + Bilateral */}
      <div className="module-grid-2">
        {/* Binaural */}
        <div className={`module-card ${ent.binaural.enabled ? 'active-cyan' : ''}`}>
          <div className="card-top">
            <div>
              <div className="card-title">
                <span>{t.neural.binauralTitle}</span>
                <span className="tag-badge">{t.neural.headphonesReq}</span>
              </div>
              <div className="card-desc">{t.neural.binauralDesc}</div>
            </div>
            <button
              type="button"
              className={`pill-choice ${ent.binaural.enabled ? 'selected-cyan' : ''}`}
              onClick={() =>
                onUpdateEntrainment((p) => ({
                  ...p,
                  binaural: { ...p.binaural, enabled: !p.binaural.enabled },
                }))
              }
            >
              {ent.binaural.enabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <Fader
            label="Level"
            valueText={`${Math.round(ent.binaural.volume * 100)}%`}
            min={0}
            max={1}
            step={0.01}
            value={ent.binaural.volume}
            accent="cyan"
            onChange={(volume) =>
              onUpdateEntrainment((p) => ({ ...p, binaural: { ...p.binaural, volume } }))
            }
          />
          <Fader
            label={t.neural.beatFreq}
            valueText={`${ent.binaural.beatHz.toFixed(1)} Hz`}
            min={0.5}
            max={48}
            step={0.5}
            value={ent.binaural.beatHz}
            accent="cyan"
            onChange={(beatHz) =>
              onUpdateEntrainment((p) => ({ ...p, binaural: { ...p.binaural, beatHz } }))
            }
          />
          <Fader
            label={t.neural.carrier}
            valueText={`${Math.round(ent.binaural.carrierHz)} Hz`}
            min={70}
            max={440}
            step={1}
            value={ent.binaural.carrierHz}
            onChange={(carrierHz) =>
              onUpdateEntrainment((p) => ({ ...p, binaural: { ...p.binaural, carrierHz } }))
            }
          />
          <Fader
            label={t.neural.width}
            valueText={`${Math.round(ent.binaural.width * 100)}%`}
            min={0}
            max={1}
            step={0.02}
            value={ent.binaural.width}
            accent="cyan"
            onChange={(width) =>
              onUpdateEntrainment((p) => ({ ...p, binaural: { ...p.binaural, width } }))
            }
          />
          <div className="pill-group">
            {(['sine', 'warm', 'bowl', 'organ'] as BinauralTimbre[]).map((timbre) => (
              <button
                key={timbre}
                type="button"
                className={`pill-choice ${ent.binaural.timbre === timbre ? 'selected-cyan' : ''}`}
                onClick={() =>
                  onUpdateEntrainment((p) => ({ ...p, binaural: { ...p.binaural, timbre } }))
                }
              >
                {t.neural.timbres[timbre]}
              </button>
            ))}
          </div>
        </div>

        {/* Isochronic */}
        <div className={`module-card ${ent.isochronic.enabled ? 'active-layer' : ''}`}>
          <div className="card-top">
            <div>
              <div className="card-title">
                <Radio size={16} style={{ color: 'var(--accent-amber)' }} />
                <span>{t.neural.isochronicTitle}</span>
                <span className="tag-badge cyan">{t.neural.speakerSafe}</span>
              </div>
              <div className="card-desc">{t.neural.isochronicDesc}</div>
            </div>
            <button
              type="button"
              className={`pill-choice ${ent.isochronic.enabled ? 'selected' : ''}`}
              onClick={() =>
                onUpdateEntrainment((p) => ({
                  ...p,
                  isochronic: { ...p.isochronic, enabled: !p.isochronic.enabled },
                }))
              }
            >
              {ent.isochronic.enabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <Fader
            label="Level"
            valueText={`${Math.round(ent.isochronic.volume * 100)}%`}
            min={0}
            max={1}
            step={0.01}
            value={ent.isochronic.volume}
            onChange={(volume) =>
              onUpdateEntrainment((p) => ({ ...p, isochronic: { ...p.isochronic, volume } }))
            }
          />
          <Fader
            label={t.neural.beatFreq}
            valueText={`${ent.isochronic.pulseHz.toFixed(1)} Hz`}
            min={0.5}
            max={48}
            step={0.5}
            value={ent.isochronic.pulseHz}
            onChange={(pulseHz) =>
              onUpdateEntrainment((p) => ({ ...p, isochronic: { ...p.isochronic, pulseHz } }))
            }
          />
          <Fader
            label={t.neural.carrier}
            valueText={`${Math.round(ent.isochronic.carrierHz)} Hz`}
            min={70}
            max={440}
            step={1}
            value={ent.isochronic.carrierHz}
            onChange={(carrierHz) =>
              onUpdateEntrainment((p) => ({ ...p, isochronic: { ...p.isochronic, carrierHz } }))
            }
          />
          <Fader
            label={t.neural.dutyCycle}
            valueText={`${Math.round(ent.isochronic.dutyCycle * 100)}%`}
            min={0.2}
            max={0.8}
            step={0.02}
            value={ent.isochronic.dutyCycle}
            onChange={(dutyCycle) =>
              onUpdateEntrainment((p) => ({ ...p, isochronic: { ...p.isochronic, dutyCycle } }))
            }
          />
          <Fader
            label={t.neural.softness}
            valueText={`${Math.round(ent.isochronic.softness * 100)}%`}
            min={0.05}
            max={1}
            step={0.02}
            value={ent.isochronic.softness}
            onChange={(softness) =>
              onUpdateEntrainment((p) => ({ ...p, isochronic: { ...p.isochronic, softness } }))
            }
          />
        </div>

        {/* Monaural */}
        <div className={`module-card ${ent.monaural.enabled ? 'active-layer' : ''}`}>
          <div className="card-top">
            <div>
              <div className="card-title">
                <span>{t.neural.monauralTitle}</span>
                <span className="tag-badge cyan">{t.neural.speakerSafe}</span>
              </div>
              <div className="card-desc">{t.neural.monauralDesc}</div>
            </div>
            <button
              type="button"
              className={`pill-choice ${ent.monaural.enabled ? 'selected' : ''}`}
              onClick={() =>
                onUpdateEntrainment((p) => ({
                  ...p,
                  monaural: { ...p.monaural, enabled: !p.monaural.enabled },
                }))
              }
            >
              {ent.monaural.enabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <Fader
            label="Level"
            valueText={`${Math.round(ent.monaural.volume * 100)}%`}
            min={0}
            max={1}
            step={0.01}
            value={ent.monaural.volume}
            onChange={(volume) =>
              onUpdateEntrainment((p) => ({ ...p, monaural: { ...p.monaural, volume } }))
            }
          />
          <Fader
            label={t.neural.beatFreq}
            valueText={`${ent.monaural.beatHz.toFixed(1)} Hz`}
            min={0.5}
            max={48}
            step={0.5}
            value={ent.monaural.beatHz}
            onChange={(beatHz) =>
              onUpdateEntrainment((p) => ({ ...p, monaural: { ...p.monaural, beatHz } }))
            }
          />
          <Fader
            label={t.neural.carrier}
            valueText={`${Math.round(ent.monaural.carrierHz)} Hz`}
            min={70}
            max={440}
            step={1}
            value={ent.monaural.carrierHz}
            onChange={(carrierHz) =>
              onUpdateEntrainment((p) => ({ ...p, monaural: { ...p.monaural, carrierHz } }))
            }
          />
        </div>

        {/* Bilateral 8D Auto-Pan */}
        <div className={`module-card ${ent.bilateralPan.enabled ? 'active-cyan' : ''}`}>
          <div className="card-top">
            <div>
              <div className="card-title">{t.neural.bilateralTitle}</div>
              <div className="card-desc">{t.neural.bilateralDesc}</div>
            </div>
            <button
              type="button"
              className={`pill-choice ${ent.bilateralPan.enabled ? 'selected-cyan' : ''}`}
              onClick={() =>
                onUpdateEntrainment((p) => ({
                  ...p,
                  bilateralPan: { ...p.bilateralPan, enabled: !p.bilateralPan.enabled },
                }))
              }
            >
              {ent.bilateralPan.enabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <Fader
            label={t.neural.bilateralSpeed}
            valueText={`${ent.bilateralPan.rateHz.toFixed(2)} Hz`}
            min={0.04}
            max={0.5}
            step={0.01}
            value={ent.bilateralPan.rateHz}
            accent="cyan"
            onChange={(rateHz) =>
              onUpdateEntrainment((p) => ({ ...p, bilateralPan: { ...p.bilateralPan, rateHz } }))
            }
          />
          <Fader
            label={t.neural.bilateralDepth}
            valueText={`${Math.round(ent.bilateralPan.depth * 100)}%`}
            min={0}
            max={1}
            step={0.02}
            value={ent.bilateralPan.depth}
            accent="cyan"
            onChange={(depth) =>
              onUpdateEntrainment((p) => ({ ...p, bilateralPan: { ...p.bilateralPan, depth } }))
            }
          />
          <div className="pill-group">
            {(['ambience', 'music', 'both'] as BilateralTarget[]).map((target) => (
              <button
                key={target}
                type="button"
                className={`pill-choice ${ent.bilateralPan.target === target ? 'selected-cyan' : ''}`}
                onClick={() =>
                  onUpdateEntrainment((p) => ({ ...p, bilateralPan: { ...p.bilateralPan, target } }))
                }
              >
                {target === 'ambience'
                  ? t.neural.amTargets.noise
                  : target === 'music'
                    ? t.neural.amTargets.music
                    : t.neural.amTargets.both}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
