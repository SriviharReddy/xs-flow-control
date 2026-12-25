import React, { useEffect } from 'react';

const AlertIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#EF4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="8" x2="12" y2="12" />
    <line x1="12" y1="16" x2="12.01" y2="16" />
  </svg>
);

const CheckIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#00E5A3" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);

export default function Toast({ message, onClose }) {
  const isSuccess = typeof message === 'string' && message.trim().startsWith('✅');

  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div style={{
      position: 'fixed',
      bottom: '24px',
      right: '24px',
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      backgroundColor: '#1E1E1E',
      border: `1px solid ${isSuccess ? '#00E5A3' : '#EF4444'}`,
      padding: '14px 20px',
      borderRadius: '10px',
      boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
      zIndex: 1000,
      color: 'var(--text-primary)',
      fontSize: '13px',
      fontWeight: 600,
      animation: 'fadeIn 0.2s ease-out'
    }}>
      {isSuccess ? <CheckIcon /> : <AlertIcon />}
      <span>{message}</span>
      <button
        onClick={onClose}
        style={{
          background: 'none',
          border: 'none',
          color: 'var(--text-secondary)',
          cursor: 'pointer',
          marginLeft: '8px',
          fontSize: '14px'
        }}
      >
        ✕
      </button>
    </div>
  );
}
