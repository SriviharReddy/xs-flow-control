import React, { useState } from 'react';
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
  const [hoveredButton, setHoveredButton] = useState(null);

  const renderCallout = (cfg) => {
    const isSelected = selectedButton === cfg.id;
    const isHovered = hoveredButton === cfg.id;
    const isHighlighted = isSelected || isHovered;
    const currentAction = buttons[cfg.id]?.name || cfg.label;

    return (
      <React.Fragment key={cfg.id}>
        {/* Leader Line */}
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
            stroke={
              isSelected
                ? 'var(--accent-teal)'
                : isHovered
                ? 'rgba(244, 244, 246, 0.55)'
                : 'rgba(255, 255, 255, 0.14)'
            }
            strokeWidth={isHighlighted ? '1.35' : '1'}
            strokeDasharray={isHighlighted ? 'none' : '2.5 3.5'}
            style={{ transition: 'stroke var(--transition-fast), stroke-width var(--transition-fast)' }}
          />
        </svg>

        {/* Precision Target Ring */}
        <div
          style={{
            position: 'absolute',
            left: cfg.targetX,
            top: cfg.targetY,
            transform: `translate(-50%, -50%) scale(${isHighlighted ? 1.15 : 1})`,
            width: '16px',
            height: '16px',
            borderRadius: '50%',
            backgroundColor: 'rgba(9, 9, 11, 0.78)',
            border: isSelected
              ? '1.5px solid var(--accent-teal)'
              : isHovered
              ? '1.5px solid #F4F4F6'
              : '1.25px solid rgba(255, 255, 255, 0.42)',
            boxShadow: isSelected
              ? '0 0 12px rgba(0, 229, 163, 0.38)'
              : '0 2px 6px rgba(0, 0, 0, 0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: isHighlighted ? 22 : 20,
            pointerEvents: 'none',
            transition: 'all var(--transition-fast)',
          }}
        >
          <div
            style={{
              width: '5px',
              height: '5px',
              borderRadius: '50%',
              backgroundColor: isSelected ? 'var(--accent-teal)' : '#F4F4F6',
              transition: 'all var(--transition-fast)',
            }}
          />
        </div>

        {/* Floating Monochrome Callout Capsule */}
        <button
          type="button"
          onClick={() => onSelectButton(cfg.id)}
          onMouseEnter={() => setHoveredButton(cfg.id)}
          onMouseLeave={() => setHoveredButton((prev) => (prev === cfg.id ? null : prev))}
          style={{
            position: 'absolute',
            left: cfg.cardLeft,
            top: cfg.cardTop,
            transform: `translate(-50%, ${isHovered && !isSelected ? '-53%' : '-50%'})`,
            backgroundColor: isSelected ? 'rgba(20, 20, 26, 0.96)' : 'rgba(15, 15, 20, 0.88)',
            border: isSelected
              ? '1px solid var(--border-accent)'
              : isHovered
              ? '1px solid var(--border-strong)'
              : '1px solid var(--border-color)',
            borderRadius: '10px',
            padding: '7px 11px',
            color: 'var(--text-primary)',
            backdropFilter: 'blur(18px) saturate(140%)',
            WebkitBackdropFilter: 'blur(18px) saturate(140%)',
            boxShadow: isSelected
              ? '0 0 0 1px rgba(0, 229, 163, 0.16), 0 8px 24px rgba(0, 0, 0, 0.55)'
              : '0 4px 16px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.04)',
            cursor: 'pointer',
            zIndex: isSelected ? 35 : isHovered ? 30 : 25,
            whiteSpace: 'nowrap',
            textAlign: 'left',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span
              style={{
                width: '5px',
                height: '5px',
                borderRadius: '50%',
                backgroundColor: isSelected ? 'var(--accent-teal)' : 'rgba(255, 255, 255, 0.25)',
                flexShrink: 0,
              }}
            />
            <span style={{ fontSize: '11.5px', fontWeight: 600, letterSpacing: '-0.01em', lineHeight: 1.2 }}>
              {currentAction}
            </span>
          </div>
          <div
            style={{
              fontSize: '9.5px',
              fontWeight: 500,
              color: isSelected ? 'var(--accent-teal)' : 'var(--text-muted)',
              marginTop: '2px',
              paddingLeft: '11px',
              letterSpacing: '0.02em',
            }}
          >
            {cfg.sub}
          </div>
        </button>
      </React.Fragment>
    );
  };

  return (
    <div
      className="studio-grid-bg"
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 32px',
        overflow: 'hidden',
      }}
    >
      {/* Subtle Top Hint Strip */}
      <div
        style={{
          position: 'absolute',
          top: '18px',
          left: '28px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          pointerEvents: 'none',
        }}
      >
        <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-secondary)' }}>
          Button Mapping
        </span>
        <span style={{ width: '1px', height: '10px', backgroundColor: 'var(--border-color)' }} />
        <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
          Click any callout to remap
        </span>
      </div>

      {/* 2-Column Split Studio Stage */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '48px',
          width: '100%',
          maxWidth: '1020px',
        }}
      >
        {/* Front Mouse View */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', maxWidth: '48%' }}>
          <div
            style={{
              position: 'relative',
              width: '372px',
              maxWidth: '100%',
              aspectRatio: '372 / 591',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                position: 'absolute',
                width: '260px',
                height: '360px',
                borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(255, 255, 255, 0.045) 0%, transparent 70%)',
                filter: 'blur(24px)',
                pointerEvents: 'none',
                zIndex: 1,
              }}
            />

            <img
              src={mouseFrontImg}
              alt="XS Flow 2 Top View"
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                filter: 'drop-shadow(0 28px 48px rgba(0, 0, 0, 0.85))',
                position: 'relative',
                zIndex: 2,
              }}
            />

            {FRONT_CALLOUTS.map(renderCallout)}
          </div>
          <span style={{ fontSize: '10px', fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>
            Top View · Buttons 1–9
          </span>
        </div>

        {/* Back / Bottom Mouse View */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px', maxWidth: '48%' }}>
          <div
            style={{
              position: 'relative',
              width: '372px',
              maxWidth: '100%',
              aspectRatio: '372 / 591',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                position: 'absolute',
                width: '260px',
                height: '360px',
                borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(255, 255, 255, 0.03) 0%, transparent 70%)',
                filter: 'blur(24px)',
                pointerEvents: 'none',
                zIndex: 1,
              }}
            />

            <img
              src={mouseBackImg}
              alt="XS Flow 2 Bottom View"
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                filter: 'drop-shadow(0 28px 48px rgba(0, 0, 0, 0.85))',
                position: 'relative',
                zIndex: 2,
              }}
            />

            {BACK_CALLOUTS.map(renderCallout)}
          </div>
          <span style={{ fontSize: '10px', fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--text-muted)' }}>
            Underside · Button 10
          </span>
        </div>
      </div>
    </div>
  );
}
