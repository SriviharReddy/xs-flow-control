import React, { useState } from 'react';
import { Check, Search, X } from 'lucide-react';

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
  const query = search.trim().toLowerCase();
  const visibleCategories = ACTION_CATEGORIES.map((cat) => ({
    ...cat,
    actions: cat.actions.filter((a) => a.label.toLowerCase().includes(query)),
  })).filter((cat) => cat.actions.length > 0);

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
        width: '368px',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 100,
        animation: 'drawerSlideIn 0.22s var(--ease-spring)',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '18px 20px',
          borderBottom: '1px solid var(--border-color)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div>
          <h2 style={{ fontSize: '15px', fontWeight: 600, color: 'var(--text-primary)', letterSpacing: '-0.02em', margin: 0 }}>
            Assign Action
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '5px' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '11px',
                fontWeight: 600,
                color: 'var(--text-secondary)',
                backgroundColor: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid var(--border-color)',
                padding: '2px 8px',
                borderRadius: '6px',
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
              }}
            >
              <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: 'var(--accent-teal)' }} />
              {selectedButton}
            </span>
            <span style={{ fontSize: '11.5px', color: 'var(--text-muted)' }}>
              {currentButtonInfo.name}
            </span>
          </div>
        </div>

        <button
          onClick={onClose}
          aria-label="Close drawer"
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '8px',
            background: 'rgba(255, 255, 255, 0.04)',
            border: '1px solid var(--border-color)',
            color: 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <X size={14} />
        </button>
      </div>

      {/* Search */}
      <div style={{ padding: '14px 20px 6px 20px' }}>
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search
            size={14}
            color="var(--text-muted)"
            style={{ position: 'absolute', left: '12px', pointerEvents: 'none' }}
          />
          <input
            type="text"
            placeholder="Filter actions…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              width: '100%',
              padding: '9px 32px 9px 34px',
              backgroundColor: 'rgba(255, 255, 255, 0.035)',
              border: '1px solid var(--border-color)',
              borderRadius: '9px',
              color: 'var(--text-primary)',
              fontSize: '12.5px',
              outline: 'none',
            }}
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              aria-label="Clear search"
              style={{
                position: 'absolute',
                right: '8px',
                background: 'transparent',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                display: 'flex',
                padding: '2px',
              }}
            >
              <X size={13} />
            </button>
          )}
        </div>
      </div>

      {/* Action List */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '10px 16px 20px 16px' }}>
        {visibleCategories.length === 0 ? (
          <div style={{ padding: '32px 12px', textAlign: 'center', fontSize: '12.5px', color: 'var(--text-muted)' }}>
            No actions matching “{search}”.
          </div>
        ) : (
          visibleCategories.map((cat) => (
            <div key={cat.category} style={{ marginBottom: '18px' }}>
              <span
                style={{
                  fontSize: '10px',
                  fontWeight: 600,
                  color: 'var(--text-muted)',
                  letterSpacing: '0.09em',
                  textTransform: 'uppercase',
                  display: 'block',
                  padding: '0 8px',
                  marginBottom: '6px',
                }}
              >
                {cat.category}
              </span>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                {cat.actions.map((action) => {
                  const isSelected = currentButtonInfo.name === action.label;
                  return (
                    <button
                      type="button"
                      key={action.label}
                      onClick={() => {
                        onAssignAction(selectedButton, action);
                        onClose();
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        width: '100%',
                        padding: '9px 10px',
                        borderRadius: '8px',
                        backgroundColor: isSelected ? 'var(--accent-teal-subtle)' : 'transparent',
                        border: isSelected ? '1px solid var(--border-accent)' : '1px solid transparent',
                        cursor: 'pointer',
                        textAlign: 'left',
                      }}
                      onMouseEnter={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.backgroundColor = 'transparent';
                        }
                      }}
                    >
                      <span
                        style={{
                          fontSize: '12.5px',
                          fontWeight: isSelected ? 600 : 500,
                          color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                        }}
                      >
                        {action.label}
                      </span>
                      {isSelected && <Check size={14} color="var(--accent-teal)" strokeWidth={2.5} />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
