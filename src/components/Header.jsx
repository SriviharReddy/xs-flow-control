import React from 'react';
import {
  Mouse,
  SlidersHorizontal,
  Layers,
  Settings,
  Usb,
  Radio,
  Bluetooth,
  WifiOff,
  Zap,
} from 'lucide-react';

const renderConnectionIcon = (mode, connected) => {
  if (!connected) return <WifiOff size={13} />;
  switch (mode) {
    case 'USB':
      return <Usb size={13} />;
    case '2.4G':
      return <Radio size={13} />;
    case 'BT':
      return <Bluetooth size={13} />;
    default:
      return <Bluetooth size={13} />;
  }
};

const formatModeLabel = (mode, connected) => {
  if (!connected) return 'Disconnected';
  if (mode === 'BT') return 'Bluetooth LE';
  if (mode === '2.4G') return '2.4G Wireless';
  if (mode === 'USB') return 'USB Wired';
  return mode;
};

export default function Header({ status, activeTab, setActiveTab }) {
  const navItems = [
    { id: 'buttons', label: 'Buttons', Icon: Mouse },
    { id: 'point-and-scroll', label: 'Performance', Icon: SlidersHorizontal },
    { id: 'profiles', label: 'Profiles', Icon: Layers },
    { id: 'settings', label: 'Settings', Icon: Settings },
  ];

  const connected = Boolean(status?.connected);
  const batteryPercent = connected && status?.has_battery ? Math.min(100, Math.max(0, status.battery_level)) : 0;
  const batteryLow = connected && status?.has_battery && batteryPercent <= 20;
  const sensorLabel = status?.sensor_name && status.sensor_name !== 'Unknown' ? status.sensor_name : 'XS Flow Series';

  return (
    <aside
      style={{
        width: '232px',
        height: '100%',
        backgroundColor: 'var(--bg-sidebar)',
        borderRight: '1px solid var(--border-color)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '20px 12px 14px 12px',
        zIndex: 10,
        flexShrink: 0,
      }}
    >
      {/* Top Section: Navigation */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ padding: '0 10px' }}>
          <span
            style={{
              fontSize: '10px',
              fontWeight: 600,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color: 'var(--text-muted)',
            }}
          >
            Workspace
          </span>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            const ItemIcon = item.Icon;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '11px',
                  padding: '9px 12px',
                  borderRadius: '10px',
                  border: isActive ? '1px solid var(--border-color)' : '1px solid transparent',
                  backgroundColor: isActive ? 'rgba(255, 255, 255, 0.055)' : 'transparent',
                  color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                  fontWeight: isActive ? 600 : 500,
                  fontSize: '13px',
                  cursor: 'pointer',
                  textAlign: 'left',
                  overflow: 'hidden',
                }}
                onMouseEnter={(e) => {
                  if (!isActive) {
                    e.currentTarget.style.backgroundColor = 'var(--bg-hover)';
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
                {/* Left Precision Indicator Bar */}
                {isActive && (
                  <span
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: '8px',
                      bottom: '8px',
                      width: '2.5px',
                      borderRadius: '0 2px 2px 0',
                      backgroundColor: 'var(--accent-teal)',
                      boxShadow: '0 0 8px var(--accent-teal-glow)',
                    }}
                  />
                )}
                <span
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    color: isActive ? 'var(--accent-teal)' : 'var(--text-muted)',
                  }}
                >
                  <ItemIcon size={16} strokeWidth={isActive ? 2 : 1.75} />
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Section: Compact Hardware Telemetry Card */}
      <div
        style={{
          backgroundColor: 'var(--bg-surface)',
          border: '1px solid var(--border-color)',
          borderRadius: '14px',
          padding: '13px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.035)',
        }}
      >
        {/* Device identity + connection */}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
              XS Flow 2
            </div>
            <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '1px' }}>
              {sensorLabel}
            </div>
          </div>

          <span
            title={formatModeLabel(status?.connection_mode, connected)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '26px',
              height: '26px',
              borderRadius: '8px',
              backgroundColor: connected ? 'var(--accent-teal-subtle)' : 'var(--status-error-subtle)',
              border: `1px solid ${connected ? 'var(--border-accent)' : 'var(--status-error-border)'}`,
              color: connected ? 'var(--accent-teal)' : 'var(--status-error)',
              flexShrink: 0,
            }}
          >
            {renderConnectionIcon(status?.connection_mode, connected)}
          </span>
        </div>

        {/* Live Telemetry Readout Row */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '6px',
            paddingTop: '10px',
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <div>
            <div style={{ fontSize: '10px', fontWeight: 500, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              DPI
            </div>
            <div className="tabular-nums" style={{ fontSize: '12.5px', fontWeight: 600, color: connected ? 'var(--text-primary)' : 'var(--text-muted)', marginTop: '2px' }}>
              {status?.current_dpi ? status.current_dpi.toLocaleString() : '--'}
            </div>
          </div>
          <div>
            <div style={{ fontSize: '10px', fontWeight: 500, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Polling
            </div>
            <div className="tabular-nums" style={{ fontSize: '12.5px', fontWeight: 600, color: connected ? 'var(--text-primary)' : 'var(--text-muted)', marginTop: '2px' }}>
              {connected && status?.polling_rate ? `${status.polling_rate} Hz` : '--'}
            </div>
          </div>
        </div>

        {/* Connection + Battery */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 500, color: connected ? 'var(--text-secondary)' : '#F87171' }}>
              <span
                style={{
                  width: '5px',
                  height: '5px',
                  borderRadius: '50%',
                  backgroundColor: connected ? 'var(--accent-teal)' : 'var(--status-error)',
                }}
              />
              {formatModeLabel(status?.connection_mode, connected)}
            </span>

            <span
              className="tabular-nums"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '3px',
                fontSize: '11px',
                fontWeight: 600,
                color: connected && status?.has_battery ? (batteryLow ? 'var(--status-error)' : 'var(--text-primary)') : 'var(--text-muted)',
              }}
            >
              {connected && status?.battery_status === 1 && (
                <Zap size={10} color="var(--accent-teal)" fill="var(--accent-teal)" />
              )}
              {connected && status?.has_battery ? `${batteryPercent}%` : '--'}
            </span>
          </div>

          <div
            style={{
              width: '100%',
              height: '3px',
              backgroundColor: 'rgba(255, 255, 255, 0.08)',
              borderRadius: '999px',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${batteryPercent}%`,
                height: '100%',
                backgroundColor: batteryLow ? 'var(--status-error)' : 'var(--accent-teal)',
                borderRadius: '999px',
                transition: 'width 0.4s var(--ease-spring)',
              }}
            />
          </div>
        </div>
      </div>
    </aside>
  );
}
