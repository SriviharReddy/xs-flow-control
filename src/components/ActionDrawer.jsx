import React, { useState } from 'react';

// Action codes verified against the vendor webapp (DeviceView bundle):
//  16 = mouse buttons, 48 = fire key, 64 = DPI, 80 = DPI lock,
//  96 = special, 112 = keyboard combo [mod, keycode], 128 = media
const ACTION_CATEGORIES = [
  {
    category: 'RECOMMENDED',
    actions: [
      { label: 'Show/hide desktop', code: [96, 8, 0] },
      { label: 'Mode Switch', code: [96, 1, 0] },
      { label: 'Lighting Toggle', code: [96, 4, 0] },
      { label: 'Disable Key', code: [96, 0, 0] },
      { label: 'Show Desktop (Win+D)', code: [112, 8, 7] },
      { label: 'Task View (Win+Tab)', code: [112, 8, 43] }
    ]
  },
  {
    category: 'MOUSE ACTIONS',
    actions: [
      { label: 'Left Click', code: [16, 1, 0] },
      { label: 'Right Click', code: [16, 2, 0] },
      { label: 'Middle Click', code: [16, 4, 0] },
      { label: 'Forward', code: [16, 16, 0] },
      { label: 'Backward', code: [16, 8, 0] },
      { label: 'Tilt Left (Scroll Up)', code: [16, 32, 0] },
      { label: 'Tilt Right (Scroll Down)', code: [16, 64, 0] }
    ]
  },
  {
    category: 'DPI & PERFORMANCE',
    actions: [
      { label: 'DPI Cycle', code: [64, 1, 0] },
      { label: 'DPI Up', code: [64, 2, 0] },
      { label: 'DPI Down', code: [64, 3, 0] },
      { label: 'Fire Key', code: [48, 50, 0] },
      { label: 'Triple Fire', code: [48, 50, 3] }
    ]
  },
  {
    category: 'MEDIA & SYSTEM',
    actions: [
      { label: 'Volume Up', code: [128, 233, 0] },
      { label: 'Volume Down', code: [128, 234, 0] },
      { label: 'Mute Audio', code: [128, 226, 0] },
      { label: 'Play / Pause', code: [128, 205, 0] },
      { label: 'Previous Track', code: [128, 182, 0] },
      { label: 'Next Track', code: [128, 181, 0] },
      { label: 'Calculator', code: [128, 146, 1] },
      { label: 'Email', code: [128, 138, 1] }
    ]
  }
];

export default function ActionDrawer({ isOpen, onClose, selectedButton, buttons, onAssignAction, isConnected = true, readOnly = false, onAttemptChange }) {
  const [search, setSearch] = useState('');

  if (!isOpen) return null;

  const currentButtonInfo = buttons[selectedButton] || { name: 'Unassigned' };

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
        position: 'absolute',
        right: 0,
        top: 0,
        bottom: 0,
        width: '380px',
        backgroundColor: 'var(--bg-sidebar)',
        borderLeft: '1px solid var(--border-color)',
        boxShadow: '-10px 0 30px rgba(0,0,0,0.5)',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 100,
        animation: 'slideIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
          opacity: isConnected && !readOnly ? 1 : 0.65
      }}
    >
      {/* Drawer Header */}
      <div style={{
        padding: '20px 24px',
        borderBottom: '1px solid var(--border-color)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
      }}>
        <div>
          <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)' }}>Actions</h2>
          <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Target: <span style={{ color: 'var(--accent-logi-teal)', fontWeight: 600 }}>{selectedButton?.toUpperCase()}</span>
          </p>
        </div>
        <button
          onClick={onClose}
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--text-secondary)',
            fontSize: '18px',
            cursor: 'pointer',
            padding: '4px 8px'
          }}
        >
          ✕
        </button>
      </div>

      {/* Search Bar */}
      <div style={{ padding: '16px 24px 8px 24px' }}>
        <input
          type="text"
          placeholder="Search actions..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{
            width: '100%',
            padding: '10px 14px',
            backgroundColor: '#222222',
            border: '1px solid #333333',
            borderRadius: '6px',
            color: 'var(--text-primary)',
            fontSize: '13px',
            outline: 'none'
          }}
        />
      </div>

      {/* Categorized List */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 24px' }}>
        {ACTION_CATEGORIES.map((cat) => {
          const filteredActions = cat.actions.filter(a =>
            a.label.toLowerCase().includes(search.toLowerCase())
          );

          if (filteredActions.length === 0) return null;

          return (
            <div key={cat.category} style={{ marginBottom: '24px' }}>
              <h3 style={{
                fontSize: '11px',
                fontWeight: 800,
                color: 'var(--text-secondary)',
                letterSpacing: '0.8px',
                marginBottom: '12px'
              }}>
                {cat.category}
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {filteredActions.map((action) => {
                  const isSelected = currentButtonInfo.name === action.label;
                  return (
                    <div
                      key={action.label}
                      onClick={() => {
                        onAssignAction(selectedButton, action);
                        onClose();
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '12px 14px',
                        borderRadius: '6px',
                        backgroundColor: isSelected ? '#2A2A2A' : 'transparent',
                        cursor: 'pointer',
                        transition: 'background 0.15s ease'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{
                          width: '14px',
                          height: '14px',
                          borderRadius: '50%',
                          border: isSelected ? '4px solid var(--accent-logi-teal)' : '2px solid #555555',
                          backgroundColor: isSelected ? '#000' : 'transparent'
                        }} />
                        <span style={{
                          fontSize: '13px',
                          fontWeight: isSelected ? 700 : 500,
                          color: isSelected ? 'var(--accent-logi-teal)' : 'var(--text-primary)'
                        }}>
                          {action.label}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
