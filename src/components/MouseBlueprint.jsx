import React from 'react';
import mouseFrontImg from '../assets/images/mouse_front.png';
import mouseBackImg from '../assets/images/mouse_back.png';

// Exact mathematical pixel centroids sampled directly from PNG image binaries
const FRONT_CALLOUTS = [
  { id: 'button1', label: 'Left Click', sub: 'Top button', cardLeft: '20%', cardTop: '12%', targetX: '38.4%', targetY: '29.3%' },
  { id: 'button2', label: 'Right Click', sub: 'Top button', cardLeft: '80%', cardTop: '18%', targetX: '73.7%', targetY: '26.9%' },
  { id: 'button3', label: 'Middle Click', sub: 'Wheel button', cardLeft: '56.5%', cardTop: '6%', targetX: '56.5%', targetY: '20.8%' },
  { id: 'button4', label: 'Mode Switch', sub: 'Top button', cardLeft: '80%', cardTop: '36%', targetX: '56.5%', targetY: '35.7%' },
  { id: 'button5', label: 'DPI Cycle', sub: 'Top button', cardLeft: '80%', cardTop: '50%', targetX: '56.5%', targetY: '45.2%' },
  { id: 'button6', label: 'Forward', sub: 'Forward button', cardLeft: '8%', cardTop: '33%', targetX: '22.6%', targetY: '38.1%' },
  { id: 'button8', label: 'Tilt Left', sub: 'Side Scroll', cardLeft: '8%', cardTop: '41%', targetX: '25.8%', targetY: '45.6%' },
  { id: 'button9', label: 'Tilt Right', sub: 'Side Scroll', cardLeft: '8%', cardTop: '49%', targetX: '25.4%', targetY: '52.0%' },
  { id: 'button7', label: 'Backward', sub: 'Back button', cardLeft: '8%', cardTop: '57%', targetX: '24.7%', targetY: '57.0%' },
];

const BACK_CALLOUTS = [
  { id: 'button10', label: 'Bottom Mode', sub: 'Profile switch', cardLeft: '82%', cardTop: '30%', targetX: '47.1%', targetY: '30.1%' },
];

export default function MouseBlueprint({ buttons, selectedButton, onSelectButton }) {
  const renderCallout = (cfg) => {
    const isSelected = selectedButton === cfg.id;
    const currentAction = buttons[cfg.id]?.name || cfg.label;

    return (
      <React.Fragment key={cfg.id}>
        {/* Target Ring Dot Centered Exactly over PNG Orange Badge */}
        <div style={{
          position: 'absolute',
          left: cfg.targetX,
          top: cfg.targetY,
          transform: 'translate(-50%, -50%)',
          width: '16px',
          height: '16px',
          borderRadius: '50%',
          border: isSelected ? '3px solid var(--accent-logi-teal)' : '2px solid rgba(255, 255, 255, 0.85)',
          backgroundColor: isSelected ? '#000000' : 'rgba(0, 0, 0, 0.45)',
          boxShadow: isSelected ? '0 0 14px var(--accent-logi-teal)' : '0 2px 6px rgba(0,0,0,0.6)',
          zIndex: 15,
          pointerEvents: 'none',
          transition: 'all 0.2s ease'
        }} />

        {/* Callout Card Box */}
        <div
          onClick={() => onSelectButton(cfg.id)}
          style={{
            position: 'absolute',
            left: cfg.cardLeft,
            top: cfg.cardTop,
            transform: 'translate(-50%, -50%)',
            backgroundColor: isSelected ? 'var(--accent-logi-teal)' : 'rgba(28, 28, 28, 0.94)',
            border: isSelected ? '1px solid var(--accent-logi-teal)' : '1px solid #3A3A3A',
            borderRadius: '8px',
            padding: '8px 14px',
            color: isSelected ? '#000000' : 'var(--text-primary)',
            backdropFilter: 'blur(10px)',
            boxShadow: isSelected
              ? '0 0 24px rgba(0, 229, 163, 0.45)'
              : '0 6px 20px rgba(0,0,0,0.6)',
            cursor: 'pointer',
            zIndex: isSelected ? 30 : 20,
            whiteSpace: 'nowrap',
            transition: 'all 0.2s ease'
          }}
        >
          <div style={{ fontSize: '12.5px', fontWeight: 700, lineHeight: 1.2 }}>
            {currentAction}
          </div>
          <div style={{
            fontSize: '10.5px',
            fontWeight: 500,
            color: isSelected ? '#1A3326' : 'var(--text-secondary)',
            marginTop: '2px'
          }}>
            {cfg.sub}
          </div>
        </div>
      </React.Fragment>
    );
  };

  return (
    <div style={{
      position: 'relative',
      width: '100%',
      height: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px',
      overflow: 'hidden'
    }}>
      {/* 2-Column Split Container */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '24px',
        width: '100%',
        maxWidth: '1000px'
      }}>
        {/* Left Sub-Container: Front Mouse View (Buttons 1-9) */}
        <div style={{
          position: 'relative',
          width: '372px',
          maxWidth: '50%',
          aspectRatio: '372 / 591',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}>
          <img
            src={mouseFrontImg}
            alt="Amkette Evo Flow Front View"
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              filter: 'drop-shadow(0 20px 40px rgba(0,0,0,0.8))'
            }}
          />
          {FRONT_CALLOUTS.map(renderCallout)}
        </div>

        {/* Right Sub-Container: Back Mouse View (Button 10) */}
        <div style={{
          position: 'relative',
          width: '375px',
          maxWidth: '46%',
          aspectRatio: '375 / 591',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}>
          <img
            src={mouseBackImg}
            alt="Amkette Evo Flow Back View"
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'contain',
              filter: 'drop-shadow(0 20px 40px rgba(0,0,0,0.8))'
            }}
          />
          {BACK_CALLOUTS.map(renderCallout)}
        </div>
      </div>
    </div>
  );
}
