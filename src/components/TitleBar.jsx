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
  const connected = Boolean(status?.connected);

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
        height: '38px',
        width: '100%',
        backgroundColor: 'var(--bg-titlebar)',
        borderBottom: '1px solid var(--border-color)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        userSelect: 'none',
        WebkitAppRegion: 'drag',
        zIndex: 9999,
        flexShrink: 0,
      }}
    >
      {/* App Branding */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', paddingLeft: '14px' }}>
        <img
          src={appIcon}
          alt="XS Flow Control"
          style={{ width: '19px', height: '19px', display: 'block', borderRadius: '4px' }}
        />
        <span
          style={{
            fontSize: '12px',
            fontWeight: 600,
            letterSpacing: '0.01em',
            color: 'var(--text-primary)',
          }}
        >
          XS Flow Control
        </span>

        <span
          style={{
            width: '1px',
            height: '12px',
            backgroundColor: 'var(--border-color)',
            margin: '0 2px',
          }}
        />

        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '11px',
            fontWeight: 500,
            color: connected ? 'var(--text-secondary)' : 'var(--text-muted)',
          }}
        >
          <span
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              backgroundColor: connected ? 'var(--accent-teal)' : 'rgba(255, 255, 255, 0.2)',
              boxShadow: connected ? '0 0 6px rgba(0, 229, 163, 0.55)' : 'none',
            }}
          />
          {connected ? `${status.connection_mode} Active` : 'Offline'}
        </span>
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
          }}
        >
          <CloseIcon />
        </button>
      </div>
    </header>
  );
}
