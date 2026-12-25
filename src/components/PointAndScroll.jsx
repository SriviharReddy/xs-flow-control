import React, { useState, useEffect, useRef } from 'react';
import { Minus, Plus } from 'lucide-react';

const DEFAULT_STAGES = [
  { level: 1, dpi: 800, color: '#FF4444', enabled: true },
  { level: 2, dpi: 1600, color: '#00E5A3', enabled: true },
  { level: 3, dpi: 2000, color: '#FFB020', enabled: true },
  { level: 4, dpi: 2400, color: '#FFE040', enabled: true },
  { level: 5, dpi: 3200, color: '#38BDF8', enabled: true },
  { level: 6, dpi: 6400, color: '#E879F9', enabled: true },
  { level: 7, dpi: 8000, color: '#F8FAFC', enabled: true },
];

const DPI_MIN = 400;
const DPI_MAX = 12000;
const DPI_STEP = 50;

const COLOR_SWATCHES = [
  { name: 'Red', hex: '#FF3B30' },
  { name: 'Teal', hex: '#00E5A3' },
  { name: 'Orange', hex: '#FF9500' },
  { name: 'Yellow', hex: '#FFCC00' },
  { name: 'Cyan', hex: '#38BDF8' },
  { name: 'Purple', hex: '#AF52DE' },
  { name: 'Magenta', hex: '#FF2D55' },
  { name: 'White', hex: '#F8FAFC' },
];

export default function PointAndScroll({
  dpiSettings = {},
  dpiConfig,
  onDpiConfigChange,
  onUpdateDpi,
  onUpdatePollingRate,
  onSendDpiTable,
  onSendLedColors,
  onSendCommand,
  isConnected = true,
  onAttemptChange,
}) {
  const isBT = dpiSettings.connection_mode === 'BT';

  const stages = dpiConfig?.stages || DEFAULT_STAGES;
  const totalStages = dpiConfig?.totalStages ?? 7;
  const activeStageIdx = dpiConfig?.activeStageIdx ?? 1;
  const selectedEditIdx = dpiConfig?.selectedEditIdx ?? 1;

  const lastLocalStageChangeAt = useRef(0);

  const setTotalStages = (count) => {
    const nextActive = activeStageIdx >= count ? count - 1 : activeStageIdx;
    const nextEdit = selectedEditIdx >= count ? count - 1 : selectedEditIdx;
    lastLocalStageChangeAt.current = Date.now();
    onDpiConfigChange?.({ totalStages: count, activeStageIdx: nextActive, selectedEditIdx: nextEdit });
    if (isConnected && onSendDpiTable) {
      onSendDpiTable({
        stages: stages.slice(0, count),
        activeIdx: nextActive,
        sensorType: dpiSettings.sensor_type,
      });
    }
  };

  const setActiveStageIdx = (idx) => {
    lastLocalStageChangeAt.current = Date.now();
    onDpiConfigChange?.({ activeStageIdx: idx });
  };

  const setSelectedEditIdx = (idx) => {
    onDpiConfigChange?.({ selectedEditIdx: idx });
  };

  const [polling, setPolling] = useState(dpiSettings.polling_rate || 1000);
  const [lod, setLod] = useState(dpiSettings.lod || 1);
  const [sleepTimer, setSleepTimer] = useState(dpiSettings.sleep_timer || 1);
  const [angleSnap, setAngleSnap] = useState(dpiSettings.angle_snap || false);
  const [motionSync, setMotionSync] = useState(dpiSettings.motion_sync ?? true);
  const [rippleControl, setRippleControl] = useState(dpiSettings.ripple_control || false);

  // Sync active stage from telemetry; skip briefly after local click to prevent BLE snap-back
  useEffect(() => {
    if (Date.now() - lastLocalStageChangeAt.current < 2500) return;
    if (
      typeof dpiSettings.current_level === 'number' &&
      dpiSettings.current_level < totalStages &&
      dpiSettings.current_level !== activeStageIdx
    ) {
      onDpiConfigChange?.({ activeStageIdx: dpiSettings.current_level });
    }
  }, [dpiSettings.current_level, totalStages, activeStageIdx, onDpiConfigChange]);

  // Sync polling rate from incoming telemetry while preserving the 250Hz BLE cap
  useEffect(() => {
    if (typeof dpiSettings.polling_rate === 'number' && dpiSettings.polling_rate > 0) {
      const nextRate = isBT && dpiSettings.polling_rate > 250 ? 250 : dpiSettings.polling_rate;
      setPolling(nextRate);
    }
  }, [dpiSettings.polling_rate, isBT]);

  // Bluetooth mode guard: cap polling rate at 250Hz max per hardware specification
  useEffect(() => {
    if (isBT && polling > 250) {
      setPolling(250);
    }
  }, [isBT, polling]);

  // Sync non-DPI performance settings when parent status changes (e.g. after flashing a profile)
  useEffect(() => {
    if (typeof dpiSettings.lod === 'number') setLod(dpiSettings.lod);
  }, [dpiSettings.lod]);

  useEffect(() => {
    if (typeof dpiSettings.sleep_timer === 'number') setSleepTimer(dpiSettings.sleep_timer);
  }, [dpiSettings.sleep_timer]);

  useEffect(() => {
    if (typeof dpiSettings.angle_snap === 'boolean') setAngleSnap(dpiSettings.angle_snap);
  }, [dpiSettings.angle_snap]);

  useEffect(() => {
    if (typeof dpiSettings.motion_sync === 'boolean') setMotionSync(dpiSettings.motion_sync);
  }, [dpiSettings.motion_sync]);

  useEffect(() => {
    if (typeof dpiSettings.ripple_control === 'boolean') setRippleControl(dpiSettings.ripple_control);
  }, [dpiSettings.ripple_control]);

  const currentActiveStage = stages[activeStageIdx] || stages[0];
  const currentEditStage = stages[selectedEditIdx] || stages[0];
  const dpiProgress = ((currentEditStage.dpi - DPI_MIN) / (DPI_MAX - DPI_MIN)) * 100;
  const sleepProgress = ((sleepTimer - 1) / 9) * 100;

  const pollingRates = [
    { label: '125 Hz', val: 125 },
    { label: '250 Hz', val: 250 },
    { label: '500 Hz', val: 500, disabledInBT: true },
    { label: '1000 Hz', val: 1000, disabledInBT: true },
  ];

  const triggerUpdate = (updatedFields) => {
    if (!isConnected) {
      if (onAttemptChange) onAttemptChange();
      return;
    }
    if (onUpdateDpi) {
      onUpdateDpi({
        ...dpiSettings,
        current_dpi: currentActiveStage.dpi,
        polling_rate: polling,
        lod,
        sleep_timer: sleepTimer,
        angle_snap: angleSnap,
        motion_sync: motionSync,
        ripple_control: rippleControl,
        ...updatedFields,
      });
    }
  };

  const dpiTableTimer = useRef(null);
  const sendDpiTableDebounced = (nextStages, activeIdx) => {
    if (isConnected && onSendDpiTable) {
      clearTimeout(dpiTableTimer.current);
      dpiTableTimer.current = setTimeout(() => {
        onSendDpiTable({
          stages: nextStages.slice(0, totalStages),
          activeIdx,
          sensorType: dpiSettings.sensor_type,
        });
      }, 200);
    }
  };

  const clampDpi = (value) => {
    const num = Number(value);
    if (!Number.isFinite(num)) return currentEditStage.dpi;
    const snapped = Math.round(num / DPI_STEP) * DPI_STEP;
    return Math.max(DPI_MIN, Math.min(DPI_MAX, snapped));
  };

  const updateStageDpi = (newDpi) => {
    if (!isConnected) {
      if (onAttemptChange) onAttemptChange();
      return;
    }
    const clamped = clampDpi(newDpi);
    const nextStages = stages.map((s, idx) => (idx === selectedEditIdx ? { ...s, dpi: clamped } : s));
    onDpiConfigChange?.({ stages: nextStages });
    sendDpiTableDebounced(nextStages, activeStageIdx);
    triggerUpdate({ current_dpi: clamped });
  };

  const selectStage = (idx, stg) => {
    setSelectedEditIdx(idx);
    setActiveStageIdx(idx);
    triggerUpdate({ current_dpi: stg.dpi });
    if (onSendDpiTable) {
      onSendDpiTable({
        stages: stages.slice(0, totalStages),
        activeIdx: idx,
        sensorType: dpiSettings.sensor_type,
      });
    }
  };

  const updateStageColor = (color) => {
    if (!isConnected) {
      if (onAttemptChange) onAttemptChange();
      return;
    }
    const nextStages = stages.map((s, idx) => (idx === selectedEditIdx ? { ...s, color } : s));
    onDpiConfigChange?.({ stages: nextStages });
    if (onSendLedColors) {
      onSendLedColors(nextStages);
    }
  };

  const sleepTimerTimer = useRef(null);

  const updateSensorFlag = (setter, key, checked) => {
    if (!isConnected) {
      if (onAttemptChange) onAttemptChange();
      return;
    }
    setter(checked);
    triggerUpdate({ [key]: checked });
    if (onSendCommand) {
      const next = { angleSnap, motionSync, rippleControl, [key]: checked };
      onSendCommand(8, 1, [
        next.angleSnap ? 1 : 0,
        next.motionSync ? 1 : 0,
        next.rippleControl ? 1 : 0,
      ]);
    }
  };

  const stepBtnStyle = {
    width: '28px',
    height: '28px',
    borderRadius: '7px',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    border: '1px solid var(--border-color)',
    color: 'var(--text-secondary)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    flexShrink: 0,
  };

  return (
    <div
      className="page-container"
      onClickCapture={(e) => {
        if (!isConnected) {
          e.stopPropagation();
          e.preventDefault();
          if (onAttemptChange) onAttemptChange();
        }
      }}
      style={{
        opacity: isConnected ? 1 : 0.72,
        transition: 'opacity var(--transition-smooth)',
      }}
    >
      <div className="page-header">
        <h2 className="page-title">Performance</h2>
        <p className="page-subtitle">
          Tune DPI stages, indicator colors, polling rate, lift-off distance, and sensor calibration.
        </p>
      </div>

      {/* 1. Multi-Stage DPI Deck */}
      <div className="double-bezel">
        <div className="double-bezel-inner" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
                DPI Stages
              </span>
              <select
                value={totalStages}
                onChange={(e) => setTotalStages(Number(e.target.value))}
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-secondary)',
                  padding: '4px 10px',
                  borderRadius: '7px',
                  fontSize: '11.5px',
                  fontWeight: 500,
                  outline: 'none',
                  cursor: 'pointer',
                }}
              >
                {[2, 3, 4, 5, 6, 7].map((n) => (
                  <option key={n} value={n} style={{ background: '#121217', color: '#F4F4F6' }}>
                    {n} stages
                  </option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
              <span style={{ fontSize: '11px', fontWeight: 500, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                Active · S{activeStageIdx + 1}
              </span>
              <span className="tabular-nums" style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.03em' }}>
                {currentActiveStage.dpi.toLocaleString()}
                <span style={{ fontSize: '11.5px', fontWeight: 500, color: 'var(--accent-teal)', marginLeft: '5px' }}>DPI</span>
              </span>
            </div>
          </div>

          {/* Stage Cards Strip */}
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${totalStages}, 1fr)`, gap: '8px' }}>
            {stages.slice(0, totalStages).map((stg, idx) => {
              const isActive = activeStageIdx === idx;
              const isEditing = selectedEditIdx === idx;

              return (
                <button
                  type="button"
                  key={idx}
                  onClick={() => selectStage(idx, stg)}
                  style={{
                    position: 'relative',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '13px 8px',
                    borderRadius: '11px',
                    backgroundColor: isActive
                      ? 'rgba(255, 255, 255, 0.07)'
                      : isEditing
                      ? 'rgba(255, 255, 255, 0.04)'
                      : 'rgba(255, 255, 255, 0.015)',
                    border: isActive
                      ? '1px solid var(--border-accent)'
                      : isEditing
                      ? '1px solid var(--border-strong)'
                      : '1px solid var(--border-subtle)',
                    color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    overflow: 'hidden',
                  }}
                >
                  {isActive && (
                    <span
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: '14px',
                        right: '14px',
                        height: '2px',
                        borderRadius: '0 0 2px 2px',
                        backgroundColor: 'var(--accent-teal)',
                      }}
                    />
                  )}
                  <span
                    style={{
                      fontSize: '10px',
                      fontWeight: 600,
                      letterSpacing: '0.07em',
                      textTransform: 'uppercase',
                      color: isActive ? 'var(--accent-teal)' : 'var(--text-muted)',
                    }}
                  >
                    S{idx + 1}
                  </span>
                  <span className="tabular-nums" style={{ fontSize: '14.5px', fontWeight: isActive ? 700 : 600, letterSpacing: '-0.02em' }}>
                    {stg.dpi}
                  </span>
                  <span
                    style={{
                      width: '7px',
                      height: '7px',
                      borderRadius: '50%',
                      backgroundColor: stg.color,
                      boxShadow: `0 0 6px ${stg.color}66`,
                      border: '1px solid rgba(255, 255, 255, 0.2)',
                    }}
                  />
                </button>
              );
            })}
          </div>

          {/* Precision Scrub Rail */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '12px', fontWeight: 500, color: 'var(--text-secondary)' }}>
                Fine tune Stage {selectedEditIdx + 1}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <button
                  type="button"
                  aria-label="Decrease DPI by 50"
                  onClick={() => updateStageDpi(currentEditStage.dpi - DPI_STEP)}
                  style={stepBtnStyle}
                >
                  <Minus size={12} />
                </button>
                <span
                  className="tabular-nums"
                  style={{
                    minWidth: '72px',
                    textAlign: 'center',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    color: 'var(--text-primary)',
                    backgroundColor: 'rgba(255, 255, 255, 0.04)',
                    border: '1px solid var(--border-color)',
                    padding: '5px 8px',
                    borderRadius: '7px',
                  }}
                >
                  {currentEditStage.dpi}
                </span>
                <button
                  type="button"
                  aria-label="Increase DPI by 50"
                  onClick={() => updateStageDpi(currentEditStage.dpi + DPI_STEP)}
                  style={stepBtnStyle}
                >
                  <Plus size={12} />
                </button>
              </div>
            </div>

            <div style={{ position: 'relative', width: '100%', padding: '4px 0' }}>
              <input
                type="range"
                className="precision-slider"
                min={DPI_MIN}
                max={DPI_MAX}
                step={DPI_STEP}
                value={currentEditStage.dpi}
                style={{ '--slider-progress': `${dpiProgress}%` }}
                onChange={(e) => updateStageDpi(Number(e.target.value))}
              />

              {/* Stage Notch Markers */}
              <div style={{ position: 'relative', width: '100%', height: '10px', marginTop: '7px' }}>
                {stages.slice(0, totalStages).map((stg, idx) => {
                  const posPercent = ((stg.dpi - DPI_MIN) / (DPI_MAX - DPI_MIN)) * 100;
                  const isCurrent = selectedEditIdx === idx;
                  return (
                    <button
                      type="button"
                      key={idx}
                      onClick={() => selectStage(idx, stg)}
                      aria-label={`Select Stage ${idx + 1}: ${stg.dpi} DPI`}
                      title={`Stage ${idx + 1}: ${stg.dpi} DPI`}
                      style={{
                        position: 'absolute',
                        left: `${posPercent}%`,
                        top: '50%',
                        transform: 'translate(-50%, -50%)',
                        width: isCurrent ? '9px' : '5px',
                        height: isCurrent ? '9px' : '5px',
                        padding: 0,
                        border: 'none',
                        borderRadius: '50%',
                        backgroundColor: isCurrent ? 'var(--accent-teal)' : 'rgba(255, 255, 255, 0.28)',
                        cursor: 'pointer',
                      }}
                    />
                  );
                })}
              </div>

              <div className="tabular-nums" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '2px' }}>
                <span>400</span>
                <span>6,000</span>
                <span>12,000 DPI</span>
              </div>
            </div>
          </div>

          {/* Stage LED Color Customizer */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
              padding: '11px 14px',
              borderRadius: '10px',
              backgroundColor: 'rgba(0, 0, 0, 0.22)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div
                style={{
                  width: '14px',
                  height: '14px',
                  borderRadius: '50%',
                  backgroundColor: currentEditStage.color,
                  boxShadow: `0 0 8px ${currentEditStage.color}88`,
                  border: '1.5px solid rgba(255, 255, 255, 0.45)',
                  flexShrink: 0,
                }}
              />
              <div>
                <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-primary)', display: 'block' }}>
                  Stage {selectedEditIdx + 1} LED Color
                </span>
                <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  Scroll wheel indicator color for this stage
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
              {COLOR_SWATCHES.map((swatch) => {
                const isCurrent = currentEditStage.color.toUpperCase() === swatch.hex.toUpperCase();
                return (
                  <button
                    type="button"
                    key={swatch.hex}
                    title={swatch.name}
                    aria-label={swatch.name}
                    onClick={() => updateStageColor(swatch.hex)}
                    style={{
                      width: '20px',
                      height: '20px',
                      borderRadius: '50%',
                      backgroundColor: swatch.hex,
                      border: isCurrent ? '2px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.16)',
                      boxShadow: isCurrent ? `0 0 0 2px rgba(255, 255, 255, 0.18)` : 'none',
                      cursor: 'pointer',
                      transform: isCurrent ? 'scale(1.12)' : 'scale(1)',
                    }}
                  />
                );
              })}

              <label
                style={{
                  position: 'relative',
                  display: 'inline-flex',
                  alignItems: 'center',
                  backgroundColor: 'rgba(255, 255, 255, 0.04)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '7px',
                  padding: '4px 9px',
                  fontSize: '11px',
                  fontWeight: 500,
                  color: 'var(--text-secondary)',
                  cursor: 'pointer',
                  marginLeft: '4px',
                }}
              >
                <span>Custom</span>
                <input
                  type="color"
                  value={currentEditStage.color}
                  onChange={(e) => updateStageColor(e.target.value)}
                  style={{ position: 'absolute', opacity: 0, inset: 0, width: '100%', height: '100%', cursor: 'pointer' }}
                />
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Polling Rate & LOD */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
        <div className="double-bezel">
          <div className="double-bezel-inner" style={{ display: 'flex', flexDirection: 'column', gap: '14px', height: '100%', justifyContent: 'space-between' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  Polling Rate
                </h3>
                {isBT && (
                  <span style={{ fontSize: '10.5px', fontWeight: 500, color: 'var(--text-muted)', backgroundColor: 'rgba(255, 255, 255, 0.04)', border: '1px solid var(--border-color)', padding: '2px 7px', borderRadius: '999px' }}>
                    250 Hz max on BLE
                  </span>
                )}
              </div>
              <p style={{ margin: '3px 0 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                Positional report frequency per second
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px', backgroundColor: 'rgba(0, 0, 0, 0.28)', padding: '4px', borderRadius: '10px', border: '1px solid var(--border-subtle)' }}>
              {pollingRates.map((p) => {
                const isDisabled = isBT && p.disabledInBT;
                const isSelected = polling === p.val;
                return (
                  <button
                    type="button"
                    key={p.val}
                    disabled={isDisabled}
                    onClick={() => {
                      if (!isDisabled) {
                        setPolling(p.val);
                        if (onUpdatePollingRate) {
                          onUpdatePollingRate(p.val);
                        } else if (onUpdateDpi) {
                          triggerUpdate({ polling_rate: p.val });
                        }
                      }
                    }}
                    className="tabular-nums"
                    style={{
                      padding: '8px 0',
                      borderRadius: '7px',
                      border: 'none',
                      backgroundColor: isSelected ? 'var(--bg-active-mono)' : 'transparent',
                      color: isSelected ? 'var(--text-inverse)' : isDisabled ? 'var(--text-muted)' : 'var(--text-secondary)',
                      fontWeight: isSelected ? 600 : 500,
                      fontSize: '11.5px',
                      opacity: isDisabled ? 0.35 : 1,
                      cursor: isDisabled ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="double-bezel">
          <div className="double-bezel-inner" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '14px', height: '100%' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                Lift-Off Distance
              </h3>
              <p style={{ margin: '3px 0 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                Tracking cutoff height when lifted
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '4px', backgroundColor: 'rgba(0, 0, 0, 0.28)', padding: '4px', borderRadius: '10px', border: '1px solid var(--border-subtle)' }}>
              {[
                { label: 'Low · 1 mm', val: 1 },
                { label: 'High · 2 mm', val: 2 },
              ].map((item) => {
                const isSelected = lod === item.val;
                return (
                  <button
                    type="button"
                    key={item.val}
                    onClick={() => {
                      setLod(item.val);
                      triggerUpdate({ lod: item.val });
                      if (onSendCommand) onSendCommand(5, 1, [item.val]);
                    }}
                    style={{
                      padding: '8px 0',
                      borderRadius: '7px',
                      border: 'none',
                      backgroundColor: isSelected ? 'var(--bg-active-mono)' : 'transparent',
                      color: isSelected ? 'var(--text-inverse)' : 'var(--text-secondary)',
                      cursor: 'pointer',
                      fontSize: '12px',
                      fontWeight: isSelected ? 600 : 500,
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Sleep Timer & Sensor Calibration */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
        <div className="double-bezel">
          <div className="double-bezel-inner" style={{ display: 'flex', flexDirection: 'column', gap: '14px', height: '100%', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  Sleep Timer
                </h3>
                <p style={{ margin: '3px 0 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Idle delay before entering power save
                </p>
              </div>
              <span className="tabular-nums" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--accent-teal)' }}>
                {sleepTimer} {sleepTimer === 1 ? 'min' : 'mins'}
              </span>
            </div>

            <div>
              <input
                type="range"
                className="precision-slider"
                min="1"
                max="10"
                step="1"
                value={sleepTimer}
                style={{ '--slider-progress': `${sleepProgress}%` }}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setSleepTimer(val);
                  triggerUpdate({ sleep_timer: val });
                  if (onSendCommand) {
                    clearTimeout(sleepTimerTimer.current);
                    sleepTimerTimer.current = setTimeout(() => onSendCommand(7, 1, [val, 1, 1]), 250);
                  }
                }}
              />
              <div className="tabular-nums" style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10.5px', color: 'var(--text-muted)', marginTop: '6px' }}>
                <span>1 min</span>
                <span>5 mins</span>
                <span>10 mins</span>
              </div>
            </div>
          </div>
        </div>

        <div className="double-bezel">
          <div className="double-bezel-inner" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                Sensor Calibration
              </h3>
              <p style={{ margin: '3px 0 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                Signal smoothing and path alignment
              </p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {[
                { label: 'Angle Snap', state: angleSnap, setter: setAngleSnap, key: 'angle_snap' },
                { label: 'Motion Sync', state: motionSync, setter: setMotionSync, key: 'motion_sync' },
                { label: 'Ripple Control', state: rippleControl, setter: setRippleControl, key: 'ripple_control' },
              ].map((flag) => (
                <label
                  key={flag.key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    padding: '6px 10px',
                    borderRadius: '8px',
                    backgroundColor: 'rgba(255, 255, 255, 0.02)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <span style={{ fontSize: '12.5px', fontWeight: 500, color: flag.state ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                    {flag.label}
                  </span>
                  <span style={{ position: 'relative', display: 'inline-block', width: '34px', height: '18px', flexShrink: 0 }}>
                    <input
                      type="checkbox"
                      checked={flag.state}
                      onChange={(e) => updateSensorFlag(flag.setter, flag.key, e.target.checked)}
                      style={{ opacity: 0, width: 0, height: 0, position: 'absolute' }}
                    />
                    <span
                      style={{
                        position: 'absolute',
                        inset: 0,
                        backgroundColor: flag.state ? 'var(--accent-teal)' : 'rgba(255, 255, 255, 0.12)',
                        borderRadius: '999px',
                        transition: 'background-color 0.18s var(--ease-spring)',
                      }}
                    >
                      <span
                        style={{
                          position: 'absolute',
                          width: '12px',
                          height: '12px',
                          top: '3px',
                          left: flag.state ? '19px' : '3px',
                          borderRadius: '50%',
                          backgroundColor: flag.state ? '#09090B' : '#F4F4F6',
                          transition: 'left 0.18s var(--ease-spring)',
                        }}
                      />
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
