import React from 'react';
import mouseFrontImg from '../assets/images/mouse_front.png';
import mouseBackImg from '../assets/images/mouse_back.png';

// Exact mathematical pixel centroids sampled directly from PNG image binaries
const FRONT_CALLOUTS = [
  { id: 'button1', label: 'Left Click', sub: 'Primary Switch', cardLeft: '14%', cardTop: '12%', targetX: '38.4%', targetY: '29.3%' },
  { id: 'button2', label: 'Right Click', sub: 'Secondary Switch', cardLeft: '84%', cardTop: '16%', targetX: '73.7%', targetY: '26.9%' },
  { id: 'button3', label: 'Middle Click', sub: 'Scroll Click', cardLeft: '56.5%', cardTop: '5%', targetX: '56.5%', targetY: '20.8%' },
  { id: 'button4', label: 'Mode Switch', sub: 'Top Switch', cardLeft: '84%', cardTop: '34%', targetX: '56.5%', targetY: '35.7%' },
  { id: 'button5', label: 'DPI Cycle', sub: 'Stage Switch', cardLeft: '84%', cardTop: '50%', targetX: '56.5%', targetY: '45.2%' },
  { id: 'button6', label: 'Forward', sub: 'Thumb Forward', cardLeft: '6%', cardTop: '33%', targetX: '22.6%', targetY: '38.1%' },
  { id: 'button8', label: 'Tilt Left', sub: 'Side Scroll Up', cardLeft: '6%', cardTop: '43%', targetX: '25.8%', targetY: '45.6%' },
  { id: 'button9', label: 'Tilt Right', sub: 'Side Scroll Down', cardLeft: '6%', cardTop: '53%', targetX: '25.4%', targetY: '52.0%' },
  { id: 'button7', label: 'Backward', sub: 'Thumb Back', cardLeft: '6%', cardTop: '63%', targetX: '24.7%', targetY: '57.0%' },
];

const BACK_CALLOUTS = [
  { id: 'button10', label: 'Bottom Mode', sub: 'Profile Select', cardLeft: '84%', cardTop: '30%', targetX: '47.1%', targetY: '30.1%' },
];

export default function MouseBlueprint({ buttons = {}, selectedButton, onSelectButton }) {
  const renderCallout = (cfg) => {
    const isSelected = selectedButton === cfg.id;
    const currentAction = buttons[cfg.id]?.name || cfg.label;

    return (
      <React.Fragment key={cfg.id}>
        {/* SVG Laser Hairline Ray connecting Card to Target Pin */}
        <svg
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            pointerEvents: 'none',
            zIndex: 14,
          }}
        >
          <line
            x1={cfg.cardLeft}
            y1={cfg.cardTop}
            x2={cfg.targetX}
            y2={cfg.targetY}
            stroke={isSelected ? 'var(--accent-teal)' : 'rgba(255, 255, 255, 0.12)'}
            strokeWidth={isSelected ? '1.5' : '1'}
            strokeDasharray={isSelected ? 'none' : '3 3'}
            style={{ transition: 'stroke var(--transition-fast), stroke-width var(--transition-fast)' }}
          />
        </svg>

        {/* Concentric Target Ring Pin */}
        <div
          style={{
            position: 'absolute',
            left: cfg.targetX,
            top: cfg.targetY,
            transform: 'translate(-50%, -50%)',
            width: '18px',
            height: '18px',
            borderRadius: '50%',
            backgroundColor: 'rgba(0, 0, 0, 0.7)',
            border: isSelected ? '2px solid var(--accent-teal)' : '1.5px solid rgba(255, 255, 255, 0.4)',
            boxShadow: isSelected ? '0 0 16px var(--accent-teal-glow), 0 0 8px #00E5A3' : '0 2px 8px rgba(0, 0, 0, 0.8)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 20,
            pointerEvents: 'none',
            transition: 'all var(--transition-fast)',
          }}
        >
          {/* Inner Glowing Center Core */}
          <div
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              backgroundColor: isSelected ? '#00E5A3' : 'rgba(255, 255, 255, 0.85)',
              boxShadow: isSelected ? '0 0 6px #00E5A3' : 'none',
              transition: 'all var(--transition-fast)',
            }}
          />
        </div>

        {/* Double-Bezel Floating Tag Capsule */}
        <div
          onClick={() => onSelectButton(cfg.id)}
          style={{
            position: 'absolute',
            left: cfg.cardLeft,
            top: cfg.cardTop,
            transform: 'translate(-50%, -50%)',
            backgroundColor: isSelected ? 'var(--accent-teal)' : 'rgba(18, 18, 24, 0.85)',
            border: isSelected ? '1px solid var(--accent-teal)' : '1px solid rgba(255, 255, 255, 0.09)',
            borderRadius: '12px',
            padding: '7px 12px',
            color: isSelected ? '#000000' : 'var(--text-primary)',
            backdropFilter: 'blur(20px) saturate(160%)',
            WebkitBackdropFilter: 'blur(20px) saturate(160%)',
            boxShadow: isSelected
              ? '0 0 24px var(--accent-teal-glow), 0 8px 24px rgba(0, 0, 0, 0.6)'
              : '0 4px 16px rgba(0, 0, 0, 0.5), inset 0 1px 1px rgba(255, 255, 255, 0.05)',
            cursor: 'pointer',
            zIndex: isSelected ? 35 : 25,
            whiteSpace: 'nowrap',
            transition: 'all var(--transition-fast)',
          }}
          onMouseEnter={(e) => {
            if (!isSelected) {
              e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.25)';
              e.currentTarget.style.transform = 'translate(-50%, -52%)';
            }
          }}
          onMouseLeave={(e) => {
            if (!isSelected) {
              e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.09)';
              e.currentTarget.style.transform = 'translate(-50%, -50%)';
            }
          }}
        >
          <div style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '-0.2px', lineHeight: 1.2 }}>
            {currentAction}
          </div>
          <div
            style={{
              fontSize: '10px',
              fontWeight: 600,
              color: isSelected ? 'rgba(0, 0, 0, 0.65)' : 'var(--text-muted)',
              marginTop: '1px',
              letterSpacing: '0.02em',
            }}
          >
            {cfg.sub}
          </div>
        </div>
      </React.Fragment>
    );
  };

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px',
        overflow: 'hidden',
      }}
    >
      {/* 2-Column Split Studio Stage */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '40px',
          width: '100%',
          maxWidth: '1020px',
        }}
      >
        {/* Left Sub-Stage: Front Mouse View (Buttons 1-9) */}
        <div
          style={{
            position: 'relative',
            width: '380px',
            maxWidth: '50%',
            aspectRatio: '372 / 591',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {/* Ambient Spotlight Disc */}
          <div
            style={{
              position: 'absolute',
              width: '280px',
              height: '380px',
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(0, 229, 163, 0.06) 0%, rgba(255, 255, 255, 0.02) 40%, transparent 70%)',
              filter: 'blur(20px)',
              pointerEvents: 'none',
              zIndex: 1,
            }}
          />

          <img
            src={mouseFrontImg}
            alt="XS Flow 2 Speed Front View"
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              filter: 'drop-shadow(0 24px 45px rgba(0, 0, 0, 0.9))',
              position: 'relative',
              zIndex: 2,
            }}
          />

          {/* Front Callout Badges & Connectors */}
          {FRONT_CALLOUTS.map(renderCallout)}
        </div>

        {/* Right Sub-Stage: Back Mouse View (Button 10 Bottom Mode) */}
        <div
          style={{
            position: 'relative',
            width: '380px',
            maxWidth: '50%',
            aspectRatio: '372 / 591',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {/* Ambient Spotlight Disc */}
          <div
            style={{
              position: 'absolute',
              width: '280px',
              height: '380px',
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(255, 255, 255, 0.03) 0%, transparent 70%)',
              filter: 'blur(20px)',
              pointerEvents: 'none',
              zIndex: 1,
            }}
          />

          <img
            src={mouseBackImg}
            alt="XS Flow 2 Speed Back View"
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              filter: 'drop-shadow(0 24px 45px rgba(0, 0, 0, 0.9))',
              position: 'relative',
              zIndex: 2,
            }}
          />

          {/* Bottom Mode Callout Badge & Connector */}
          {BACK_CALLOUTS.map(renderCallout)}
        </div>
      </div>
    </div>
  );
}
