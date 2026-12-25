import React, { useState } from 'react';
import { Save, Cpu, Trash2 } from 'lucide-react';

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

export default function Profiles({ onFlashHardware, getCurrentSnapshot, isConnected = true, onAttemptChange }) {
  const [profileName, setProfileName] = useState('');
  const [savedProfiles, setSavedProfiles] = useState(loadProfiles);

  const persistProfiles = (profiles) => {
    setSavedProfiles(profiles);
    try {
      window.localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(profiles));
    } catch {
      // storage unavailable
    }
  };

  const handleSave = () => {
    if (profileName.trim()) {
      const snapshot = typeof getCurrentSnapshot === 'function' ? getCurrentSnapshot() : null;
      const newProfile = {
        id: String(Date.now()),
        name: profileName.trim(),
        created: new Date().toISOString().split('T')[0],
        ...(snapshot ? { snapshot } : {}),
      };
      persistProfiles([...savedProfiles, newProfile]);
      setProfileName('');
    }
  };

  const handleDelete = (id) => {
    persistProfiles(savedProfiles.filter((p) => p.id !== id));
  };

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
        padding: '12px',
        maxWidth: '820px',
        margin: '0 auto',
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
        opacity: isConnected ? 1 : 0.65,
        transition: 'opacity var(--transition-smooth)',
      }}
    >
      <div>
        <h2 style={{ fontSize: '20px', fontWeight: 700, margin: '0 0 6px 0', color: 'var(--text-primary)', letterSpacing: '-0.3px' }}>
          On-Board Memory Profiles
        </h2>
        <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-secondary)' }}>
          Save profile presets locally or flash configurations directly into the mouse microcontroller EEPROM.
        </p>
      </div>

      <div className="double-bezel">
        <div className="double-bezel-inner" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Create Preset Input Strip */}
          <div style={{ display: 'flex', gap: '10px' }}>
            <input
              type="text"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              placeholder="Name your new preset..."
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSave();
              }}
              style={{
                flex: 1,
                backgroundColor: 'rgba(255, 255, 255, 0.04)',
                border: '1px solid var(--border-color)',
                borderRadius: '10px',
                padding: '11px 16px',
                color: 'var(--text-primary)',
                fontSize: '13.5px',
                outline: 'none',
                transition: 'border-color var(--transition-fast)',
              }}
              onFocus={(e) => {
                e.currentTarget.style.borderColor = 'var(--border-accent)';
                e.currentTarget.style.boxShadow = '0 0 12px var(--accent-teal-glow)';
              }}
              onBlur={(e) => {
                e.currentTarget.style.borderColor = 'var(--border-color)';
                e.currentTarget.style.boxShadow = 'none';
              }}
            />
            <button
              onClick={handleSave}
              style={{
                backgroundColor: 'var(--accent-teal)',
                color: '#000000',
                border: 'none',
                borderRadius: '10px',
                padding: '11px 18px',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                boxShadow: '0 0 14px var(--accent-teal-glow)',
              }}
            >
              <Save size={15} /> Save Preset
            </button>
          </div>

          {/* Preset Cards List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {savedProfiles.map((p) => (
              <div
                key={p.id}
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.025)',
                  borderRadius: '12px',
                  padding: '14px 18px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  border: '1px solid var(--border-color)',
                  transition: 'background var(--transition-fast)',
                }}
              >
                <div>
                  <h4 style={{ margin: 0, fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                    {p.name}
                  </h4>
                  <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>Saved on {p.created}</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <button
                    onClick={() => onFlashHardware(p)}
                    style={{
                      backgroundColor: 'var(--accent-teal-subtle)',
                      color: 'var(--accent-teal)',
                      border: '1px solid var(--border-accent)',
                      borderRadius: '8px',
                      padding: '8px 14px',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = 'var(--accent-teal)';
                      e.currentTarget.style.color = '#000000';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = 'var(--accent-teal-subtle)';
                      e.currentTarget.style.color = 'var(--accent-teal)';
                    }}
                  >
                    <Cpu size={14} /> Flash EEPROM
                  </button>

                  <button
                    onClick={() => handleDelete(p.id)}
                    aria-label="Delete Preset"
                    style={{
                      backgroundColor: 'transparent',
                      color: 'var(--text-muted)',
                      border: 'none',
                      borderRadius: '6px',
                      padding: '8px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.color = '#EF4444';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.color = 'var(--text-muted)';
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
