import React, { useEffect, useRef } from 'react';
import {
  Activity,
  Pause,
  Play,
  Share2,
  Sparkles,
  Timer,
  Volume2,
  VolumeX,
  Waves,
} from 'lucide-react';
import { focusynEngine } from '../audio/FocusynEngine';
import { QUICK_FLOW_PRESETS } from '../data/presets';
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
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    let phase = 0;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const draw = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(300, Math.floor(rect.width));
      const h = Math.max(120, Math.floor(rect.height));

      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const style = getComputedStyle(document.documentElement);
      const amber = style.getPropertyValue('--accent-amber').trim() || '#E09F4C';
      const cyan = style.getPropertyValue('--accent-cyan').trim() || '#4CB8AC';
      const border = style.getPropertyValue('--border').trim() || '#262F3F';

      // Horizontal reference grid lines
      ctx.strokeStyle = border;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.5);
      ctx.lineTo(w, h * 0.5);
      ctx.stroke();

      const { spectrum, wave, rms } = focusynEngine.getAnalyserData();

      // 1. Spectrum Bars
      const barCount = 56;
      const barW = w / barCount;
      for (let i = 0; i < barCount; i++) {
        const idx = Math.floor(Math.pow(i / barCount, 1.45) * (spectrum.length * 0.55));
        const mag = isPlaying ? (spectrum[idx] || 0) / 255 : 0.08 + 0.05 * Math.sin(i * 0.25 + phase * 0.4);
        const barH = Math.max(3, mag * h * 0.72);
        ctx.fillStyle = i % 3 === 0 ? `${cyan}44` : `${amber}3D`;
        ctx.fillRect(i * barW + 2, h - barH, Math.max(2, barW - 4), barH);
      }

      // 2. Neural Phase-Lock Harmonic Wave (pulses gently with effectiveBeatHz)
      const pulseSpeed = isPlaying ? Math.min(0.28, 0.04 + effectiveBeatHz * 0.008) : 0.018;
      if (!prefersReduced) phase += pulseSpeed;

      ctx.beginPath();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = cyan;
      const amDepth = state.entrainment.phaseLockAM.enabled ? state.entrainment.phaseLockAM.depth : 0.2;
      const ampBase = isPlaying ? 14 + rms * 46 : 10;

      for (let x = 0; x <= w; x += 3) {
        const nx = x / w;
        const env = Math.sin(nx * Math.PI);
        const yVal =
          Math.sin(nx * 14 + phase) * ampBase * (0.65 + amDepth * 0.45) +
          Math.sin(nx * 29 - phase * 1.4) * (ampBase * 0.35);
        const y = h * 0.48 + yVal * env;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // 3. Real-time audio waveform overlay when live
      if (isPlaying && wave.length > 0) {
        ctx.beginPath();
        ctx.lineWidth = 1.6;
        ctx.strokeStyle = amber;
        const step = Math.max(1, Math.floor(wave.length / w));
        for (let x = 0; x < w; x += 2) {
          const sample = wave[(x * step) % wave.length] || 0;
          const y = h * 0.5 + sample * h * 0.45;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, effectiveBeatHz, state.entrainment.phaseLockAM.enabled, state.entrainment.phaseLockAM.depth]);

  const amPercent = state.entrainment.phaseLockAM.enabled
    ? Math.round(state.entrainment.phaseLockAM.depth * 100)
    : 0;

  return (
    <section className="studio-deck" aria-label="Studio Deck">
      {/* Live Resonator Canvas */}
      <div className="resonator-wrap">
        <canvas ref={canvasRef} className="resonator-canvas" />
        <div className="resonator-hud">
          <div className="hud-badge">
            <Waves size={14} style={{ color: 'var(--accent-cyan)' }} />
            <span className="mono-val">
              {effectiveBeatHz.toFixed(1)} Hz
            </span>
            <span style={{ opacity: 0.5 }}>|</span>
            <span className="mono-val">AM {amPercent}%</span>
          </div>

          <div className="hud-badge">
            <Activity size={14} style={{ color: 'var(--accent-amber)' }} />
            <span>{currentSegmentLabel}</span>
          </div>
        </div>
      </div>

      {/* Master Transport */}
      <div className="transport-bar">
        <button
          type="button"
          className={`play-btn ${isPlaying ? 'playing' : ''}`}
          onClick={onTogglePlay}
        >
          {isPlaying ? <Pause size={18} /> : <Play size={18} />}
          <span>{isPlaying ? t.pause : t.play}</span>
        </button>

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
              background: `linear-gradient(to right, var(--accent-amber) 0%, var(--accent-amber) ${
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

      {/* One-Tap Flow Launch */}
      <div className="quick-flow-row">
        <span className="quick-flow-label">{t.instantFlow}</span>
        {QUICK_FLOW_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={`quick-chip ${activePresetId === preset.id ? 'active' : ''}`}
            onClick={() => onSelectQuickPreset(preset.id)}
          >
            <span>{preset.name[locale]}</span>
            <span className="mono-val" style={{ fontSize: '0.7rem', opacity: 0.78 }}>
              {preset.targetHz}Hz
            </span>
          </button>
        ))}
      </div>
    </section>
  );
};
