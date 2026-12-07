import React, { useEffect, useState } from 'react';
import { Activity, Ear, RotateCcw, Shield, Sliders, Volume2, VolumeX } from 'lucide-react';
import { focusynEngine } from '../audio/FocusynEngine';
import { EQ_PRESETS } from '../data/presets';
import { Locale, T } from '../i18n/translations';
import { CALIBRATION_FREQUENCIES, EQ_FREQUENCIES, FocusynState } from '../types/audio';
import { Fader } from './Fader';

interface EqCalibrationTabProps {
  state: FocusynState;
  locale: Locale;
  onUpdateEq: (updater: (prev: FocusynState['eq']) => FocusynState['eq']) => void;
  onUpdateCalibration: (updater: (prev: FocusynState['calibration']) => FocusynState['calibration']) => void;
  onUpdateMaster: (patch: Partial<FocusynState['master']>) => void;
}

function formatFreq(hz: number): string {
  return hz >= 1000 ? `${hz / 1000}k` : `${hz}`;
}

export const EqCalibrationTab: React.FC<EqCalibrationTabProps> = ({
  state,
  locale,
  onUpdateEq,
  onUpdateCalibration,
  onUpdateMaster,
}) => {
  const t = T[locale];
  const [testingBand, setTestingBand] = useState<number | null>(null);

  useEffect(() => {
    return () => {
      focusynEngine.stopCalibrationTone();
    };
  }, []);

  const toggleTestTone = async (bandIdx: number) => {
    if (testingBand === bandIdx) {
      focusynEngine.stopCalibrationTone();
      setTestingBand(null);
      return;
    }
    const hz = CALIBRATION_FREQUENCIES[bandIdx];
    await focusynEngine.startCalibrationTone(state, hz, state.calibration.offsets[bandIdx]);
    setTestingBand(bandIdx);
  };

  const handleCalibrationOffsetChange = (bandIdx: number, val: number) => {
    onUpdateCalibration((prev) => ({
      ...prev,
      enabled: true,
      offsets: prev.offsets.map((v, i) => (i === bandIdx ? val : v)),
    }));
    if (testingBand === bandIdx) {
      focusynEngine.updateCalibrationTone(val);
    }
  };

  return (
    <div className="rack-panel">
      {/* 10-Band Graphic EQ */}
      <div className="module-card">
        <div className="card-top">
          <div className="card-title">
            <Sliders size={17} style={{ color: 'var(--accent-amber)' }} />
            <span>{t.eq.graphicTitle}</span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`pill-choice ${state.eq.animateEnabled ? 'selected-cyan' : ''}`}
              onClick={() => onUpdateEq((p) => ({ ...p, animateEnabled: !p.animateEnabled }))}
            >
              <Activity size={13} style={{ marginRight: 5, verticalAlign: 'middle' }} />
              {t.eq.animate}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onUpdateEq((p) => ({ ...p, bands: new Array(10).fill(0) }))}
            >
              <RotateCcw size={13} />
              <span>{t.eq.resetFlat}</span>
            </button>
          </div>
        </div>

        {/* EQ Presets */}
        <div className="pill-group">
          {EQ_PRESETS.map((ep) => {
            const isMatch = ep.bands.every((b, idx) => Math.abs(b - state.eq.bands[idx]) < 0.2);
            return (
              <button
                key={ep.id}
                type="button"
                className={`pill-choice ${isMatch ? 'selected' : ''}`}
                onClick={() => onUpdateEq((p) => ({ ...p, bands: [...ep.bands] }))}
              >
                {ep.name[locale]}
              </button>
            );
          })}
        </div>

        {/* 10 Vertical Sliders */}
        <div className="eq-rack">
          {EQ_FREQUENCIES.map((freq, idx) => {
            const val = state.eq.bands[idx] ?? 0;
            return (
              <div key={freq} className="eq-band-col">
                <span className="mono-val" style={{ fontSize: '0.72rem', color: val === 0 ? 'var(--text-muted)' : 'var(--accent-amber)' }}>
                  {val > 0 ? `+${val.toFixed(1)}` : val.toFixed(1)}
                </span>
                <div className="eq-slider-box">
                  <input
                    type="range"
                    className="fader-input eq-vertical"
                    min={-12}
                    max={12}
                    step={0.5}
                    value={val}
                    aria-label={`EQ ${formatFreq(freq)} Hz`}
                    onChange={(e) => {
                      const next = parseFloat(e.target.value);
                      onUpdateEq((p) => ({
                        ...p,
                        bands: p.bands.map((b, i) => (i === idx ? next : b)),
                      }));
                    }}
                  />
                </div>
                <span className="mono-val" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                  {formatFreq(freq)}
                </span>
              </div>
            );
          })}
        </div>

        {state.eq.animateEnabled && (
          <div className="module-grid-2">
            <Fader
              label={t.eq.animateSpeed}
              valueText={`${state.eq.animateSpeed.toFixed(2)}x`}
              min={0.1}
              max={2}
              step={0.05}
              value={state.eq.animateSpeed}
              accent="cyan"
              onChange={(animateSpeed) => onUpdateEq((p) => ({ ...p, animateSpeed }))}
            />
            <Fader
              label={t.eq.animateDepth}
              valueText={`±${(state.eq.animateDepth * 5.5).toFixed(1)} dB`}
              min={0}
              max={1}
              step={0.05}
              value={state.eq.animateDepth}
              accent="cyan"
              onChange={(animateDepth) => onUpdateEq((p) => ({ ...p, animateDepth }))}
            />
          </div>
        )}
      </div>

      {/* Personal Hearing Calibration + Tinnitus Notch + Master Mastering */}
      <div className="module-grid-2">
        {/* Hearing Calibration */}
        <div className={`module-card ${state.calibration.enabled ? 'active-cyan' : ''}`}>
          <div className="card-top">
            <div>
              <div className="card-title">
                <Ear size={17} style={{ color: 'var(--accent-cyan)' }} />
                <span>{t.eq.calTitle}</span>
              </div>
              <div className="card-desc">{t.eq.calDesc}</div>
            </div>
            <button
              type="button"
              className={`pill-choice ${state.calibration.enabled ? 'selected-cyan' : ''}`}
              onClick={() => onUpdateCalibration((p) => ({ ...p, enabled: !p.enabled }))}
            >
              {state.calibration.enabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {CALIBRATION_FREQUENCIES.map((hz, idx) => {
              const offset = state.calibration.offsets[idx] ?? 0;
              const isTesting = testingBand === idx;
              return (
                <div
                  key={hz}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '64px 1fr auto',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <span className="mono-val" style={{ fontSize: '0.78rem' }}>
                    {formatFreq(hz)} Hz
                  </span>
                  <Fader
                    label=""
                    valueText={`${offset > 0 ? '+' : ''}${offset.toFixed(1)} dB`}
                    min={-12}
                    max={12}
                    step={0.5}
                    value={offset}
                    accent="cyan"
                    ariaLabel={`Calibration ${hz} Hz`}
                    onChange={(v) => handleCalibrationOffsetChange(idx, v)}
                  />
                  <button
                    type="button"
                    className={`btn btn-sm ${isTesting ? 'btn-active-amber' : ''}`}
                    onClick={() => toggleTestTone(idx)}
                  >
                    {isTesting ? <VolumeX size={13} /> : <Volume2 size={13} />}
                    <span>{isTesting ? t.eq.stopTone : t.eq.testTone}</span>
                  </button>
                </div>
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                focusynEngine.stopCalibrationTone();
                setTestingBand(null);
                onUpdateCalibration((p) => ({ ...p, enabled: false, offsets: [0, 0, 0, 0, 0, 0] }));
              }}
            >
              {t.eq.resetCal}
            </button>
          </div>
        </div>

        {/* Tinnitus Notch + Master Mastering */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className={`module-card ${state.calibration.notchEnabled ? 'active-layer' : ''}`}>
            <div className="card-top">
              <div>
                <div className="card-title">{t.eq.notchTitle}</div>
                <div className="card-desc">{t.eq.notchDesc}</div>
              </div>
              <button
                type="button"
                className={`pill-choice ${state.calibration.notchEnabled ? 'selected' : ''}`}
                onClick={() => onUpdateCalibration((p) => ({ ...p, notchEnabled: !p.notchEnabled }))}
              >
                {state.calibration.notchEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
            <Fader
              label="Notch Frequency"
              valueText={`${Math.round(state.calibration.notchHz)} Hz`}
              min={800}
              max={13500}
              step={50}
              value={state.calibration.notchHz}
              onChange={(notchHz) => onUpdateCalibration((p) => ({ ...p, notchHz }))}
            />
            <Fader
              label="Notch Q (Narrowness)"
              valueText={`Q ${state.calibration.notchQ.toFixed(1)}`}
              min={1.5}
              max={20}
              step={0.5}
              value={state.calibration.notchQ}
              onChange={(notchQ) => onUpdateCalibration((p) => ({ ...p, notchQ }))}
            />
          </div>

          <div className="module-card">
            <div className="card-top">
              <div className="card-title">
                <Shield size={16} style={{ color: 'var(--accent-cyan)' }} />
                <span>{t.eq.masterTitle}</span>
              </div>
              <button
                type="button"
                className={`pill-choice ${state.master.safeLimiter ? 'selected-cyan' : ''}`}
                onClick={() => onUpdateMaster({ safeLimiter: !state.master.safeLimiter })}
              >
                {t.eq.safeLimiter}
              </button>
            </div>
            <Fader
              label={t.eq.warmthSat}
              valueText={`${Math.round(state.master.warmth * 100)}%`}
              min={0}
              max={1}
              step={0.02}
              value={state.master.warmth}
              onChange={(warmth) => onUpdateMaster({ warmth })}
            />
            <Fader
              label={t.eq.stereoWidth}
              valueText={`${Math.round(state.master.stereoWidth * 100)}%`}
              min={0}
              max={1.4}
              step={0.02}
              value={state.master.stereoWidth}
              accent="cyan"
              onChange={(stereoWidth) => onUpdateMaster({ stereoWidth })}
            />
            <Fader
              label={t.eq.fadeDuration}
              valueText={`${state.master.fadeSeconds.toFixed(1)} s`}
              min={0.2}
              max={6}
              step={0.2}
              value={state.master.fadeSeconds}
              onChange={(fadeSeconds) => onUpdateMaster({ fadeSeconds })}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
