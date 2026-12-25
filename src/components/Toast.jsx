import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

export default function Toast({ message, onClose }) {
  const isSuccess = typeof message === 'string' && message.trim().startsWith('✅');
  const displayMessage = typeof message === 'string'
    ? message.replace(/^(✅|⚠️)\s*/, '')
    : message;

  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, 3500);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div
      style={{
        position: 'fixed',
        bottom: '24px',
        right: '24px',
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        backgroundColor: '#15151C',
        border: `1px solid ${isSuccess ? 'var(--border-accent)' : 'var(--status-error-border)'}`,
        padding: '11px 14px',
        borderRadius: '11px',
        boxShadow: '0 12px 32px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.05)',
        zIndex: 10000,
        color: 'var(--text-primary)',
        fontSize: '12.5px',
        fontWeight: 500,
        maxWidth: '420px',
        animation: 'fadeIn 0.2s var(--ease-spring)',
      }}
    >
      {isSuccess ? (
        <CheckCircle2 size={16} color="var(--accent-teal)" style={{ flexShrink: 0 }} />
      ) : (
        <AlertCircle size={16} color="var(--status-error)" style={{ flexShrink: 0 }} />
      )}
      <span style={{ lineHeight: 1.4 }}>{displayMessage}</span>
      <button
        onClick={onClose}
        aria-label="Dismiss notification"
        style={{
          background: 'transparent',
          border: 'none',
          color: 'var(--text-muted)',
          cursor: 'pointer',
          marginLeft: '4px',
          padding: '2px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: '4px',
        }}
      >
        <X size={14} />
      </button>
    </div>
  );
}
