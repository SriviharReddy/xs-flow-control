import React, { useState } from 'react';

const PRESET_COLORS = [
  '#FF0000', '#0000FF', '#00FF00', '#FFFF00', '#00FFFF', '#FF00FF',
  '#FFFFFF', '#70E0D0', '#4682B4', '#98FB98', '#F4C430', '#FFB6C1',
  '#6495ED', '#8A2BE2', '#008B8B', '#FFA500', '#20B2AA', '#FF6F61'
];

export default function ColorPickerModal({ isOpen, initialColor, stageName, onClose, onConfirm }) {
  const [selectedColor, setSelectedColor] = useState(initialColor || '#FF0000');

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.7)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 2000,
      backdropFilter: 'blur(4px)'
    }}>
      <div style={{
        backgroundColor: '#1E1E1E',
        border: '1px solid #333333',
        borderRadius: '12px',
        width: '380px',
        padding: '24px',
        boxShadow: '0 20px 50px rgba(0,0,0,0.8)'
      }}>
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
            Select Level Color ({stageName})
          </h3>
          <button
            onClick={onClose}
            style={{ background: 'none', border: 'none', color: '#888', fontSize: '18px', cursor: 'pointer' }}
          >
            ✕
          </button>
        </div>

        {/* 18 Color Swatches */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '10px', marginBottom: '20px' }}>
          {PRESET_COLORS.map((color) => {
            const isSelected = selectedColor.toLowerCase() === color.toLowerCase();
            return (
              <div
                key={color}
                onClick={() => setSelectedColor(color)}
                style={{
                  height: '34px',
                  borderRadius: '6px',
                  backgroundColor: color,
                  cursor: 'pointer',
                  border: isSelected ? '3px solid #FFFFFF' : '1px solid rgba(255,255,255,0.2)',
                  boxShadow: isSelected ? `0 0 12px ${color}` : 'none',
                  transition: 'transform 0.15s ease'
                }}
              />
            );
          })}
        </div>

        {/* Custom Color Selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
          <label style={{ fontSize: '13px', color: 'var(--text-secondary)', fontWeight: 500 }}>Custom Hex:</label>
          <input
            type="color"
            value={selectedColor}
            onChange={(e) => setSelectedColor(e.target.value)}
            style={{ width: '40px', height: '32px', border: 'none', borderRadius: '4px', cursor: 'pointer', background: 'none' }}
          />
          <input
            type="text"
            value={selectedColor}
            onChange={(e) => setSelectedColor(e.target.value)}
            style={{
              flex: 1,
              padding: '6px 10px',
              backgroundColor: '#121212',
              border: '1px solid #333',
              borderRadius: '4px',
              color: '#FFF',
              fontSize: '13px',
              fontFamily: 'monospace'
            }}
          />
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
          <button
            onClick={onClose}
            style={{
              padding: '8px 16px',
              borderRadius: '6px',
              border: '1px solid #444',
              backgroundColor: 'transparent',
              color: '#CCC',
              fontWeight: 600,
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            Cancel
          </button>
          <button
            onClick={() => {
              onConfirm(selectedColor);
              onClose();
            }}
            style={{
              padding: '8px 18px',
              borderRadius: '6px',
              border: 'none',
              backgroundColor: 'var(--accent-logi-teal)',
              color: '#000000',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
}
