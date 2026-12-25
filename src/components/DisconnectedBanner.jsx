import React, { useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default function DisconnectedBanner({ onReconnect }) {
  const [scanning, setScanning] = useState(false);

  const handleReconnect = async () => {
    if (!onReconnect || scanning) return;
    setScanning(true);
    try {
      await onReconnect();
    } finally {
      setScanning(false);
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        backgroundColor: 'var(--status-warn-subtle)',
        border: '1px solid var(--status-warn-border)',
        padding: '10px 14px 10px 16px',
        borderRadius: '11px',
        margin: '16px 28px 0 28px',
        color: '#FBBF24',
        fontSize: '12.5px',
        fontWeight: 500,
        flexShrink: 0,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
        <AlertTriangle size={15} style={{ flexShrink: 0 }} />
        <span>
          <strong style={{ fontWeight: 600 }}>Mouse offline</strong>
          <span style={{ color: 'rgba(251, 191, 36, 0.8)', marginLeft: '6px' }}>
            Connect via USB, 2.4G dongle, or Bluetooth to apply hardware changes.
          </span>
        </span>
      </div>

      {onReconnect && (
        <button
          onClick={handleReconnect}
          disabled={scanning}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '5px 11px',
            borderRadius: '7px',
            backgroundColor: 'rgba(245, 158, 11, 0.14)',
            border: '1px solid rgba(245, 158, 11, 0.35)',
            color: '#FDE68A',
            fontSize: '11.5px',
            fontWeight: 600,
            cursor: scanning ? 'default' : 'pointer',
            flexShrink: 0,
          }}
        >
          <RefreshCw size={12} />
          {scanning ? 'Scanning…' : 'Reconnect'}
        </button>
      )}
    </div>
  );
}
