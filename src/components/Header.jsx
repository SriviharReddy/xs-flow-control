import React from 'react';

// Precision Line Icons
const MouseIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <rect x="6" y="3" width="12" height="18" rx="6" />
    <line x1="12" y1="7" x2="12" y2="11" />
  </svg>
);

const TargetIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <circle cx="12" cy="12" r="6" />
    <circle cx="12" cy="12" r="2" />
  </svg>
);

const LayersIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="12 2 2 7 12 12 22 7 12 2" />
    <polyline points="2 17 12 22 22 17" />
    <polyline points="2 12 12 17 22 12" />
  </svg>
);

const SettingsIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
);

const UsbIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="1" />
    <path d="M12 1v6" />
    <path d="M12 17v6" />
    <path d="m4.93 4.93 4.24 4.24" />
    <path d="m14.83 14.83 4.24 4.24" />
    <path d="M1 12h6" />
    <path d="M17 12h6" />
  </svg>
);

const DongleIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12.55a11 11 0 0 1 14.08 0" />
    <path d="M1.42 9a16 16 0 0 1 21.16 0" />
    <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
    <line x1="12" y1="20" x2="12.01" y2="20" strokeWidth="3" />
  </svg>
);

const BluetoothIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="m7 7 10 10-5 5V2l5 5L7 17" />
  </svg>
);

const DisconnectedIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <line x1="1" y1="1" x2="23" y2="23" />
    <path d="M16.72 11.06A10.94 10.94 0 0 1 19 12.55" />
    <path d="M5 12.55a10.94 10.94 0 0 1 5.17-2.39" />
  </svg>
);

const renderConnectionIcon = (mode, connected) => {
  if (!connected) return <DisconnectedIcon />;
  switch (mode) {
    case 'USB':
      return <UsbIcon />;
    case '2.4G':
      return <DongleIcon />;
    case 'BT':
      return <BluetoothIcon />;
    default:
      return <BluetoothIcon />;
  }
};

const formatModeLabel = (mode, connected) => {
  if (!connected) return 'Disconnected';
  if (mode === 'BT') return 'Bluetooth LE';
  if (mode === '2.4G') return '2.4G Wireless';
  if (mode === 'USB') return 'USB Cable';
  return mode;
};

export default function Header({ status, activeTab, setActiveTab }) {
  const navItems = [
    { id: 'buttons', label: 'Buttons', Icon: MouseIcon },
    { id: 'point-and-scroll', label: 'Performance', Icon: TargetIcon },
    { id: 'profiles', label: 'Profiles', Icon: LayersIcon },
    { id: 'settings', label: 'Settings', Icon: SettingsIcon },
  ];

  const batteryPercent = status?.connected && status?.has_battery ? Math.min(100, Math.max(0, status.battery_level)) : 0;

  return (
    <aside
      style={{
        width: '240px',
        height: '100%',
        backgroundColor: 'var(--bg-sidebar)',
        borderRight: '1px solid var(--border-color)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '24px 14px',
        zIndex: 10,
        flexShrink: 0,
        boxShadow: 'inset -1px 0 0 rgba(255, 255, 255, 0.02)',
      }}
    >
      {/* Top Section: Navigation Stack */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* Category Header */}
        <div style={{ padding: '0 12px' }}>
          <span style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>
            Hardware Control
          </span>
        </div>

        {/* Navigation Items */}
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
                  padding: '11px 14px',
                  borderRadius: '12px',
                  border: isActive ? '1px solid rgba(0, 229, 163, 0.4)' : '1px solid transparent',
                  backgroundColor: isActive ? 'var(--accent-teal)' : 'transparent',
                  color: isActive ? '#000000' : 'var(--text-secondary)',
                  fontWeight: isActive ? 700 : 600,
                  fontSize: '13px',
                  letterSpacing: '0.2px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  boxShadow: isActive ? '0 0 16px var(--accent-teal-glow)' : 'none',
                }}
                onMouseEnter={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.05)';
                    e.currentTarget.style.color = 'var(--text-primary)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.backgroundColor = 'transparent';
                    e.currentTarget.style.color = 'var(--text-secondary)';
                  }
                }}
              >
                <span
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    color: isActive ? '#000000' : 'var(--text-muted)',
                  }}
                >
                  <ItemIcon />
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Section: Precision Hardware Telemetry Pod */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {/* Connection Capsule */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: 'var(--bg-surface)',
            border: `1px solid ${status?.connected ? 'var(--border-color)' : 'rgba(239, 68, 68, 0.3)'}`,
            padding: '8px 12px',
            borderRadius: '12px',
            fontSize: '12px',
            fontWeight: 600,
            color: status?.connected ? 'var(--text-primary)' : '#EF4444',
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.25)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                backgroundColor: status?.connected ? '#00E5A3' : '#EF4444',
                boxShadow: status?.connected ? '0 0 8px rgba(0, 229, 163, 0.8)' : 'none',
                display: 'inline-block',
              }}
            />
            <span style={{ fontSize: '11.5px' }}>{formatModeLabel(status?.connection_mode, status?.connected)}</span>
          </div>
          <span style={{ display: 'flex', alignItems: 'center', color: status?.connected ? 'var(--accent-teal)' : '#EF4444' }}>
            {renderConnectionIcon(status?.connection_mode, status?.connected)}
          </span>
        </div>

        {/* Battery Pod with Micro Meter */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
            backgroundColor: 'var(--bg-surface)',
            border: '1px solid var(--border-color)',
            padding: '10px 12px',
            borderRadius: '12px',
            boxShadow: '0 2px 8px rgba(0, 0, 0, 0.25)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>Battery Level</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              {status?.connected && status?.battery_status === 1 && (
                <span style={{ fontSize: '11px', color: 'var(--accent-teal)' }}>⚡</span>
              )}
              <span style={{ fontSize: '12px', fontWeight: 700, color: status?.connected ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                {status?.connected && status?.has_battery ? `${batteryPercent}%` : '--'}
              </span>
            </div>
          </div>

          {/* Micro Progress Bar */}
          <div
            style={{
              width: '100%',
              height: '4px',
              backgroundColor: 'rgba(255, 255, 255, 0.08)',
              borderRadius: '2px',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${batteryPercent}%`,
                height: '100%',
                backgroundColor: batteryPercent > 20 ? 'var(--accent-teal)' : '#EF4444',
                boxShadow: batteryPercent > 20 ? '0 0 6px var(--accent-teal-glow)' : 'none',
                borderRadius: '2px',
                transition: 'width 0.4s var(--ease-spring)',
              }}
            />
          </div>
        </div>
      </div>
    </aside>
  );
}
