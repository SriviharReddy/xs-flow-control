import React from 'react';
import HidDiagnostics from './HidDiagnostics';

export default function AppSettings({ config = {}, onUpdateConfig }) {
  const closeToTray = config.close_to_tray ?? true;
  const startOnBoot = config.start_on_boot ?? false;

  return (
    <div
      style={{
        padding: '24px',
        maxWidth: '740px',
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
      }}
    >
      <div>
        <h2 style={{ fontSize: '20px', fontWeight: 700, margin: '0 0 6px 0', color: 'var(--text-primary)' }}>
          Application Settings
        </h2>
        <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>
          Configure startup behavior, system tray integration, and background operations.
        </p>
      </div>

      {/* Settings Cards Container with Double-Bezel Architecture */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Close to System Tray Toggle */}
        <div className="double-bezel">
          <div
            className="double-bezel-inner"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              cursor: 'pointer',
            }}
            onClick={() => onUpdateConfig({ ...config, close_to_tray: !closeToTray })}
          >
            <div>
              <h4 style={{ margin: 0, fontSize: '14.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
                Close Window to System Tray
              </h4>
              <p style={{ margin: '4px 0 0 0', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                Keeps XS Flow Control running quietly in the background tray when the main window is closed.
              </p>
            </div>
            <label style={{ position: 'relative', display: 'inline-block', width: '44px', height: '24px', flexShrink: 0 }}>
              <input
                type="checkbox"
                checked={closeToTray}
                onChange={(e) => onUpdateConfig({ ...config, close_to_tray: e.target.checked })}
                style={{ opacity: 0, width: 0, height: 0 }}
              />
              <span
                style={{
                  position: 'absolute',
                  cursor: 'pointer',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  backgroundColor: closeToTray ? 'var(--accent-teal)' : '#2A2A32',
                  transition: '0.2s cubic-bezier(0.32, 0.72, 0, 1)',
                  borderRadius: '24px',
                  boxShadow: closeToTray ? '0 0 10px var(--accent-teal-glow)' : 'none',
                }}
              >
                <span
                  style={{
                    position: 'absolute',
                    content: '""',
                    height: '18px',
                    width: '18px',
                    left: closeToTray ? '23px' : '3px',
                    bottom: '3px',
                    backgroundColor: closeToTray ? '#000000' : '#FFFFFF',
                    transition: '0.2s cubic-bezier(0.32, 0.72, 0, 1)',
                    borderRadius: '50%',
                  }}
                />
              </span>
            </label>
          </div>
        </div>

        {/* Start on System Boot Toggle */}
        <div className="double-bezel">
          <div
            className="double-bezel-inner"
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              cursor: 'pointer',
            }}
            onClick={() => onUpdateConfig({ ...config, start_on_boot: !startOnBoot })}
          >
            <div>
              <h4 style={{ margin: 0, fontSize: '14.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
                Start with Windows
              </h4>
              <p style={{ margin: '4px 0 0 0', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                Automatically launch XS Flow Control minimized to the tray when you sign in to Windows.
              </p>
            </div>
            <label style={{ position: 'relative', display: 'inline-block', width: '44px', height: '24px', flexShrink: 0 }}>
              <input
                type="checkbox"
                checked={startOnBoot}
                onChange={(e) => onUpdateConfig({ ...config, start_on_boot: e.target.checked })}
                style={{ opacity: 0, width: 0, height: 0 }}
              />
              <span
                style={{
                  position: 'absolute',
                  cursor: 'pointer',
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  backgroundColor: startOnBoot ? 'var(--accent-teal)' : '#2A2A32',
                  transition: '0.2s cubic-bezier(0.32, 0.72, 0, 1)',
                  borderRadius: '24px',
                  boxShadow: startOnBoot ? '0 0 10px var(--accent-teal-glow)' : 'none',
                }}
              >
                <span
                  style={{
                    position: 'absolute',
                    content: '""',
                    height: '18px',
                    width: '18px',
                    left: startOnBoot ? '23px' : '3px',
                    bottom: '3px',
                    backgroundColor: startOnBoot ? '#000000' : '#FFFFFF',
                    transition: '0.2s cubic-bezier(0.32, 0.72, 0, 1)',
                    borderRadius: '50%',
                  }}
                />
              </span>
            </label>
          </div>
        </div>

        {/* About XS Flow Control Card */}
        <div className="double-bezel" style={{ marginTop: '8px' }}>
          <div className="double-bezel-inner" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)' }}>
                    XS Flow Control
                  </h3>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      color: 'var(--accent-teal)',
                      backgroundColor: 'var(--accent-teal-subtle)',
                      border: '1px solid var(--border-accent)',
                      padding: '2px 8px',
                      borderRadius: '8px',
                    }}
                  >
                    v2.0.0
                  </span>
                </div>
                <p style={{ margin: '6px 0 0 0', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                  Open-source desktop companion application for XS Flow series wireless mice.
                </p>
              </div>

              {/* GitHub Repository Action Button */}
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
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  backgroundColor: 'rgba(255, 255, 255, 0.06)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-primary)',
                  padding: '8px 14px',
                  borderRadius: '10px',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all var(--transition-fast)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.12)';
                  e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.25)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.06)';
                  e.currentTarget.style.borderColor = 'var(--border-color)';
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                  <path fillRule="evenodd" clipRule="evenodd" d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z" />
                </svg>
                <span>GitHub</span>
              </button>
            </div>

            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: '12px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                Licensed under the MIT License
              </span>
              <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
                Built with Electron & React
              </span>
            </div>
          </div>
        </div>

        {/* HID / BLE Diagnostics Panel */}
        <HidDiagnostics />
      </div>
    </div>
  );
}
