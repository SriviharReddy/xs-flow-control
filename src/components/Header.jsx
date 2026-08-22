import React from 'react';

// Clean SVG Icons for Logi Options+ Sidebar
const MouseIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="6" y="3" width="12" height="18" rx="6" />
    <line x1="12" y1="7" x2="12" y2="11" />
  </svg>
);

const TargetIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <circle cx="12" cy="12" r="6" />
    <circle cx="12" cy="12" r="2" />
  </svg>
);

const LayersIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="12 2 2 7 12 12 22 7 12 2" />
    <polyline points="2 17 12 22 22 17" />
    <polyline points="2 12 12 17 22 12" />
  </svg>
);

const SettingsIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

const UsbIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2v6" />
    <path d="M6 8v3a6 6 0 0 0 12 0V8" />
    <rect x="9" y="2" width="6" height="4" rx="1" />
    <line x1="12" y1="17" x2="12" y2="22" />
  </svg>
);

const DongleIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="7" y="10" width="10" height="10" rx="2" />
    <rect x="9" y="4" width="6" height="6" />
    <line x1="12" y1="14" x2="12" y2="16" />
  </svg>
);

const BluetoothIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m7 7 10 10-5 5V2l5 5L7 17" />
  </svg>
);

const DisconnectedIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="8" x2="12" y2="12" />
    <line x1="12" y1="16" x2="12.01" y2="16" />
  </svg>
);

const renderConnectionIcon = (mode, connected) => {
  if (!connected) return <DisconnectedIcon />;
  switch (mode) {
    case 'USB': return <UsbIcon />;
    case '2.4G': return <DongleIcon />;
    case 'BT': return <BluetoothIcon />;
    default: return <DisconnectedIcon />;
  }
};

export default function Header({ status, activeTab, setActiveTab }) {
  const navItems = [
    { id: 'buttons', label: 'BUTTONS', Icon: MouseIcon },
    { id: 'point-and-scroll', label: 'POINT AND SCROLL', Icon: TargetIcon },
    { id: 'profiles', label: 'PROFILES', Icon: LayersIcon },
    { id: 'settings', label: 'SETTINGS', Icon: SettingsIcon }
  ];

  return (
    <aside style={{
      width: '240px',
      height: '100vh',
      backgroundColor: 'var(--bg-sidebar)',
      borderRight: '1px solid var(--border-color)',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '24px 16px',
      zIndex: 10,
      flexShrink: 0
    }}>
      {/* Top Section: Title & Nav Stack */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
        {/* Header Title */}
        <div style={{ display: 'flex', alignItems: 'center', paddingLeft: '4px' }}>
          <h1 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.3px' }}>
            XS Flow Control
          </h1>
        </div>

        {/* Navigation Item Stack */}
        <nav style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            const ItemIcon = item.Icon;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  padding: '12px 16px',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: isActive ? 'var(--accent-logi-teal)' : 'transparent',
                  color: isActive ? '#000000' : 'var(--text-secondary)',
                  fontWeight: isActive ? 700 : 600,
                  fontSize: '13px',
                  letterSpacing: '0.5px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'all 0.15s ease'
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', color: isActive ? '#000000' : 'var(--text-secondary)' }}>
                  <ItemIcon />
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Section: Connection & Battery Badges */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingLeft: '4px' }}>
        {/* Connection Status Badge */}
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          backgroundColor: '#1E1E1E',
          border: `1px solid ${status?.connected ? '#2E2E2E' : '#7F1D1D'}`,
          padding: '6px 12px',
          borderRadius: '16px',
          fontSize: '12px',
          fontWeight: 600,
          color: status?.connected ? 'var(--text-primary)' : '#EF4444'
        }}>
          <span style={{
            width: '6px',
            height: '6px',
            borderRadius: '50%',
            backgroundColor: status?.connected ? '#10B981' : '#EF4444',
            display: 'inline-block'
          }} />
          <span style={{ display: 'flex', alignItems: 'center', color: status?.connected ? 'var(--accent-logi-teal)' : '#EF4444' }}>
            {renderConnectionIcon(status?.connection_mode, status?.connected)}
          </span>
          <span>{status?.connected ? status?.connection_mode : 'Disconnected'}</span>
        </div>

        {/* Battery Badge */}
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          backgroundColor: '#1E1E1E',
          border: '1px solid #2E2E2E',
          padding: '6px 12px',
          borderRadius: '16px',
          fontSize: '12px',
          fontWeight: 700,
          color: status?.connected ? 'var(--text-primary)' : 'var(--text-secondary)'
        }}>
          <span>{status?.connected && status?.has_battery ? `${status?.battery_level ?? 0}%` : '--'}</span>
          <span style={{ color: status?.connected ? 'var(--accent-logi-teal)' : 'var(--text-secondary)' }}>⚡</span>
        </div>
      </div>
    </aside>
  );
}
