import React, { useState } from 'react';
import { Save, Cpu, Trash2, Layers } from 'lucide-react';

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

const getSnapshotChips = (profile) => {
  const snap = profile?.snapshot;
  if (!snap) return null;
  const chips = [];
  if (snap.dpiConfig?.stages?.length) {
    const count = snap.dpiConfig.totalStages ?? snap.dpiConfig.stages.length;
    const activeIdx = Math.min(snap.dpiConfig.activeStageIdx ?? 0, count - 1);
    const activeDpi = snap.dpiConfig.stages[activeIdx]?.dpi;
    chips.push(`${count} stages`);
    if (activeDpi) chips.push(`${activeDpi.toLocaleString()} DPI`);
  }
  if (typeof snap.polling_rate === 'number') {
    chips.push(`${snap.polling_rate} Hz`);
  }
  if (typeof snap.lod === 'number') {
    chips.push(`LOD ${snap.lod}mm`);
  }
  return chips;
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
      className="page-container"
      onClickCapture={(e) => {
        if (!isConnected) {
          e.stopPropagation();
          e.preventDefault();
          if (onAttemptChange) onAttemptChange();
        }
      }}
      style={{
        opacity: isConnected ? 1 : 0.72,
        transition: 'opacity var(--transition-smooth)',
      }}
    >
      <div className="page-header">
        <h2 className="page-title">On-Board Memory Profiles</h2>
        <p className="page-subtitle">
          Snapshot your current buttons, DPI table, and sensor settings locally or flash them straight to mouse EEPROM.
        </p>
      </div>

      <div className="double-bezel">
        <div className="double-bezel-inner" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Create Preset Strip */}
          <div style={{ display: 'flex', gap: '10px' }}>
            <input
              type="text"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              placeholder="New profile name…"
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSave();
              }}
              style={{
                flex: 1,
                backgroundColor: 'rgba(255, 255, 255, 0.035)',
                border: '1px solid var(--border-color)',
                borderRadius: '9px',
                padding: '10px 14px',
                color: 'var(--text-primary)',
                fontSize: '13px',
                outline: 'none',
              }}
            />
            <button
              onClick={handleSave}
              disabled={!profileName.trim()}
              style={{
                backgroundColor: profileName.trim() ? 'var(--bg-active-mono)' : 'rgba(255, 255, 255, 0.08)',
                color: profileName.trim() ? 'var(--text-inverse)' : 'var(--text-muted)',
                border: 'none',
                borderRadius: '9px',
                padding: '10px 16px',
                fontWeight: 600,
                fontSize: '12.5px',
                cursor: profileName.trim() ? 'pointer' : 'not-allowed',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
              }}
            >
              <Save size={14} /> Save Snapshot
            </button>
          </div>

          {/* Preset List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {savedProfiles.length === 0 ? (
              <div
                style={{
                  padding: '36px 20px',
                  textAlign: 'center',
                  borderRadius: '11px',
                  border: '1px dashed var(--border-color)',
                  color: 'var(--text-muted)',
                  fontSize: '12.5px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <Layers size={20} strokeWidth={1.5} />
                <span>No saved profiles yet. Enter a name above to capture your current setup.</span>
              </div>
            ) : (
              savedProfiles.map((p) => {
                const chips = getSnapshotChips(p);
                return (
                  <div
                    key={p.id}
                    style={{
                      backgroundColor: 'rgba(255, 255, 255, 0.02)',
                      borderRadius: '11px',
                      padding: '13px 16px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '12px',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <h4 style={{ margin: 0, fontSize: '13.5px', fontWeight: 600, color: 'var(--text-primary)' }}>
                          {p.name}
                        </h4>
                        {chips ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                            {chips.map((chip) => (
                              <span
                                key={chip}
                                className="tabular-nums"
                                style={{
                                  fontSize: '10.5px',
                                  fontWeight: 500,
                                  color: 'var(--text-secondary)',
                                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                                  border: '1px solid var(--border-color)',
                                  padding: '1px 7px',
                                  borderRadius: '6px',
                                }}
                              >
                                {chip}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span
                            style={{
                              fontSize: '10px',
                              fontWeight: 500,
                              color: 'var(--text-muted)',
                              backgroundColor: 'rgba(255, 255, 255, 0.03)',
                              border: '1px solid var(--border-subtle)',
                              padding: '1px 7px',
                              borderRadius: '6px',
                            }}
                          >
                            Legacy preset
                          </span>
                        )}
                      </div>
                      <span className="tabular-nums" style={{ fontSize: '11px', color: 'var(--text-muted)', display: 'block', marginTop: '3px' }}>
                        Saved {p.created}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                      <button
                        onClick={() => onFlashHardware(p)}
                        style={{
                          backgroundColor: 'rgba(255, 255, 255, 0.04)',
                          color: 'var(--text-primary)',
                          border: '1px solid var(--border-color)',
                          borderRadius: '8px',
                          padding: '7px 12px',
                          fontSize: '12px',
                          fontWeight: 600,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.borderColor = 'var(--border-accent)';
                          e.currentTarget.style.backgroundColor = 'var(--accent-teal-subtle)';
                          e.currentTarget.style.color = 'var(--accent-teal)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.borderColor = 'var(--border-color)';
                          e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.04)';
                          e.currentTarget.style.color = 'var(--text-primary)';
                        }}
                      >
                        <Cpu size={13} /> Flash EEPROM
                      </button>

                      <button
                        onClick={() => handleDelete(p.id)}
                        aria-label={`Delete ${p.name}`}
                        style={{
                          backgroundColor: 'transparent',
                          color: 'var(--text-muted)',
                          border: '1px solid transparent',
                          borderRadius: '8px',
                          padding: '7px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.color = '#F87171';
                          e.currentTarget.style.backgroundColor = 'var(--status-error-subtle)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.color = 'var(--text-muted)';
                          e.currentTarget.style.backgroundColor = 'transparent';
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
