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
        <svg width="38" height="38" viewBox="0 0 34 34" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="brandWave" x1="0" y1="0" x2="34" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="var(--wave-a)" />
              <stop offset="1" stopColor="var(--wave-b)" />
            </linearGradient>
          </defs>
          <circle cx="17" cy="17" r="15" stroke="var(--wave-a)" strokeWidth="1.4" strokeOpacity="0.8" />
          <path d="M5 17 C9 8, 13 8, 17 17 S25 26, 29 17" stroke="url(#brandWave)" strokeWidth="2.4" strokeLinecap="round" />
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

        <button type="button" className="btn btn-sm btn-primary" onClick={onOpenZen}>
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
