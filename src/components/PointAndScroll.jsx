import React, { useState, useEffect, useRef } from 'react';

const DEFAULT_STAGES = [
  { level: 1, dpi: 800, color: '#FF4444', enabled: true },
  { level: 2, dpi: 1600, color: '#00E5A3', enabled: true },
  { level: 3, dpi: 2000, color: '#FFB020', enabled: true },
  { level: 4, dpi: 2400, color: '#FFE040', enabled: true },
  { level: 5, dpi: 3200, color: '#38BDF8', enabled: true },
  { level: 6, dpi: 6400, color: '#E879F9', enabled: true },
  { level: 7, dpi: 8000, color: '#F8FAFC', enabled: true },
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

  // Sync state if device reports active DPI stage from telemetry
  // Skip briefly after a local click so an in-flight BLE report does not snap the UI back.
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

  const currentActiveStage = stages[activeStageIdx] || stages[0];
  const currentEditStage = stages[selectedEditIdx] || stages[0];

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

  const updateStageDpi = (newDpi) => {
    if (!isConnected) {
      if (onAttemptChange) onAttemptChange();
      return;
    }
    const nextStages = stages.map((s, idx) => (idx === selectedEditIdx ? { ...s, dpi: newDpi } : s));
    onDpiConfigChange?.({ stages: nextStages });
    sendDpiTableDebounced(nextStages, activeStageIdx);
    triggerUpdate({ current_dpi: newDpi });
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

  return (
    <div
      onClickCapture={(e) => {
        if (!isConnected) {
          e.stopPropagation();
          e.preventDefault();
          if (onAttemptChange) onAttemptChange();
        }
      }}
      style={{
        padding: '12px',
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
        maxWidth: '860px',
        margin: '0 auto',
        opacity: isConnected ? 1 : 0.65,
        transition: 'opacity var(--transition-smooth)',
      }}
    >
      {/* 1. Multi-Stage DPI Deck */}
      <div className="double-bezel">
        <div className="double-bezel-inner" style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
          {/* Deck Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.2px' }}>
                DPI Stages
              </span>
              <select
                value={totalStages}
                onChange={(e) => {
                  const count = Number(e.target.value);
                  setTotalStages(count);
                }}
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-secondary)',
                  padding: '4px 10px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontWeight: 600,
                  outline: 'none',
                  cursor: 'pointer',
                }}
              >
                {[2, 3, 4, 5, 6, 7].map((n) => (
                  <option key={n} value={n} style={{ background: '#121218', color: '#FFF' }}>
                    {n} Stages
                  </option>
                ))}
              </select>
            </div>

            {/* Prominent Active Readout */}
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                Stage {activeStageIdx + 1}
              </span>
              <span style={{ fontSize: '20px', fontWeight: 800, color: 'var(--accent-teal)', letterSpacing: '-0.5px' }}>
                {currentActiveStage.dpi.toLocaleString()} DPI
              </span>
            </div>
          </div>

          {/* Architectural Stage Pills Strip */}
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(${totalStages}, 1fr)`, gap: '10px' }}>
            {stages.slice(0, totalStages).map((stg, idx) => {
              const isActive = activeStageIdx === idx;
              const isEditing = selectedEditIdx === idx;

              return (
                <div
                  key={idx}
                  onClick={() => {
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
                  }}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '14px 8px',
                    borderRadius: '14px',
                    backgroundColor: isActive ? 'var(--accent-teal)' : isEditing ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.025)',
                    border: isActive
                      ? '1px solid var(--accent-teal)'
                      : isEditing
                      ? '1px solid rgba(255, 255, 255, 0.25)'
                      : '1px solid var(--border-color)',
                    color: isActive ? '#000000' : 'var(--text-primary)',
                    cursor: 'pointer',
                    boxShadow: isActive ? '0 0 20px var(--accent-teal-glow), 0 4px 12px rgba(0,0,0,0.4)' : 'none',
                    transition: 'all var(--transition-fast)',
                  }}
                >
                  <span
                    style={{
                      fontSize: '10.5px',
                      fontWeight: 700,
                      letterSpacing: '0.06em',
                      textTransform: 'uppercase',
                      color: isActive ? 'rgba(0, 0, 0, 0.7)' : 'var(--text-muted)',
                    }}
                  >
                    Stage {idx + 1}
                  </span>
                  <span style={{ fontSize: '15px', fontWeight: 800, margin: '6px 0', letterSpacing: '-0.3px' }}>
                    {stg.dpi}
                  </span>

                  {/* Micro LED Color Accent Dot */}
                  <div
                    style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      backgroundColor: stg.color,
                      border: isActive ? '1.5px solid #000000' : '1px solid rgba(255, 255, 255, 0.3)',
                      boxShadow: `0 0 6px ${stg.color}`,
                    }}
                  />
                </div>
              );
            })}
          </div>

          {/* Precision Scrub Rail */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Fine Adjust Stage {selectedEditIdx + 1}
              </span>
              <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)' }}>
                {currentEditStage.dpi} DPI
              </span>
            </div>

            <div style={{ position: 'relative', width: '100%', padding: '6px 0' }}>
              <input
                type="range"
                className="precision-slider"
                min="400"
                max="12000"
                step="50"
                value={currentEditStage.dpi}
                onChange={(e) => updateStageDpi(Number(e.target.value))}
              />

              {/* Stage Notch Markers */}
              <div style={{ position: 'relative', width: '100%', height: '8px', marginTop: '6px' }}>
                {stages.slice(0, totalStages).map((stg, idx) => {
                  const posPercent = ((stg.dpi - 400) / (12000 - 400)) * 100;
                  const isCurrent = selectedEditIdx === idx;
                  return (
                    <div
                      key={idx}
                      onClick={() => {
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
                      }}
                      style={{
                        position: 'absolute',
                        left: `${posPercent}%`,
                        top: 0,
                        transform: 'translateX(-50%)',
                        width: isCurrent ? '8px' : '5px',
                        height: isCurrent ? '8px' : '5px',
                        borderRadius: '50%',
                        backgroundColor: isCurrent ? 'var(--accent-teal)' : 'rgba(255, 255, 255, 0.35)',
                        boxShadow: isCurrent ? '0 0 8px var(--accent-teal-glow)' : 'none',
                        cursor: 'pointer',
                        transition: 'all var(--transition-fast)',
                      }}
                      title={`Stage ${idx + 1}: ${stg.dpi} DPI`}
                    />
                  );
                })}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                <span>400 (Slow)</span>
                <span>6,000</span>
                <span>12,000 (Fast)</span>
              </div>
            </div>
          </div>

          {/* Stage LED Color Customizer Row */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 16px',
              borderRadius: '12px',
              backgroundColor: 'rgba(0, 0, 0, 0.25)',
              border: '1px solid var(--border-color)',
              marginTop: '4px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '16px',
                  height: '16px',
                  borderRadius: '50%',
                  backgroundColor: currentEditStage.color,
                  boxShadow: `0 0 10px ${currentEditStage.color}`,
                  border: '1.5px solid rgba(255, 255, 255, 0.5)',
                  flexShrink: 0,
                }}
              />
              <div>
                <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', display: 'block' }}>
                  Stage {selectedEditIdx + 1} LED Color
                </span>
                <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                  Illumination color for this DPI stage on mouse scroll wheel
                </span>
              </div>
            </div>

            {/* Preset Color Swatches + Custom Picker */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {[
                { name: 'Red', hex: '#FF3B30' },
                { name: 'Teal', hex: '#00E5A3' },
                { name: 'Orange', hex: '#FF9500' },
                { name: 'Yellow', hex: '#FFCC00' },
                { name: 'Cyan', hex: '#38BDF8' },
                { name: 'Purple', hex: '#AF52DE' },
                { name: 'Magenta', hex: '#FF2D55' },
                { name: 'White', hex: '#F8FAFC' },
              ].map((swatch) => {
                const isCurrent = currentEditStage.color.toUpperCase() === swatch.hex.toUpperCase();
                return (
                  <button
                    key={swatch.hex}
                    title={swatch.name}
                    onClick={() => updateStageColor(swatch.hex)}
                    style={{
                      width: '22px',
                      height: '22px',
                      borderRadius: '50%',
                      backgroundColor: swatch.hex,
                      border: isCurrent ? '2px solid #FFFFFF' : '1px solid rgba(255, 255, 255, 0.2)',
                      boxShadow: isCurrent ? `0 0 12px ${swatch.hex}` : 'none',
                      cursor: 'pointer',
                      transform: isCurrent ? 'scale(1.18)' : 'scale(1)',
                    }}
                  />
                );
              })}

              {/* Custom Color Picker Input */}
              <label
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  backgroundColor: 'rgba(255, 255, 255, 0.06)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  padding: '4px 10px',
                  fontSize: '11.5px',
                  fontWeight: 600,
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
                  style={{
                    position: 'absolute',
                    opacity: 0,
                    width: '100%',
                    height: '100%',
                    left: 0,
                    top: 0,
                    cursor: 'pointer',
                  }}
                />
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Performance Bays Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '20px' }}>
        {/* Report Rate Bay */}
        <div className="double-bezel">
          <div className="double-bezel-inner" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3 style={{ margin: 0, fontSize: '14.5px', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Report Rate (Polling)
                </h3>
                {isBT && (
                  <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', backgroundColor: 'rgba(255, 255, 255, 0.05)', padding: '3px 8px', borderRadius: '10px' }}>
                    250Hz Max on BLE
                  </span>
                )}
              </div>
              <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                Frequency of positional updates per second
              </p>
            </div>

            {/* Segmented Aluminum Switch */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px', backgroundColor: 'rgba(0, 0, 0, 0.25)', padding: '4px', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
              {pollingRates.map((p) => {
                const isDisabled = isBT && p.disabledInBT;
                const isSelected = polling === p.val;
                return (
                  <button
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
                    style={{
                      padding: '8px 0',
                      borderRadius: '8px',
                      border: isSelected ? '1px solid var(--accent-teal)' : '1px solid transparent',
                      backgroundColor: isSelected ? 'var(--accent-teal)' : 'transparent',
                      color: isSelected ? '#000000' : isDisabled ? 'var(--text-muted)' : 'var(--text-secondary)',
                      fontWeight: isSelected ? 700 : 600,
                      fontSize: '12px',
                      opacity: isDisabled ? 0.35 : 1,
                      cursor: isDisabled ? 'not-allowed' : 'pointer',
                      boxShadow: isSelected ? '0 0 12px var(--accent-teal-glow)' : 'none',
                    }}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Lift-Off Distance (LOD) Bay */}
        <div className="double-bezel">
          <div className="double-bezel-inner" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '16px', height: '100%' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '14.5px', fontWeight: 700, color: 'var(--text-primary)' }}>
                Lift-Off Distance (LOD)
              </h3>
              <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                Sensor tracking cutoff height when raised
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px', backgroundColor: 'rgba(0, 0, 0, 0.25)', padding: '4px', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
              {[
                { label: 'Low (1 mm)', val: 1 },
                { label: 'High (2 mm)', val: 2 },
              ].map((item) => {
                const isSelected = lod === item.val;
                return (
                  <button
                    key={item.val}
                    onClick={() => {
                      setLod(item.val);
                      triggerUpdate({ lod: item.val });
                      if (onSendCommand) onSendCommand(5, 1, [item.val]);
                    }}
                    style={{
                      padding: '8px 0',
                      borderRadius: '8px',
                      border: isSelected ? '1px solid var(--accent-teal)' : '1px solid transparent',
                      backgroundColor: isSelected ? 'var(--accent-teal)' : 'transparent',
                      color: isSelected ? '#000000' : 'var(--text-secondary)',
                      cursor: 'pointer',
                      fontSize: '12.5px',
                      fontWeight: isSelected ? 700 : 600,
                      boxShadow: isSelected ? '0 0 12px var(--accent-teal-glow)' : 'none',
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

      {/* 3. Sleep Timer & Sensor Enhancements */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '20px' }}>
        {/* Power Management */}
        <div className="double-bezel">
          <div className="double-bezel-inner" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '14.5px', fontWeight: 700, color: 'var(--text-primary)' }}>
                  Power Management
                </h3>
                <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Sleep mode idle delay
                </p>
              </div>
              <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--accent-teal)' }}>
                {sleepTimer} {sleepTimer === 1 ? 'min' : 'mins'}
              </span>
            </div>

            <input
              type="range"
              className="precision-slider"
              min="1"
              max="10"
              step="1"
              value={sleepTimer}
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
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-muted)' }}>
              <span>1 min</span>
              <span>5 mins</span>
              <span>10 mins</span>
            </div>
          </div>
        </div>

        {/* Sensor Processing Flags */}
        <div className="double-bezel">
          <div className="double-bezel-inner" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div>
              <h3 style={{ margin: 0, fontSize: '14.5px', fontWeight: 700, color: 'var(--text-primary)' }}>
                Sensor Calibration
              </h3>
              <p style={{ margin: '4px 0 0 0', fontSize: '12px', color: 'var(--text-secondary)' }}>
                Digital signal smoothing and path alignment
              </p>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '4px' }}>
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
                    gap: '8px',
                    cursor: 'pointer',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    color: flag.state ? 'var(--text-primary)' : 'var(--text-muted)',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={flag.state}
                    onChange={(e) => updateSensorFlag(flag.setter, flag.key, e.target.checked)}
                    style={{
                      width: '16px',
                      height: '16px',
                      accentColor: 'var(--accent-teal)',
                      cursor: 'pointer',
                    }}
                  />
                  {flag.label}
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
