import React from 'react';

export default function ButtonRemap({ selectedButton, buttons, onAssignAction }) {
  const actions = [
    { label: 'Left Click', code: [16, 1, 0] },
    { label: 'Right Click', code: [16, 2, 0] },
    { label: 'Middle Click', code: [16, 4, 0] },
    { label: 'Forward', code: [16, 16, 0] },
    { label: 'Back', code: [16, 8, 0] },
    { label: 'DPI Cycle', code: [64, 1, 0] },
    { label: 'DPI +', code: [64, 2, 0] },
    { label: 'DPI -', code: [64, 3, 0] },
    { label: 'Rapid Fire Key', code: [48, 50, 2] },
    { label: 'Media Play/Pause', code: [128, 232, 1] },
    { label: 'Media Mute', code: [128, 127, 1] },
    { label: 'Volume Up', code: [128, 128, 1] },
    { label: 'Volume Down', code: [128, 129, 1] },
    { label: 'Show Desktop (Win+D)', code: [112, 8, 7] },
  ];

  const currentBtn = buttons[selectedButton] || { name: 'Left Click' };

  return (
    <div style={{ backgroundColor: 'var(--card-bg)', borderRadius: 'var(--radius-card)', padding: '20px 24px', border: '1px solid var(--card-border)', maxWidth: '800px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h4 style={{ margin: 0, fontSize: '15px', color: 'var(--text-primary)' }}>Assign Action for: <span style={{ color: 'var(--accent-teal)' }}>{selectedButton.toUpperCase()}</span></h4>
          <p style={{ margin: '4px 0 0 0', fontSize: '13px', color: 'var(--text-secondary)' }}>Current Assignment: {currentBtn.name}</p>
        </div>

        <select
          onChange={(e) => {
            const act = actions.find(a => a.label === e.target.value);
            if (act) {
              onAssignAction(selectedButton, act);
            }
          }}
          style={{
            backgroundColor: 'var(--bg-secondary)',
            color: 'var(--text-primary)',
            border: '1px solid var(--card-border)',
            borderRadius: 'var(--radius-btn)',
            padding: '10px 16px',
            fontSize: '14px',
            cursor: 'pointer',
            fontWeight: 500
          }}
        >
          <option value="">Select New Action...</option>
          {actions.map((a) => (
            <option key={a.label} value={a.label}>{a.label}</option>
          ))}
        </select>
      </div>
    </div>
  );
}
