import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Brain,
  Music,
  Sliders,
  Timer,
  Volume2,
} from 'lucide-react';
import { focusynEngine } from './audio/FocusynEngine';
import { BreathingModal } from './components/BreathingModal';
import { EqCalibrationTab } from './components/EqCalibrationTab';
import { GenerativeTab } from './components/GenerativeTab';
import { Header } from './components/Header';
import { LibraryTab, SavedUserPreset } from './components/LibraryTab';
import { MixTab } from './components/MixTab';
import { NeuralTab } from './components/NeuralTab';
import { SessionTab, StudyStats } from './components/SessionTab';
import { ShortcutsModal } from './components/ShortcutsModal';
import { StudioDeck } from './components/StudioDeck';
import { ZenOverlay } from './components/ZenOverlay';
import { WaveField } from './visual/WaveField';
import { FOCUSYN_PRESETS, SESSION_PROTOCOLS } from './data/presets';
import { Locale, T } from './i18n/translations';
import {
  cloneState,
  createDefaultState,
  FocusynState,
  LayerChannelState,
  NOISE_IDS,
  NoiseId,
  SOUNDSCAPE_IDS,
  SoundscapeId,
} from './types/audio';
import { decodeHashToState, encodeStateToHash } from './utils/urlCodec';

type TabId = 'mix' | 'neural' | 'generative' | 'session' | 'eq' | 'library';

const STORAGE_STATE_KEY = 'focusyn.state.v1';
const STORAGE_SAVED_KEY = 'focusyn.savedPresets.v1';
const STORAGE_STATS_KEY = 'focusyn.stats.v1';
const STORAGE_LOCALE_KEY = 'focusyn.locale.v1';
const STORAGE_THEME_KEY = 'focusyn.theme.v1';

function getTodayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

function loadInitialLocale(): Locale {
  const saved = localStorage.getItem(STORAGE_LOCALE_KEY);
  if (saved === 'cs' || saved === 'en') return saved;
  return navigator.language.toLowerCase().startsWith('cs') ? 'cs' : 'en';
}

function loadInitialTheme(): 'obsidian' | 'paper' {
  const saved = localStorage.getItem(STORAGE_THEME_KEY);
  return saved === 'paper' ? 'paper' : 'obsidian';
}

function loadInitialState(): FocusynState {
  if (window.location.hash) {
    const fromHash = decodeHashToState(window.location.hash);
    if (fromHash) return fromHash;
  }
  try {
    const raw = localStorage.getItem(STORAGE_STATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as FocusynState;
      if (parsed && parsed.master && parsed.noises && parsed.soundscapes && parsed.entrainment) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return FOCUSYN_PRESETS[0].build();
}

function loadSavedPresets(): SavedUserPreset[] {
  try {
    const raw = localStorage.getItem(STORAGE_SAVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedUserPreset[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadStudyStats(): StudyStats {
  const today = getTodayStr();
  try {
    const raw = localStorage.getItem(STORAGE_STATS_KEY);
    if (!raw) return { todayDate: today, todayMinutes: 0, totalSessions: 0, streakDays: 0 };
    const parsed = JSON.parse(raw) as StudyStats;
    if (parsed.todayDate !== today) {
      return {
        todayDate: today,
        todayMinutes: 0,
        totalSessions: parsed.totalSessions || 0,
        streakDays: parsed.streakDays || 0,
      };
    }
    return parsed;
  } catch {
    return { todayDate: today, todayMinutes: 0, totalSessions: 0, streakDays: 0 };
  }
}

export function App() {
  const [state, setState] = useState<FocusynState>(() => loadInitialState());
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>('mix');
  const [activePresetId, setActivePresetId] = useState<string | null>('deep-focus-14');
  const [locale, setLocale] = useState<Locale>(() => loadInitialLocale());
  const [theme, setTheme] = useState<'obsidian' | 'paper'>(() => loadInitialTheme());
  const [zenOpen, setZenOpen] = useState(false);
  const [breathingOpen, setBreathingOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [savedPresets, setSavedPresets] = useState<SavedUserPreset[]>(() => loadSavedPresets());
  const [stats, setStats] = useState<StudyStats>(() => loadStudyStats());

  // Session Timer & Ramp
  const [segmentIndex, setSegmentIndex] = useState(0);
  const [remainingSec, setRemainingSec] = useState(() => (state.session.segments[0]?.durationMin ?? 25) * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  const t = T[locale];

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Theme & Locale persistence
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem(STORAGE_THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = locale;
    localStorage.setItem(STORAGE_LOCALE_KEY, locale);
  }, [locale]);

  // Persist state & push to engine
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_STATE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
    focusynEngine.applyState(state);
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SAVED_KEY, JSON.stringify(savedPresets));
    } catch {
      // ignore
    }
  }, [savedPresets]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_STATS_KEY, JSON.stringify(stats));
    } catch {
      // ignore
    }
  }, [stats]);

  const handleTogglePlay = useCallback(async () => {
    if (isPlaying) {
      focusynEngine.pause();
      setIsPlaying(false);
    } else {
      await focusynEngine.play(state);
      setIsPlaying(true);
    }
  }, [isPlaying, state]);

  useEffect(() => {
    focusynEngine.registerMediaHandlers(
      () => {
        focusynEngine.play(state).then(() => setIsPlaying(true));
      },
      () => {
        focusynEngine.pause();
        setIsPlaying(false);
      },
    );
  }, [state]);

  // Active segment & Ramp interpolation
  const activeSegment = state.session.segments[segmentIndex] ?? state.session.segments[0];
  const rampValues = useMemo(() => {
    if (!timerRunning || !activeSegment) {
      return { hz: null as number | null, amDepth: null as number | null };
    }
    const total = Math.max(1, activeSegment.durationMin * 60);
    const progress = Math.max(0, Math.min(1, 1 - remainingSec / total));
    const hz = activeSegment.startHz + (activeSegment.endHz - activeSegment.startHz) * progress;
    return { hz, amDepth: activeSegment.amDepth };
  }, [timerRunning, activeSegment, remainingSec]);

  useEffect(() => {
    focusynEngine.setRampOverrides(rampValues.hz, rampValues.amDepth);
  }, [rampValues.hz, rampValues.amDepth]);

  // Timer countdown loop
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => {
        if (prev > 1) return prev - 1;

        // Segment finished
        const seg = state.session.segments[segmentIndex];
        if (seg && seg.phase === 'focus') {
          const today = getTodayStr();
          setStats((st) => ({
            todayDate: today,
            todayMinutes: (st.todayDate === today ? st.todayMinutes : 0) + seg.durationMin,
            totalSessions: st.totalSessions + 1,
            streakDays: Math.max(1, st.streakDays),
          }));
        }

        if (state.session.chimeEnabled) {
          focusynEngine.playTransitionChime(state);
        }

        const nextIdx = (segmentIndex + 1) % state.session.segments.length;
        const nextDur = (state.session.segments[nextIdx]?.durationMin ?? 25) * 60;
        setSegmentIndex(nextIdx);
        if (!state.session.autoAdvance) {
          setTimerRunning(false);
        }
        return nextDur;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, segmentIndex, state]);

  const loadAndPlayState = useCallback(
    async (nextState: FocusynState, presetId: string | null) => {
      // Preserve user's session setup and theme/calibration preferences unless preset overrides
      const merged = cloneState(nextState);
      merged.calibration = cloneState(state.calibration);
      merged.session = cloneState(state.session);
      merged.master.circadianEnabled = state.master.circadianEnabled;
      merged.master.volume = state.master.volume;
      setState(merged);
      setActivePresetId(presetId);
      await focusynEngine.play(merged);
      setIsPlaying(true);
    },
    [state.calibration, state.session, state.master.circadianEnabled, state.master.volume],
  );

  const handleSelectPreset = useCallback(
    (presetId: string) => {
      const found = FOCUSYN_PRESETS.find((p) => p.id === presetId);
      if (!found) return;
      loadAndPlayState(found.build(), found.id);
    },
    [loadAndPlayState],
  );

  const handleShareUrl = useCallback(async () => {
    const hash = encodeStateToHash(state);
    window.history.replaceState(null, '', hash);
    const fullUrl = window.location.href;
    try {
      await navigator.clipboard.writeText(fullUrl);
      notify(t.copied);
    } catch {
      notify(t.copied);
    }
  }, [state, notify, t.copied]);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');

      if (e.key === 'Escape') {
        setShortcutsOpen(false);
        setBreathingOpen(false);
        setZenOpen(false);
        return;
      }
      if (isTyping) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key.toLowerCase() === 'm') {
        setState((s) => ({ ...s, master: { ...s.master, muted: !s.master.muted } }));
      } else if (e.key.toLowerCase() === 'z') {
        setZenOpen((v) => !v);
      } else if (e.key.toLowerCase() === 'd') {
        setState((s) => ({ ...s, master: { ...s.master, driftEnabled: !s.master.driftEnabled } }));
      } else if (e.key === '?') {
        setShortcutsOpen((v) => !v);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setState((s) => ({
          ...s,
          master: { ...s.master, volume: Math.min(1, +(s.master.volume + 0.05).toFixed(2)) },
        }));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setState((s) => ({
          ...s,
          master: { ...s.master, volume: Math.max(0, +(s.master.volume - 0.05).toFixed(2)) },
        }));
      } else if (['1', '2', '3', '4', '5', '6'].includes(e.key)) {
        const order: TabId[] = ['mix', 'neural', 'generative', 'session', 'eq', 'library'];
        setActiveTab(order[Number(e.key) - 1]);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay]);

  const effectiveBeatHz =
    rampValues.hz ??
    (state.entrainment.phaseLockAM.enabled
      ? state.entrainment.phaseLockAM.rateHz
      : state.entrainment.binaural.enabled
        ? state.entrainment.binaural.beatHz
        : state.entrainment.isochronic.enabled
          ? state.entrainment.isochronic.pulseHz
          : state.entrainment.monaural.beatHz);

  const activeLayerCount =
    NOISE_IDS.filter((id) => state.noises[id].volume > 0.002).length +
    SOUNDSCAPE_IDS.filter((id) => state.soundscapes[id].volume > 0.002).length +
    (state.generative.enabled && state.generative.volume > 0.002 ? 1 : 0);

  const tabItems: Array<{ id: TabId; num: string; label: string; icon: React.ReactNode }> = [
    { id: 'mix', num: '01', label: t.tabs.mix, icon: <Volume2 size={15} /> },
    { id: 'neural', num: '02', label: t.tabs.neural, icon: <Brain size={15} /> },
    { id: 'generative', num: '03', label: t.tabs.generative, icon: <Music size={15} /> },
    { id: 'session', num: '04', label: t.tabs.session, icon: <Timer size={15} /> },
    { id: 'eq', num: '05', label: t.tabs.eq, icon: <Sliders size={15} /> },
    { id: 'library', num: '06', label: t.tabs.library, icon: <Bookmark size={15} /> },
  ];

  const engineInfo = focusynEngine.getInfo();

  return (
    <div className="app-shell">
      <WaveField isPlaying={isPlaying} beatHz={effectiveBeatHz} />
      <Header
        isPlaying={isPlaying}
        locale={locale}
        onToggleLocale={() => setLocale((l) => (l === 'cs' ? 'en' : 'cs'))}
        theme={theme}
        onToggleTheme={() => setTheme((th) => (th === 'obsidian' ? 'paper' : 'obsidian'))}
        circadianEnabled={state.master.circadianEnabled}
        onToggleCircadian={() =>
          setState((s) => ({
            ...s,
            master: { ...s.master, circadianEnabled: !s.master.circadianEnabled },
          }))
        }
        onOpenZen={() => setZenOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
      />

      <StudioDeck
        state={state}
        isPlaying={isPlaying}
        activePresetId={activePresetId}
        locale={locale}
        timerRunning={timerRunning}
        remainingSec={remainingSec}
        currentSegmentLabel={activeSegment?.label || 'Focus'}
        effectiveBeatHz={effectiveBeatHz}
        onTogglePlay={handleTogglePlay}
        onVolumeChange={(volume) =>
          setState((s) => ({ ...s, master: { ...s.master, volume, muted: false } }))
        }
        onToggleMute={() =>
          setState((s) => ({ ...s, master: { ...s.master, muted: !s.master.muted } }))
        }
        onToggleDrift={() =>
          setState((s) => ({
            ...s,
            master: { ...s.master, driftEnabled: !s.master.driftEnabled },
          }))
        }
        onSelectQuickPreset={handleSelectPreset}
        onToggleTimer={() => setTimerRunning((r) => !r)}
        onShareUrl={handleShareUrl}
      />

      <nav className="tab-rail" aria-label="Studio Modules">
        {tabItems.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            <span className="tab-num">{tab.num}</span>
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </nav>

      <main className="studio-main" key={activeTab}>
        {activeTab === 'mix' && (
          <MixTab
            state={state}
            locale={locale}
            onUpdateNoise={(id: NoiseId, patch: Partial<LayerChannelState>) => {
              setActivePresetId(null);
              setState((s) => ({
                ...s,
                noises: { ...s.noises, [id]: { ...s.noises[id], ...patch } },
              }));
            }}
            onUpdateSoundscape={(id: SoundscapeId, patch: Partial<LayerChannelState>) => {
              setActivePresetId(null);
              setState((s) => ({
                ...s,
                soundscapes: { ...s.soundscapes, [id]: { ...s.soundscapes[id], ...patch } },
              }));
            }}
            onClearAllLayers={() => {
              setActivePresetId(null);
              setState((s) => {
                const next = cloneState(s);
                for (const id of NOISE_IDS) next.noises[id].volume = 0;
                for (const id of SOUNDSCAPE_IDS) next.soundscapes[id].volume = 0;
                return next;
              });
            }}
          />
        )}

        {activeTab === 'neural' && (
          <NeuralTab
            state={state}
            locale={locale}
            onUpdateEntrainment={(updater) => {
              setActivePresetId(null);
              setState((s) => ({ ...s, entrainment: updater(s.entrainment) }));
            }}
          />
        )}

        {activeTab === 'generative' && (
          <GenerativeTab
            state={state}
            locale={locale}
            onUpdateGenerative={(updater) => {
              setActivePresetId(null);
              setState((s) => ({ ...s, generative: updater(s.generative) }));
            }}
          />
        )}

        {activeTab === 'session' && (
          <SessionTab
            state={state}
            locale={locale}
            timerRunning={timerRunning}
            segmentIndex={segmentIndex}
            remainingSec={remainingSec}
            stats={stats}
            onToggleTimer={() => setTimerRunning((r) => !r)}
            onResetTimer={() => {
              setTimerRunning(false);
              setSegmentIndex(0);
              setRemainingSec((state.session.segments[0]?.durationMin ?? 25) * 60);
            }}
            onSkipSegment={() => {
              const next = (segmentIndex + 1) % state.session.segments.length;
              setSegmentIndex(next);
              setRemainingSec((state.session.segments[next]?.durationMin ?? 25) * 60);
            }}
            onOpenBreathing={() => setBreathingOpen(true)}
            onUpdateSession={(updater) =>
              setState((s) => ({ ...s, session: updater(s.session) }))
            }
            onSelectProtocol={(protocolId) => {
              const proto = SESSION_PROTOCOLS.find((p) => p.id === protocolId);
              if (!proto) return;
              setTimerRunning(false);
              setSegmentIndex(0);
              setRemainingSec((proto.segments[0]?.durationMin ?? 25) * 60);
              setState((s) => ({
                ...s,
                session: {
                  ...s.session,
                  protocolId: proto.id,
                  segments: proto.segments.map((seg) => ({ ...seg })),
                },
              }));
            }}
          />
        )}

        {activeTab === 'eq' && (
          <EqCalibrationTab
            state={state}
            locale={locale}
            onUpdateEq={(updater) => setState((s) => ({ ...s, eq: updater(s.eq) }))}
            onUpdateCalibration={(updater) =>
              setState((s) => ({ ...s, calibration: updater(s.calibration) }))
            }
            onUpdateMaster={(patch) =>
              setState((s) => ({ ...s, master: { ...s.master, ...patch } }))
            }
          />
        )}

        {activeTab === 'library' && (
          <LibraryTab
            state={state}
            locale={locale}
            activePresetId={activePresetId}
            savedPresets={savedPresets}
            onLoadCuratedPreset={handleSelectPreset}
            onSaveUserPreset={(name) => {
              const entry: SavedUserPreset = {
                id: `user-${Date.now()}`,
                name,
                createdAt: new Date().toISOString(),
                state: cloneState(state),
              };
              setSavedPresets((prev) => [entry, ...prev]);
              notify(`Saved: ${name}`);
            }}
            onLoadUserPreset={(preset) => {
              loadAndPlayState(preset.state, null);
              notify(`Loaded: ${preset.name}`);
            }}
            onDeleteUserPreset={(id) =>
              setSavedPresets((prev) => prev.filter((p) => p.id !== id))
            }
            onImportState={(name, imported) => {
              setState(imported);
              setActivePresetId(null);
              notify(`Imported: ${name}`);
            }}
            onShareUrl={handleShareUrl}
            onNotify={notify}
          />
        )}
      </main>

      <footer className="telemetry-footer">
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          <span>
            {t.footer.sampleRate}:{' '}
            <strong className="mono-val">{(engineInfo.sampleRate / 1000).toFixed(1)} kHz</strong>
          </span>
          <span>
            {t.footer.activeEntrainment}:{' '}
            <strong className="mono-val">{effectiveBeatHz.toFixed(1)} Hz</strong>
          </span>
          <span>
            {t.mix.activeLayers}: <strong className="mono-val">{activeLayerCount}</strong>
          </span>
          <span>
            {t.footer.mode}:{' '}
            <strong>
              {state.entrainment.binaural.enabled ? t.footer.headphones : t.footer.speakers}
            </strong>
          </span>
        </div>
        <div>{t.footer.openSource}</div>
      </footer>

      {zenOpen && (
        <ZenOverlay
          isPlaying={isPlaying}
          volume={state.master.volume}
          remainingSec={remainingSec}
          segmentLabel={activeSegment?.label || 'Focus'}
          intent={state.session.intent}
          effectiveHz={effectiveBeatHz}
          locale={locale}
          onTogglePlay={handleTogglePlay}
          onVolumeChange={(volume) =>
            setState((s) => ({ ...s, master: { ...s.master, volume } }))
          }
          onClose={() => setZenOpen(false)}
        />
      )}

      {breathingOpen && (
        <BreathingModal locale={locale} onClose={() => setBreathingOpen(false)} />
      )}

      {shortcutsOpen && (
        <ShortcutsModal locale={locale} onClose={() => setShortcutsOpen(false)} />
      )}

      {toast && <div className="toast-pill">{toast}</div>}
    </div>
  );
}

// Keep unused export clean if ever needed
export { createDefaultState };
export default App;
