import React from 'react';
import { Pause, Play, Share2, Sparkles, Timer, Volume2, VolumeX } from 'lucide-react';
import { BRAINWAVE_BANDS, FOCUSYN_PRESETS, QUICK_FLOW_PRESETS } from '../data/presets';
import { Locale, T } from '../i18n/translations';
import { FocusynState } from '../types/audio';

interface StudioDeckProps {
  state: FocusynState;
  isPlaying: boolean;
  activePresetId: string | null;
  locale: Locale;
  timerRunning: boolean;
  remainingSec: number;
  currentSegmentLabel: string;
  effectiveBeatHz: number;
  onTogglePlay: () => void;
  onVolumeChange: (v: number) => void;
  onToggleMute: () => void;
  onToggleDrift: () => void;
  onSelectQuickPreset: (presetId: string) => void;
  onToggleTimer: () => void;
  onShareUrl: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function parseRange(range: string): [number, number] {
  const nums = range.match(/[\d.]+/g)?.map(Number) ?? [];
  return [nums[0] ?? 0, nums[1] ?? nums[0] ?? 0];
}

/** Picks the band containing hz, else the nearest one by its default frequency. */
function bandFor(hz: number) {
  const inside = BRAINWAVE_BANDS.find((b) => {
    const [lo, hi] = parseRange(b.range);
    return hz >= lo && hz <= hi;
  });
  if (inside) return inside;
  return BRAINWAVE_BANDS.reduce((best, b) =>
    Math.abs(b.defaultHz - hz) < Math.abs(best.defaultHz - hz) ? b : best,
  );
}

export const StudioDeck: React.FC<StudioDeckProps> = ({
  state,
  isPlaying,
  activePresetId,
  locale,
  timerRunning,
  remainingSec,
  currentSegmentLabel,
  effectiveBeatHz,
  onTogglePlay,
  onVolumeChange,
  onToggleMute,
  onToggleDrift,
  onSelectQuickPreset,
  onToggleTimer,
  onShareUrl,
}) => {
  const t = T[locale];
  const hzText = effectiveBeatHz.toFixed(1);
  const hzLabel = locale === 'cs' ? hzText.replace('.', ',') : hzText;
  const band = bandFor(effectiveBeatHz);
  const preset = FOCUSYN_PRESETS.find((p) => p.id === activePresetId);
  const am = state.entrainment.phaseLockAM;
  const amPercent = am.enabled ? Math.round(am.depth * 100) : 0;
  const meterPct = Math.min(100, (effectiveBeatHz / 44) * 100);

  return (
    <section className="studio-deck" aria-label="Studio Deck">
      <div className="hero-main">
        <div className="hero-copy">
          <span className="hero-eyebrow">
            <span className={`live-dot ${isPlaying ? 'on' : ''}`} />
            {isPlaying ? t.hero.live : t.hero.idle}
          </span>
          <h2 className="hero-title">
            {t.hero.line1}
            <span>
              {t.hero.line2} <em>{hzLabel}</em> Hz.
            </span>
          </h2>
          <p className="hero-lede">{t.hero.lede}</p>
          <div className="hero-transport">
            <button
              type="button"
              className={`orb-play ${isPlaying ? 'playing' : ''}`}
              onClick={onTogglePlay}
              aria-label={isPlaying ? t.pause : t.play}
            >
              <span className="orb-play-ring" />
              <span className="orb-play-core">
                {isPlaying ? <Pause size={30} /> : <Play size={30} style={{ marginLeft: 4 }} />}
              </span>
            </button>
            <div className="now-playing">
              <strong>{preset ? preset.name[locale] : t.hero.customMix}</strong>
              <span>
                {isPlaying ? `● ${t.live}` : `○ ${t.standby}`} · {currentSegmentLabel}
              </span>
            </div>
          </div>
        </div>

        <aside className="hero-hud" aria-label={t.hero.beat}>
          <div className="hud-card">
            <div className="hud-label">{t.hero.beat}</div>
            <div className="hud-value mono-val">
              {hzLabel}
              <small>Hz</small>
            </div>
            <div className="hud-meter">
              <span style={{ width: `${meterPct}%` }} />
            </div>
          </div>
          <div className="hud-card">
            <div className="hud-label">
              {t.hero.band} · {band.range}
            </div>
            <div className="hud-title">{band.name[locale]}</div>
            <div className="hud-text">{band.benefit[locale]}</div>
          </div>
          <div className="hud-card hud-row">
            <span>{t.hero.amDepth}</span>
            <strong>{am.enabled ? `${amPercent} %` : t.hero.off}</strong>
          </div>
        </aside>
      </div>

      <div className="hero-bottom">
        <div className="transport-bar">
          <div className="master-vol-box">
            <button
              type="button"
              className="btn btn-sm"
              onClick={onToggleMute}
              aria-label={state.master.muted ? t.unmute : t.mute}
            >
              {state.master.muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
            <input
              type="range"
              className="fader-input"
              min={0}
              max={1}
              step={0.01}
              value={state.master.volume}
              aria-label={t.masterVol}
              onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
              style={{
                background: `linear-gradient(to right, var(--wave-a) 0%, var(--wave-b) ${
                  state.master.volume * 100
                }%, var(--bg-inset) ${state.master.volume * 100}%, var(--bg-inset) 100%)`,
              }}
            />
            <span className="mono-val" style={{ minWidth: 38, textAlign: 'right', fontSize: '0.78rem' }}>
              {Math.round(state.master.volume * 100)}%
            </span>
          </div>

          <button
            type="button"
            className={`btn ${state.master.driftEnabled ? 'btn-active-amber' : ''}`}
            onClick={onToggleDrift}
          >
            <Sparkles size={15} />
            <span>{t.drift}</span>
          </button>

          <button
            type="button"
            className={`timer-pill ${timerRunning ? 'running' : ''}`}
            onClick={onToggleTimer}
            title={currentSegmentLabel}
          >
            <Timer size={15} style={{ color: timerRunning ? 'var(--accent-cyan)' : 'var(--text-muted)' }} />
            <span className="mono-val" style={{ fontWeight: 600 }}>
              {formatClock(remainingSec)}
            </span>
          </button>

          <button type="button" className="btn" onClick={onShareUrl}>
            <Share2 size={15} />
            <span>{t.shareUrl}</span>
          </button>
        </div>

        <div className="quick-flow-row">
          <span className="quick-flow-label">{t.instantFlow}</span>
          {QUICK_FLOW_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`quick-chip ${activePresetId === p.id ? 'active' : ''}`}
              onClick={() => onSelectQuickPreset(p.id)}
            >
              <span>{p.name[locale]}</span>
              <span className="mono-val" style={{ fontSize: '0.72rem', opacity: 0.7 }}>
                {p.targetHz} Hz
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
