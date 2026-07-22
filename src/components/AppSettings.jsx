import React from 'react';

export default function AppSettings({ config, onUpdateConfig, isConnected = true, onAttemptChange }) {
  return (
    <div
      onClickCapture={(e) => {
        if (!isConnected) {
          e.stopPropagation();
          e.preventDefault();
          if (onAttemptChange) onAttemptChange();
        }
      }}
      style={{
        padding: '24px',
        maxWidth: '700px',
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
        gap: '20px',
        opacity: isConnected ? 1 : 0.65
      }}
    >
      <h2 style={{ fontSize: '20px', margin: '0 0 12px 0', color: 'var(--text-primary)' }}>Application Settings</h2>

      {/* Close to System Tray Toggle */}
      <div style={{ backgroundColor: 'var(--card-bg)', borderRadius: 'var(--radius-card)', padding: '20px', border: '1px solid var(--card-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h4 style={{ margin: 0, fontSize: '15px', color: 'var(--text-primary)' }}>Close Window to System Tray</h4>
          <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-secondary)' }}>Keep app running in background tray when main window is closed</p>
        </div>
        <input
          type="checkbox"
          checked={config.close_to_tray}
          onChange={(e) => onUpdateConfig({ ...config, close_to_tray: e.target.checked })}
          style={{ width: '20px', height: '20px', accentColor: 'var(--accent-teal)', cursor: 'pointer' }}
        />
      </div>
    </div>
  );
}
