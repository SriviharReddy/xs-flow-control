import React from 'react';
import appIcon from '../assets/images/app_icon.svg';
const MinimizeIcon = () => (
  <svg width="10" height="1" viewBox="0 0 10 1" fill="currentColor">
    <rect width="10" height="1" />
  </svg>
);

const MaximizeIcon = () => (
  <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1">
    <rect x="0.5" y="0.5" width="9" height="9" />
  </svg>
);

const CloseIcon = () => (
  <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.2">
    <path d="M1 1L9 9M9 1L1 9" />
  </svg>
);

export default function TitleBar({ status }) {
  const isElectron = typeof window !== 'undefined' && Boolean(window.electronAPI);

  const handleMinimize = () => {
    if (isElectron) window.electronAPI.minimizeWindow();
  };

  const handleMaximize = () => {
    if (isElectron) window.electronAPI.maximizeWindow();
  };

  const handleClose = () => {
    if (isElectron) window.electronAPI.closeWindow();
  };

  return (
    <header
      style={{
        height: '36px',
        width: '100%',
        backgroundColor: 'var(--bg-titlebar, #08080A)',
        borderBottom: '1px solid var(--border-color, rgba(255, 255, 255, 0.07))',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        userSelect: 'none',
        WebkitAppRegion: 'drag',
        zIndex: 9999,
        flexShrink: 0,
        boxSizing: 'border-box',
      }}
    >
      {/* App Branding & Status Dot */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', paddingLeft: '14px' }}>
        <img
          src={appIcon}
          alt="App Icon"
          style={{ width: '18px', height: '18px' }}
        />
        <span
          style={{
            fontSize: '12px',
            fontWeight: 600,
            letterSpacing: '0.4px',
            color: 'var(--text-primary)',
          }}
        >
          XS Flow Control
        </span>

        {/* Live Device Status Pill */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            marginLeft: '8px',
            padding: '2px 8px',
            borderRadius: '12px',
            backgroundColor: status?.connected ? 'rgba(0, 229, 163, 0.08)' : 'rgba(239, 68, 68, 0.08)',
            border: `1px solid ${status?.connected ? 'rgba(0, 229, 163, 0.25)' : 'rgba(239, 68, 68, 0.25)'}`,
          }}
        >
          <span
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              backgroundColor: status?.connected ? '#00E5A3' : '#EF4444',
              boxShadow: status?.connected ? '0 0 6px rgba(0, 229, 163, 0.6)' : 'none',
            }}
          />
          <span
            style={{
              fontSize: '11px',
              fontWeight: 600,
              color: status?.connected ? 'var(--accent-teal)' : '#F87171',
            }}
          >
            {status?.connected ? status.connection_mode : 'Disconnected'}
          </span>
        </div>
      </div>

      {/* Drag spacer */}
      <div style={{ flex: 1, height: '100%' }} />

      {/* Window Controls */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          height: '100%',
          WebkitAppRegion: 'no-drag',
        }}
      >
        <button
          onClick={handleMinimize}
          aria-label="Minimize"
          className="titlebar-btn"
          style={{
            width: '46px',
            height: '100%',
            background: 'transparent',
            border: 'none',
            color: 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'background-color 0.15s ease, color 0.15s ease',
          }}
        >
          <MinimizeIcon />
        </button>
        <button
          onClick={handleMaximize}
          aria-label="Maximize"
          className="titlebar-btn"
          style={{
            width: '46px',
            height: '100%',
            background: 'transparent',
            border: 'none',
            color: 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'background-color 0.15s ease, color 0.15s ease',
          }}
        >
          <MaximizeIcon />
        </button>
        <button
          onClick={handleClose}
          aria-label="Close"
          className="titlebar-btn-close"
          style={{
            width: '46px',
            height: '100%',
            background: 'transparent',
            border: 'none',
            color: 'var(--text-secondary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'background-color 0.15s ease, color 0.15s ease',
          }}
        >
          <CloseIcon />
        </button>
      </div>
    </header>
  );
}
