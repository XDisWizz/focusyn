import React from 'react';
import { Bell, Pause, Play, Plus, RotateCcw, SkipForward, Trash2, Wind } from 'lucide-react';
import { SESSION_PROTOCOLS } from '../data/presets';
import { Locale, T } from '../i18n/translations';
import { FocusynState, RampSegment, SessionPhase } from '../types/audio';

export interface StudyStats {
  todayDate: string;
  todayMinutes: number;
  totalSessions: number;
  streakDays: number;
}

interface SessionTabProps {
  state: FocusynState;
  locale: Locale;
  timerRunning: boolean;
  segmentIndex: number;
  remainingSec: number;
  stats: StudyStats;
  onToggleTimer: () => void;
  onResetTimer: () => void;
  onSkipSegment: () => void;
  onOpenBreathing: () => void;
  onUpdateSession: (updater: (prev: FocusynState['session']) => FocusynState['session']) => void;
  onSelectProtocol: (protocolId: string) => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const SessionTab: React.FC<SessionTabProps> = ({
  state,
  locale,
  timerRunning,
  segmentIndex,
  remainingSec,
  stats,
  onToggleTimer,
  onResetTimer,
  onSkipSegment,
  onOpenBreathing,
  onUpdateSession,
  onSelectProtocol,
}) => {
  const t = T[locale];
  const segments = state.session.segments;
  const totalMin = segments.reduce((acc, s) => acc + s.durationMin, 0) || 1;
  const activeSeg = segments[segmentIndex] ?? segments[0];

  // SVG frequency ramp chart coordinates
  const svgW = 720;
  const svgH = 135;
  const padLeft = 44;
  const plotW = svgW - padLeft - 10;
  const maxHz = 45;
  let accMin = 0;
  const points: string[] = [];
  let playheadX = padLeft;

  segments.forEach((seg, idx) => {
    const x1 = padLeft + (accMin / totalMin) * plotW;
    const x2 = padLeft + ((accMin + seg.durationMin) / totalMin) * plotW;
    const y1 = svgH - 14 - (Math.min(maxHz, seg.startHz) / maxHz) * (svgH - 28);
    const y2 = svgH - 14 - (Math.min(maxHz, seg.endHz) / maxHz) * (svgH - 28);
    points.push(`${x1.toFixed(1)},${y1.toFixed(1)}`);
    points.push(`${x2.toFixed(1)},${y2.toFixed(1)}`);
    if (idx === segmentIndex && seg.durationMin > 0) {
      const elapsedRatio = Math.max(0, Math.min(1, 1 - remainingSec / (seg.durationMin * 60)));
      playheadX = x1 + (x2 - x1) * elapsedRatio;
    }
    accMin += seg.durationMin;
  });

  const updateSegment = (idx: number, patch: Partial<RampSegment>) => {
    onUpdateSession((prev) => ({
      ...prev,
      segments: prev.segments.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    }));
  };

  const addSegment = () => {
    onUpdateSession((prev) => ({
      ...prev,
      segments: [
        ...prev.segments,
        {
          id: `seg-${Date.now()}`,
          label: 'Custom Block',
          durationMin: 20,
          startHz: 14,
          endHz: 16,
          phase: 'focus',
          amDepth: 0.4,
        },
      ],
    }));
  };

  const removeSegment = (idx: number) => {
    if (segments.length <= 1) return;
    onUpdateSession((prev) => ({
      ...prev,
      segments: prev.segments.filter((_, i) => i !== idx),
    }));
  };

  return (
    <div className="rack-panel">
      {/* Focus Cockpit */}
      <div className="module-grid-2">
        <div className="module-card active-cyan" style={{ justifyContent: 'space-between' }}>
          <div className="card-top">
            <div>
              <div className="card-title">{activeSeg?.label}</div>
              <div className="card-desc">
                {t.session.phases[activeSeg?.phase ?? 'focus']} •{' '}
                <span className="mono-val">
                  {activeSeg?.startHz} → {activeSeg?.endHz} Hz
                </span>
              </div>
            </div>
            <span className="tag-badge cyan">
              {segmentIndex + 1} / {segments.length}
            </span>
          </div>

          <div
            className="mono-val"
            style={{ fontSize: '2.7rem', fontWeight: 600, letterSpacing: '-0.04em', lineHeight: 1.1 }}
          >
            {formatClock(remainingSec)}
          </div>

          <input
            type="text"
            className="studio-input"
            placeholder={t.session.intentPlaceholder}
            value={state.session.intent}
            onChange={(e) => onUpdateSession((p) => ({ ...p, intent: e.target.value }))}
          />

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="btn btn-primary" onClick={onToggleTimer}>
              {timerRunning ? <Pause size={15} /> : <Play size={15} />}
              <span>{timerRunning ? t.session.pauseTimer : t.session.startTimer}</span>
            </button>
            <button type="button" className="btn" onClick={onResetTimer}>
              <RotateCcw size={15} />
              <span>{t.session.resetTimer}</span>
            </button>
            <button type="button" className="btn" onClick={onSkipSegment}>
              <SkipForward size={15} />
              <span>{t.session.skipSegment}</span>
            </button>
            <button type="button" className="btn btn-cyan" onClick={onOpenBreathing}>
              <Wind size={15} />
              <span>{t.session.breathingBtn}</span>
            </button>
          </div>
        </div>

        {/* Local Stats + Options */}
        <div className="module-card" style={{ justifyContent: 'space-between' }}>
          <div className="card-title">{t.session.statsTitle}</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
            <div className="module-card" style={{ background: 'var(--bg-inset)', padding: 12 }}>
              <span className="card-desc">{t.session.todayMin}</span>
              <span className="mono-val" style={{ fontSize: '1.5rem', fontWeight: 600, color: 'var(--accent-amber)' }}>
                {stats.todayMinutes}
              </span>
            </div>
            <div className="module-card" style={{ background: 'var(--bg-inset)', padding: 12 }}>
              <span className="card-desc">{t.session.totalSessions}</span>
              <span className="mono-val" style={{ fontSize: '1.5rem', fontWeight: 600, color: 'var(--accent-cyan)' }}>
                {stats.totalSessions}
              </span>
            </div>
            <div className="module-card" style={{ background: 'var(--bg-inset)', padding: 12 }}>
              <span className="card-desc">{t.session.streak}</span>
              <span className="mono-val" style={{ fontSize: '1.5rem', fontWeight: 600 }}>
                {stats.streakDays}d
              </span>
            </div>
          </div>

          <div className="pill-group">
            <button
              type="button"
              className={`pill-choice ${state.session.chimeEnabled ? 'selected' : ''}`}
              onClick={() => onUpdateSession((p) => ({ ...p, chimeEnabled: !p.chimeEnabled }))}
            >
              <Bell size={12} style={{ marginRight: 5, verticalAlign: 'middle' }} />
              {t.session.chime}
            </button>
            <button
              type="button"
              className={`pill-choice ${state.session.autoAdvance ? 'selected-cyan' : ''}`}
              onClick={() => onUpdateSession((p) => ({ ...p, autoAdvance: !p.autoAdvance }))}
            >
              {t.session.autoAdvance}
            </button>
          </div>
        </div>
      </div>

      {/* Programmable Frequency Ramp */}
      <div className="module-card">
        <div className="card-top">
          <div>
            <div className="card-title">{t.session.rampTitle}</div>
            <div className="card-desc">{t.session.rampDesc}</div>
          </div>
          <button type="button" className="btn btn-sm" onClick={addSegment}>
            <Plus size={14} />
            <span>{t.session.addSegment}</span>
          </button>
        </div>

        {/* Protocol selector */}
        <div className="pill-group">
          {SESSION_PROTOCOLS.map((proto) => (
            <button
              key={proto.id}
              type="button"
              className={`pill-choice ${state.session.protocolId === proto.id ? 'selected' : ''}`}
              onClick={() => onSelectProtocol(proto.id)}
              title={proto.description[locale]}
            >
              {proto.name[locale]}
            </button>
          ))}
        </div>

        {/* Interactive SVG Ramp Graph */}
        <div
          style={{
            background: 'var(--bg-inset)',
            border: '1px solid var(--border)',
            borderRadius: 10,
            padding: 8,
            overflow: 'hidden',
          }}
        >
          <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: 130, display: 'block' }}>
            {[10, 20, 30, 40].map((hz) => {
              const y = svgH - 14 - (hz / maxHz) * (svgH - 28);
              return (
                <g key={hz}>
                  <line x1={padLeft} y1={y} x2={svgW - 8} y2={y} stroke="var(--border)" strokeDasharray="3 4" />
                  <text x={4} y={y + 3} fill="var(--text-muted)" fontSize="10" fontFamily="JetBrains Mono">
                    {hz} Hz
                  </text>
                </g>
              );
            })}
            <polyline
              fill="none"
              stroke="var(--accent-cyan)"
              strokeWidth="2.5"
              strokeLinejoin="round"
              points={points.join(' ')}
            />
            <line
              x1={playheadX}
              y1={4}
              x2={playheadX}
              y2={svgH - 4}
              stroke="var(--accent-amber)"
              strokeWidth="2"
            />
          </svg>
        </div>

        {/* Segment Rows */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {segments.map((seg, idx) => (
            <div
              key={seg.id}
              className="segment-row"
              style={{
                background: idx === segmentIndex ? 'var(--accent-amber-soft)' : 'var(--bg-inset)',
                border: `1px solid ${idx === segmentIndex ? 'var(--accent-amber)' : 'var(--border)'}`,
              }}
            >
              <input
                type="text"
                className="studio-input"
                value={seg.label}
                aria-label="Segment label"
                onChange={(e) => updateSegment(idx, { label: e.target.value })}
              />
              <input
                type="number"
                className="studio-input mono-val"
                min={1}
                max={180}
                value={seg.durationMin}
                title="Duration (min)"
                onChange={(e) => updateSegment(idx, { durationMin: Math.max(1, Number(e.target.value) || 1) })}
              />
              <input
                type="number"
                className="studio-input mono-val"
                min={0.5}
                max={48}
                step={0.5}
                value={seg.startHz}
                title="Start Hz"
                onChange={(e) => updateSegment(idx, { startHz: Math.max(0.5, Math.min(48, Number(e.target.value) || 1)) })}
              />
              <input
                type="number"
                className="studio-input mono-val"
                min={0.5}
                max={48}
                step={0.5}
                value={seg.endHz}
                title="End Hz"
                onChange={(e) => updateSegment(idx, { endHz: Math.max(0.5, Math.min(48, Number(e.target.value) || 1)) })}
              />
              <select
                className="studio-select"
                value={seg.phase}
                onChange={(e) => updateSegment(idx, { phase: e.target.value as SessionPhase })}
              >
                {(['warmup', 'focus', 'cooldown', 'break'] as SessionPhase[]).map((ph) => (
                  <option key={ph} value={ph}>
                    {t.session.phases[ph]}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => removeSegment(idx)}
                disabled={segments.length <= 1}
                aria-label="Delete segment"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
