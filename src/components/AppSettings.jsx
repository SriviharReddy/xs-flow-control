import React from 'react';
import { ExternalLink } from 'lucide-react';
import HidDiagnostics from './HidDiagnostics';
import appIcon from '../assets/images/app_icon.svg';

function ToggleRow({ title, description, checked, onChange }) {
  return (
    <div className="double-bezel">
      <label
        className="double-bezel-inner"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '20px',
          cursor: 'pointer',
        }}
      >
        <div>
          <h4 style={{ margin: 0, fontSize: '13.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
            {title}
          </h4>
          <p style={{ margin: '3px 0 0 0', fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.45 }}>
            {description}
          </p>
        </div>

        <span style={{ position: 'relative', display: 'inline-block', width: '40px', height: '22px', flexShrink: 0 }}>
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => onChange(e.target.checked)}
            style={{ opacity: 0, width: 0, height: 0, position: 'absolute' }}
          />
          <span
            style={{
              position: 'absolute',
              inset: 0,
              backgroundColor: checked ? 'var(--accent-teal)' : 'rgba(255, 255, 255, 0.12)',
              transition: 'background-color 0.18s var(--ease-spring)',
              borderRadius: '999px',
            }}
          >
            <span
              style={{
                position: 'absolute',
                height: '16px',
                width: '16px',
                left: checked ? '21px' : '3px',
                top: '3px',
                backgroundColor: checked ? '#09090B' : '#F4F4F6',
                transition: 'left 0.18s var(--ease-spring)',
                borderRadius: '50%',
                boxShadow: '0 1px 3px rgba(0, 0, 0, 0.4)',
              }}
            />
          </span>
        </span>
      </label>
    </div>
  );
}

export default function AppSettings({ config = {}, onUpdateConfig }) {
  const closeToTray = config.close_to_tray ?? true;
  const startOnBoot = config.start_on_boot ?? false;

  return (
    <div className="page-container">
      <div className="page-header">
        <h2 className="page-title">Application Settings</h2>
        <p className="page-subtitle">
          Configure startup behavior, system tray integration, and inspect live WebHID diagnostics.
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <ToggleRow
          title="Close Window to System Tray"
          description="Keep XS Flow Control running quietly in the background tray when the window is closed."
          checked={closeToTray}
          onChange={(val) => onUpdateConfig({ ...config, close_to_tray: val })}
        />

        <ToggleRow
          title="Start with Windows"
          description="Automatically launch XS Flow Control minimized to the tray when you sign in."
          checked={startOnBoot}
          onChange={(val) => onUpdateConfig({ ...config, start_on_boot: val })}
        />

        {/* Brand / About Card */}
        <div className="double-bezel" style={{ marginTop: '4px' }}>
          <div className="double-bezel-inner" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                <img
                  src={appIcon}
                  alt="XS Flow Control"
                  style={{ width: '44px', height: '44px', borderRadius: '10px', flexShrink: 0 }}
                />
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <h3 style={{ margin: 0, fontSize: '14.5px', fontWeight: 600, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
                      XS Flow Control
                    </h3>
                    <span
                      className="tabular-nums"
                      style={{
                        fontSize: '10.5px',
                        fontWeight: 600,
                        color: 'var(--text-secondary)',
                        backgroundColor: 'rgba(255, 255, 255, 0.05)',
                        border: '1px solid var(--border-color)',
                        padding: '1px 7px',
                        borderRadius: '6px',
                      }}
                    >
                      v2.1.0
                    </span>
                  </div>
                  <p style={{ margin: '3px 0 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    Open-source desktop companion for XS Flow series wireless mice.
                  </p>
                </div>
              </div>

              <button
                onClick={() => {
                  const url = 'https://github.com/SriviharReddy/xs-flow-control';
                  if (typeof window !== 'undefined' && window.electronAPI?.openExternal) {
                    window.electronAPI.openExternal(url);
                  } else {
                    window.open(url, '_blank');
                  }
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  backgroundColor: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-primary)',
                  padding: '7px 12px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
                  e.currentTarget.style.borderColor = 'var(--border-strong)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.04)';
                  e.currentTarget.style.borderColor = 'var(--border-color)';
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                  <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
                </svg>
                <span>GitHub</span>
                <ExternalLink size={11} color="var(--text-muted)" />
              </button>
            </div>

            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', color: 'var(--text-muted)' }}>
              <span>MIT License</span>
              <span>Electron · React · WebHID</span>
            </div>
          </div>
        </div>

        <HidDiagnostics />
      </div>
    </div>
  );
}
