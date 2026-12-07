import React from 'react';
import { X } from 'lucide-react';
import { Locale, T } from '../i18n/translations';

interface ShortcutsModalProps {
  locale: Locale;
  onClose: () => void;
}

export const ShortcutsModal: React.FC<ShortcutsModalProps> = ({ locale, onClose }) => {
  const t = T[locale];
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ fontSize: '1.1rem' }}>{t.shortcutsModal.title}</h3>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close">
            <X size={15} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {t.shortcutsModal.items.map(([key, desc]) => (
            <div
              key={key}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '7px 10px',
                borderRadius: 8,
                background: 'var(--bg-inset)',
                border: '1px solid var(--border)',
              }}
            >
              <span style={{ color: 'var(--text-secondary)' }}>{desc}</span>
              <kbd className="tag-badge amber">{key}</kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
