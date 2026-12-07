import React from 'react';
import { HelpCircle, Keyboard, Maximize2, Moon, Sun, Sunrise } from 'lucide-react';
import { Locale, T } from '../i18n/translations';
import { getCircadianProfile } from '../utils/circadian';

interface HeaderProps {
  isPlaying: boolean;
  locale: Locale;
  onToggleLocale: () => void;
  theme: 'obsidian' | 'paper';
  onToggleTheme: () => void;
  circadianEnabled: boolean;
  onToggleCircadian: () => void;
  onOpenZen: () => void;
  onOpenShortcuts: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  isPlaying,
  locale,
  onToggleLocale,
  theme,
  onToggleTheme,
  circadianEnabled,
  onToggleCircadian,
  onOpenZen,
  onOpenShortcuts,
}) => {
  const t = T[locale];
  const circadian = getCircadianProfile();

  return (
    <header className="studio-header">
      <div className="brand-group">
        <svg width="36" height="36" viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <rect width="64" height="64" rx="14" fill="var(--bg-inset)" stroke="var(--border)" strokeWidth="2" />
          <circle cx="32" cy="32" r="20" stroke="var(--accent-cyan)" strokeWidth="2" strokeOpacity="0.55" strokeDasharray="4 3" />
          <path
            d="M14 32 C18 32, 20 18, 24 18 C28 18, 28 46, 32 46 C36 46, 36 22, 40 22 C44 22, 46 32, 50 32"
            stroke="var(--accent-amber)"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
        <div>
          <div className="brand-title-row">
            <h1 className="brand-name">Focusyn</h1>
            <span className={`status-pill ${isPlaying ? 'live' : ''}`}>
              <span className="status-dot" />
              {isPlaying ? t.live : t.standby}
            </span>
          </div>
          <div className="brand-tagline">{t.tagline}</div>
        </div>
      </div>

      <div className="header-actions">
        <button
          type="button"
          className={`btn btn-sm ${circadianEnabled ? 'btn-active-amber' : ''}`}
          onClick={onToggleCircadian}
          title={circadian.label[locale]}
        >
          <Sunrise size={14} />
          <span>{circadianEnabled ? circadian.label[locale] : t.circadian}</span>
        </button>

        <button type="button" className="btn btn-sm" onClick={onToggleLocale}>
          <span className="mono-val">{locale === 'cs' ? 'CS / EN' : 'EN / CS'}</span>
        </button>

        <button type="button" className="btn btn-sm" onClick={onToggleTheme}>
          {theme === 'obsidian' ? <Sun size={14} /> : <Moon size={14} />}
          <span>{theme === 'obsidian' ? t.themeLight : t.themeDark}</span>
        </button>

        <button type="button" className="btn btn-sm btn-cyan" onClick={onOpenZen}>
          <Maximize2 size={14} />
          <span>{t.zenMode}</span>
        </button>

        <button type="button" className="btn btn-sm" onClick={onOpenShortcuts} aria-label={t.shortcuts}>
          <Keyboard size={14} />
          <HelpCircle size={13} />
        </button>
      </div>
    </header>
  );
};
