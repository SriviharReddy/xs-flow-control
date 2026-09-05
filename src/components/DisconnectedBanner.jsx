import React from 'react';

const WarningIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
    <line x1="12" y1="9" x2="12" y2="13" />
    <line x1="12" y1="17" x2="12.01" y2="17" />
  </svg>
);

export default function DisconnectedBanner() {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        backgroundColor: 'rgba(245, 158, 11, 0.08)',
        border: '1px solid rgba(245, 158, 11, 0.25)',
        padding: '12px 20px',
        borderRadius: '12px',
        margin: '16px 24px 0 24px',
        color: '#FBBF24',
        fontSize: '13px',
        fontWeight: 500,
        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.2)',
      }}
    >
      <WarningIcon />
      <span>
        <strong>Mouse Disconnected:</strong> Connect your XS Flow mouse via USB cable, 2.4G dongle, or Bluetooth to configure settings.
      </span>
    </div>
  );
}
