import React, { useRef, useState } from 'react';
import { BookmarkPlus, Download, FileAudio, Play, Share2, Trash2, Upload } from 'lucide-react';
import { renderFocusynToWav } from '../audio/WavExporter';
import { FOCUSYN_PRESETS, PresetCategory } from '../data/presets';
import { Locale, T } from '../i18n/translations';
import { FocusynState } from '../types/audio';
import { exportPresetJson, importPresetJson } from '../utils/urlCodec';

export interface SavedUserPreset {
  id: string;
  name: string;
  createdAt: string;
  state: FocusynState;
}

interface LibraryTabProps {
  state: FocusynState;
  locale: Locale;
  activePresetId: string | null;
  savedPresets: SavedUserPreset[];
  onLoadCuratedPreset: (presetId: string) => void;
  onSaveUserPreset: (name: string) => void;
  onLoadUserPreset: (preset: SavedUserPreset) => void;
  onDeleteUserPreset: (id: string) => void;
  onImportState: (name: string, nextState: FocusynState) => void;
  onShareUrl: () => void;
  onNotify: (msg: string) => void;
}

export const LibraryTab: React.FC<LibraryTabProps> = ({
  state,
  locale,
  activePresetId,
  savedPresets,
  onLoadCuratedPreset,
  onSaveUserPreset,
  onLoadUserPreset,
  onDeleteUserPreset,
  onImportState,
  onShareUrl,
  onNotify,
}) => {
  const t = T[locale];
  const [cat, setCat] = useState<'all' | PresetCategory>('all');
  const [customName, setCustomName] = useState('');
  const [wavSeconds, setWavSeconds] = useState<60 | 180 | 300>(60);
  const [rendering, setRendering] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const filtered = cat === 'all' ? FOCUSYN_PRESETS : FOCUSYN_PRESETS.filter((p) => p.category === cat);
  const categories: Array<'all' | PresetCategory> = ['all', 'focus', 'adhd', 'study', 'creative', 'calm'];

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customName.trim() || `Focusyn Mix ${savedPresets.length + 1}`;
    onSaveUserPreset(trimmed);
    setCustomName('');
  };

  const handleExportJson = () => {
    const json = exportPresetJson(state.session.intent || 'Focusyn Mix', state);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'focusyn-preset.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = importPresetJson(text);
    if (parsed) {
      onImportState(parsed.name, parsed.state);
      onNotify(`Loaded: ${parsed.name}`);
    } else {
      onNotify('Invalid JSON preset file');
    }
    e.target.value = '';
  };

  const handleRenderWav = async () => {
    if (rendering) return;
    setRendering(true);
    try {
      const blob = await renderFocusynToWav(state, wavSeconds);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `focusyn-${activePresetId || 'custom'}-${wavSeconds}s.wav`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify(`WAV exported (${wavSeconds}s)`);
    } catch {
      onNotify('WAV render failed in this browser');
    } finally {
      setRendering(false);
    }
  };

  return (
    <div className="rack-panel">
      {/* Curated Presets */}
      <div className="section-head">
        <h2 className="section-title">{t.lib.curatedTitle}</h2>
        <div className="pill-group">
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              className={`pill-choice ${cat === c ? 'selected' : ''}`}
              onClick={() => setCat(c)}
            >
              {c === 'all' ? t.lib.all : t.lib.categories[c]}
            </button>
          ))}
        </div>
      </div>

      <div className="module-grid-3">
        {filtered.map((preset) => {
          const isActive = activePresetId === preset.id;
          return (
            <div key={preset.id} className={`module-card ${isActive ? 'active-layer' : ''}`}>
              <div className="card-top">
                <div>
                  <div className="card-title">{preset.name[locale]}</div>
                  <div className="card-desc">{preset.subtitle[locale]}</div>
                </div>
                <span className="tag-badge amber">{preset.targetHz} Hz</span>
              </div>
              <div className="pill-group">
                {preset.tags.map((tg) => (
                  <span key={tg} className="tag-badge">
                    {tg}
                  </span>
                ))}
              </div>
              <button
                type="button"
                className={`btn btn-sm ${isActive ? 'btn-active-amber' : 'btn-primary'}`}
                onClick={() => onLoadCuratedPreset(preset.id)}
              >
                <Play size={13} />
                <span>{t.lib.loadAndPlay}</span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Saved User Presets + Portability + Offline WAV Export */}
      <div className="module-grid-2">
        <div className="module-card">
          <div className="card-title">{t.lib.savedTitle}</div>
          <form onSubmit={handleSave} style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              className="studio-input"
              placeholder={t.lib.savePlaceholder}
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
            />
            <button type="submit" className="btn btn-primary">
              <BookmarkPlus size={15} />
              <span>{t.lib.saveBtn}</span>
            </button>
          </form>

          {savedPresets.length === 0 ? (
            <div className="card-desc">{t.lib.noSaved}</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {savedPresets.map((sp) => (
                <div
                  key={sp.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '8px 10px',
                    borderRadius: 9,
                    background: 'var(--bg-inset)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.84rem' }}>{sp.name}</div>
                    <div className="card-desc mono-val">{sp.createdAt.slice(0, 10)}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn btn-sm btn-cyan" onClick={() => onLoadUserPreset(sp)}>
                      {t.lib.loadBtn}
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => onDeleteUserPreset(sp.id)}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div style={{ borderTop: '1px dashed var(--border)', paddingTop: 10, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" className="btn btn-sm" onClick={onShareUrl}>
              <Share2 size={13} />
              <span>{t.lib.copyShare}</span>
            </button>
            <button type="button" className="btn btn-sm" onClick={handleExportJson}>
              <Download size={13} />
              <span>{t.lib.exportJson}</span>
            </button>
            <button type="button" className="btn btn-sm" onClick={() => fileRef.current?.click()}>
              <Upload size={13} />
              <span>{t.lib.importJson}</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={handleImportFile}
            />
          </div>
        </div>

        {/* Offline WAV Export */}
        <div className="module-card active-cyan">
          <div className="card-title">
            <FileAudio size={18} style={{ color: 'var(--accent-cyan)' }} />
            <span>{t.lib.wavTitle}</span>
          </div>
          <div className="card-desc">{t.lib.wavDesc}</div>

          <div>
            <div className="fader-label" style={{ marginBottom: 6 }}>
              {t.lib.wavDuration}
            </div>
            <div className="pill-group">
              {([60, 180, 300] as const).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  className={`pill-choice ${wavSeconds === sec ? 'selected-cyan' : ''}`}
                  onClick={() => setWavSeconds(sec)}
                >
                  {sec / 60} min
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            disabled={rendering}
            onClick={handleRenderWav}
            style={{ marginTop: 'auto' }}
          >
            <Download size={16} />
            <span>{rendering ? t.lib.wavRendering : t.lib.wavBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
