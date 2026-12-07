import React from 'react';

interface FaderProps {
  label: string;
  valueText?: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  onChange: (val: number) => void;
  accent?: 'amber' | 'cyan';
  ariaLabel?: string;
}

export const Fader: React.FC<FaderProps> = ({
  label,
  valueText,
  min,
  max,
  step = 0.01,
  value,
  onChange,
  accent = 'amber',
  ariaLabel,
}) => {
  const pct = max === min ? 0 : ((value - min) / (max - min)) * 100;
  const fillColor = accent === 'cyan' ? 'var(--accent-cyan)' : 'var(--accent-amber)';

  return (
    <div className="fader-row">
      <div className="fader-head">
        <span className="fader-label">{label}</span>
        {valueText !== undefined && <span className="mono-val" style={{ color: 'var(--text-muted)' }}>{valueText}</span>}
      </div>
      <input
        type="range"
        className={`fader-input ${accent}`}
        min={min}
        max={max}
        step={step}
        value={value}
        aria-label={ariaLabel ?? label}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        style={{
          background: `linear-gradient(to right, ${fillColor} 0%, ${fillColor} ${pct}%, var(--bg-inset) ${pct}%, var(--bg-inset) 100%)`,
        }}
      />
    </div>
  );
};
