import React, { useState } from 'react';
import { Save, Cpu } from 'lucide-react';

const PROFILES_STORAGE_KEY = 'xsflow_saved_profiles';

const loadProfiles = () => {
  try {
    const raw = window.localStorage.getItem(PROFILES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // corrupted storage falls through to defaults
  }
  return [
    { id: '1', name: 'Default Executive', created: '2026-07-20' },
    { id: '2', name: 'Precision CAD / Design', created: '2026-07-20' },
    { id: '3', name: 'Fast Productivity', created: '2026-07-20' },
  ];
};

export default function Profiles({ onFlashHardware, isConnected = true, readOnly = false, onAttemptChange }) {
  const [profileName, setProfileName] = useState('Default Executive');
  const [savedProfiles, setSavedProfiles] = useState(loadProfiles);

  const persistProfiles = (profiles) => {
    setSavedProfiles(profiles);
    try {
      window.localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(profiles));
    } catch {
      // storage unavailable (private mode etc.) — keep in-memory only
    }
  };

  return (
    <div
      onClickCapture={(e) => {
        if (!isConnected || readOnly) {
          e.stopPropagation();
          e.preventDefault();
          if (onAttemptChange) onAttemptChange();
        }
      }}
      style={{
        padding: '24px',
        maxWidth: '750px',
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
        opacity: isConnected && !readOnly ? 1 : 0.65
      }}
    >
      <div style={{ backgroundColor: 'var(--card-bg)', borderRadius: 'var(--radius-card)', padding: '24px', border: '1px solid var(--card-border)' }}>
        <h3 style={{ margin: '0 0 12px 0', fontSize: '16px', color: 'var(--text-primary)' }}>Profile Management</h3>
        <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: 'var(--text-secondary)' }}>Save custom settings locally or flash directly to mouse on-board hardware memory</p>

        <div style={{ display: 'flex', gap: '12px', marginBottom: '20px' }}>
          <input
            type="text"
            value={profileName}
            onChange={(e) => setProfileName(e.target.value)}
            placeholder="Profile Name..."
            style={{
              flex: 1,
              backgroundColor: 'var(--bg-secondary)',
              border: '1px solid var(--card-border)',
              borderRadius: 'var(--radius-btn)',
              padding: '10px 14px',
              color: 'var(--text-primary)',
              fontSize: '14px'
            }}
          />
          <button
            onClick={() => {
              if (profileName.trim()) {
                persistProfiles([...savedProfiles, { id: String(Date.now()), name: profileName, created: new Date().toISOString().split('T')[0] }]);
                setProfileName('');
              }
            }}
            style={{
              backgroundColor: 'var(--accent-teal)',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: 'var(--radius-btn)',
              padding: '10px 18px',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <Save size={16} /> Save Profile
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {savedProfiles.map((p) => (
            <div
              key={p.id}
              style={{
                backgroundColor: 'var(--bg-secondary)',
                borderRadius: 'var(--radius-btn)',
                padding: '14px 18px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                border: '1px solid var(--card-border)'
              }}
            >
              <div>
                <h4 style={{ margin: 0, fontSize: '14px', color: 'var(--text-primary)' }}>{p.name}</h4>
                <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Created: {p.created}</span>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  onClick={() => onFlashHardware(p)}
                  style={{
                    backgroundColor: 'rgba(0, 168, 150, 0.15)',
                    color: 'var(--accent-teal)',
                    border: '1px solid var(--accent-teal)',
                    borderRadius: '6px',
                    padding: '6px 12px',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  <Cpu size={14} /> Flash to Mouse
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
