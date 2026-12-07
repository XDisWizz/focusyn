import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Locale, T } from '../i18n/translations';

interface BreathingModalProps {
  locale: Locale;
  onClose: () => void;
}

export const BreathingModal: React.FC<BreathingModalProps> = ({ locale, onClose }) => {
  const t = T[locale];
  const [mode, setMode] = useState<'box' | '478'>('box');
  const [running, setRunning] = useState(true);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setElapsed((e) => e + 0.1), 100);
    return () => clearInterval(id);
  }, [running]);

  const cycle = mode === 'box' ? [4, 4, 4, 4] : [4, 7, 8, 0];
  const total = cycle.reduce((a, b) => a + b, 0);
  const pos = elapsed % total;

  let phaseLabel: string = t.breathing.inhale;
  let phaseRem = 4;
  let scale = 1;

  if (pos < cycle[0]) {
    phaseLabel = t.breathing.inhale;
    phaseRem = Math.ceil(cycle[0] - pos);
    scale = 0.72 + (pos / cycle[0]) * 0.45;
  } else if (pos < cycle[0] + cycle[1]) {
    phaseLabel = t.breathing.hold;
    phaseRem = Math.ceil(cycle[0] + cycle[1] - pos);
    scale = 1.17;
  } else if (pos < cycle[0] + cycle[1] + cycle[2]) {
    phaseLabel = t.breathing.exhale;
    const sub = pos - cycle[0] - cycle[1];
    phaseRem = Math.ceil(cycle[2] - sub);
    scale = 1.17 - (sub / cycle[2]) * 0.45;
  } else {
    phaseLabel = t.breathing.hold;
    phaseRem = Math.ceil(total - pos);
    scale = 0.72;
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="modal-card" style={{ alignItems: 'center', textAlign: 'center' }}>
        <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ fontSize: '1.1rem' }}>{t.breathing.title}</h3>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label={t.breathing.close}>
            <X size={15} />
          </button>
        </div>

        <div className="pill-group">
          <button
            type="button"
            className={`pill-choice ${mode === 'box' ? 'selected-cyan' : ''}`}
            onClick={() => {
              setMode('box');
              setElapsed(0);
            }}
          >
            {t.breathing.box}
          </button>
          <button
            type="button"
            className={`pill-choice ${mode === '478' ? 'selected-cyan' : ''}`}
            onClick={() => {
              setMode('478');
              setElapsed(0);
            }}
          >
            {t.breathing.relax}
          </button>
        </div>

        <div style={{ height: 210, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div
            style={{
              width: 150,
              height: 150,
              borderRadius: '50%',
              background: 'var(--accent-cyan-soft)',
              border: '2px solid var(--accent-cyan)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              transform: `scale(${running ? scale : 0.9})`,
              transition: 'transform 0.12s linear',
            }}
          >
            <div style={{ fontWeight: 600, fontSize: '1.05rem' }}>{phaseLabel}</div>
            <div className="mono-val" style={{ fontSize: '1.8rem', color: 'var(--accent-cyan)' }}>
              {phaseRem}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button type="button" className="btn btn-primary" onClick={() => setRunning((r) => !r)}>
            {running ? t.breathing.stop : t.breathing.start}
          </button>
          <button type="button" className="btn" onClick={onClose}>
            {t.breathing.close}
          </button>
        </div>
      </div>
    </div>
  );
};
