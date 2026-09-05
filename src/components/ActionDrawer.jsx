import React, { useState } from 'react';

// Action codes verified against the vendor webapp:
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
      { label: 'Task View (Win+Tab)', code: [112, 8, 43] },
    ],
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
      { label: 'Tilt Right (Scroll Down)', code: [16, 64, 0] },
    ],
  },
  {
    category: 'DPI & PERFORMANCE',
    actions: [
      { label: 'DPI Cycle', code: [64, 1, 0] },
      { label: 'DPI Up', code: [64, 2, 0] },
      { label: 'DPI Down', code: [64, 3, 0] },
      { label: 'Fire Key', code: [48, 50, 0] },
      { label: 'Triple Fire', code: [48, 50, 3] },
    ],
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
      { label: 'Email', code: [128, 138, 1] },
    ],
  },
];

export default function ActionDrawer({
  isOpen,
  onClose,
  selectedButton,
  buttons = {},
  onAssignAction,
  isConnected = true,
  onAttemptChange,
}) {
  const [search, setSearch] = useState('');

  if (!isOpen) return null;

  const currentButtonInfo = buttons[selectedButton] || { name: 'Unassigned' };

  return (
    <div
      onClickCapture={(e) => {
        if (!isConnected) {
          e.stopPropagation();
          e.preventDefault();
          if (onAttemptChange) onAttemptChange();
        }
      }}
      className="frosted-glass-drawer"
      style={{
        position: 'absolute',
        right: 0,
        top: 0,
        bottom: 0,
        width: '390px',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 100,
        animation: 'drawerSlideIn 0.25s cubic-bezier(0.32, 0.72, 0, 1)',
      }}
    >
      {/* Drawer Header */}
      <div
        style={{
          padding: '20px 24px',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div>
          <h2 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.3px', margin: 0 }}>
            Assign Action
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700 }}>
              Target
            </span>
            <span
              style={{
                fontSize: '11.5px',
                fontWeight: 700,
                color: 'var(--accent-teal)',
                backgroundColor: 'var(--accent-teal-subtle)',
                border: '1px solid var(--border-accent)',
                padding: '2px 8px',
                borderRadius: '8px',
              }}
            >
              {selectedButton?.toUpperCase()}
            </span>
          </div>
        </div>

        {/* Close Button */}
        <button
          onClick={onClose}
          style={{
            width: '30px',
            height: '30px',
            borderRadius: '50%',
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid var(--border-color)',
            color: 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            fontSize: '14px',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(255, 255, 255, 0.12)';
            e.currentTarget.style.color = '#FFF';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
            e.currentTarget.style.color = 'var(--text-secondary)';
          }}
        >
          ✕
        </button>
      </div>

      {/* Search Input */}
      <div style={{ padding: '16px 24px 8px 24px' }}>
        <input
          type="text"
          placeholder="Search actions..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{
            width: '100%',
            padding: '11px 14px',
            backgroundColor: 'rgba(255, 255, 255, 0.04)',
            border: '1px solid var(--border-color)',
            borderRadius: '10px',
            color: 'var(--text-primary)',
            fontSize: '13px',
            outline: 'none',
            transition: 'border-color var(--transition-fast)',
          }}
          onFocus={(e) => {
            e.currentTarget.style.borderColor = 'var(--border-accent)';
            e.currentTarget.style.boxShadow = '0 0 10px var(--accent-teal-glow)';
          }}
          onBlur={(e) => {
            e.currentTarget.style.borderColor = 'var(--border-color)';
            e.currentTarget.style.boxShadow = 'none';
          }}
        />
      </div>

      {/* Categorized Action List */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 24px' }}>
        {ACTION_CATEGORIES.map((cat) => {
          const filteredActions = cat.actions.filter((a) =>
            a.label.toLowerCase().includes(search.toLowerCase())
          );

          if (filteredActions.length === 0) return null;

          return (
            <div key={cat.category} style={{ marginBottom: '22px' }}>
              <span
                style={{
                  fontSize: '10.5px',
                  fontWeight: 700,
                  color: 'var(--text-muted)',
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  display: 'block',
                  marginBottom: '10px',
                }}
              >
                {cat.category}
              </span>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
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
                        padding: '11px 14px',
                        borderRadius: '10px',
                        backgroundColor: isSelected ? 'rgba(0, 229, 163, 0.08)' : 'transparent',
                        border: isSelected ? '1px solid var(--border-accent)' : '1px solid transparent',
                        cursor: 'pointer',
                        transition: 'all var(--transition-fast)',
                      }}
                      onMouseEnter={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.04)';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.backgroundColor = 'transparent';
                        }
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        {/* Radio Check Dot */}
                        <div
                          style={{
                            width: '14px',
                            height: '14px',
                            borderRadius: '50%',
                            border: isSelected ? '4px solid var(--accent-teal)' : '1.5px solid rgba(255, 255, 255, 0.3)',
                            backgroundColor: isSelected ? '#000000' : 'transparent',
                            boxShadow: isSelected ? '0 0 8px var(--accent-teal-glow)' : 'none',
                          }}
                        />
                        <span
                          style={{
                            fontSize: '13px',
                            fontWeight: isSelected ? 700 : 500,
                            color: isSelected ? 'var(--accent-teal)' : 'var(--text-primary)',
                          }}
                        >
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
