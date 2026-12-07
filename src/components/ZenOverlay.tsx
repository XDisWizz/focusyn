import React from 'react';
import { Minimize2, Pause, Play } from 'lucide-react';
import { Locale, T } from '../i18n/translations';
import { Fader } from './Fader';

interface ZenOverlayProps {
  isPlaying: boolean;
  volume: number;
  remainingSec: number;
  segmentLabel: string;
  intent: string;
  effectiveHz: number;
  locale: Locale;
  onTogglePlay: () => void;
  onVolumeChange: (v: number) => void;
  onClose: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const ZenOverlay: React.FC<ZenOverlayProps> = ({
  isPlaying,
  volume,
  remainingSec,
  segmentLabel,
  intent,
  effectiveHz,
  locale,
  onTogglePlay,
  onVolumeChange,
  onClose,
}) => {
  const t = T[locale];
  return (
    <div className="zen-overlay" role="dialog" aria-modal="true" aria-label={t.zenMode}>
      <button
        type="button"
        className="btn btn-sm"
        onClick={onClose}
        style={{ position: 'absolute', top: 20, right: 20 }}
      >
        <Minimize2 size={14} />
        <span>{t.exitZen}</span>
      </button>

      {intent && (
        <div style={{ fontSize: '1.1rem', color: 'var(--text-secondary)', maxWidth: 520 }}>
          {intent}
        </div>
      )}

      <div className={`zen-ring ${isPlaying ? 'active' : ''}`}>
        <span className="tag-badge cyan">{effectiveHz.toFixed(1)} Hz</span>
        <div className="mono-val" style={{ fontSize: '3.1rem', fontWeight: 600, letterSpacing: '-0.04em' }}>
          {formatClock(remainingSec)}
        </div>
        <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{segmentLabel}</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, width: 280 }}>
        <button type="button" className={`play-btn ${isPlaying ? 'playing' : ''}`} style={{ justifyContent: 'center' }} onClick={onTogglePlay}>
          {isPlaying ? <Pause size={18} /> : <Play size={18} />}
          <span>{isPlaying ? t.pause : t.play}</span>
        </button>

        <Fader
          label={t.masterVol}
          valueText={`${Math.round(volume * 100)}%`}
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={onVolumeChange}
        />
      </div>
    </div>
  );
};
