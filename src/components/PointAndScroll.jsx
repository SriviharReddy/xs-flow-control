import React, { useState, useEffect } from 'react';

const DEFAULT_STAGES = [
  { level: 1, dpi: 800, color: '#FF0000', enabled: true },
  { level: 2, dpi: 1600, color: '#00FF00', enabled: true },
  { level: 3, dpi: 2000, color: '#FF9900', enabled: true },
  { level: 4, dpi: 2400, color: '#FFFF00', enabled: true },
  { level: 5, dpi: 3200, color: '#00FFFF', enabled: true },
  { level: 6, dpi: 6400, color: '#FF00FF', enabled: true },
  { level: 7, dpi: 8000, color: '#FFFFFF', enabled: true }
];

export default function PointAndScroll({ dpiSettings = {}, onUpdateDpi, onUpdatePollingRate, onSendDpiTable, onSendLedColors, onSendCommand, isConnected = true, readOnly = false, onAttemptChange }) {
  const isReadOnly = readOnly || Boolean(dpiSettings.connected && !dpiSettings.writable);
  const isBT = isReadOnly;
  const [totalStages, setTotalStages] = useState(7);
  const [activeStageIdx, setActiveStageIdx] = useState(1); // Stage 2 (1600 DPI)
  const [selectedEditIdx, setSelectedEditIdx] = useState(1);
  const [stages, setStages] = useState(DEFAULT_STAGES);

  const [polling, setPolling] = useState(dpiSettings.polling_rate || 1000);
  const [lod, setLod] = useState(dpiSettings.lod || 1);
  const [sleepTimer, setSleepTimer] = useState(dpiSettings.sleep_timer || 1);
  const [angleSnap, setAngleSnap] = useState(dpiSettings.angle_snap || false);
  const [motionSync, setMotionSync] = useState(dpiSettings.motion_sync ?? true);
  const [rippleControl, setRippleControl] = useState(dpiSettings.ripple_control || false);



  // Bluetooth mode guard: cap polling rate display at 250Hz max.
  // Clamped locally only — writes are blocked in BT mode anyway, so there is
  // no point issuing a device command (which also caused an update loop).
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
    if (isReadOnly) {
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

  // The device command takes the whole DPI stage table, so stage edits are
  // debounced to avoid flooding the mouse during slider drags.
  const dpiTableTimer = React.useRef(null);
  const sendDpiTableDebounced = (nextStages, activeIdx) => {
    if (!isReadOnly && onSendDpiTable) {
      clearTimeout(dpiTableTimer.current);
      dpiTableTimer.current = setTimeout(() => {
        onSendDpiTable({
          stages: nextStages.slice(0, totalStages),
          activeIdx,
          sensorType: dpiSettings.sensor_type,
        });
      }, 250);
    }
  };

  const updateStageDpi = (newDpi) => {
    setStages(prev => {
      const next = prev.map((s, idx) => idx === selectedEditIdx ? { ...s, dpi: newDpi } : s);
      sendDpiTableDebounced(next, activeStageIdx);
      return next;
    });
    triggerUpdate({ current_dpi: newDpi });
  };

  const sleepTimerTimer = React.useRef(null);

  const updateSensorFlag = (setter, key, checked) => {
    setter(checked);
    triggerUpdate({ [key]: checked });
    // cmd 8: [angleSnap, motionSync, rippleControl]
    if (!isReadOnly && onSendCommand) {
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
        padding: '8px',
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
        maxWidth: '850px',
        margin: '0 auto',
        opacity: isConnected ? 1 : 0.65
      }}
    >
      {/* Multi-Stage DPI Settings Card */}
      <div style={{
        backgroundColor: 'var(--card-bg)',
        borderRadius: 'var(--radius-card)',
        padding: '24px',
        border: '1px solid var(--border-color)'
      }}>
        {/* Top Header Row */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <div>
            <select
              value={totalStages}
              onChange={(e) => {
                const count = Number(e.target.value);
                setTotalStages(count);
                if (activeStageIdx >= count) setActiveStageIdx(count - 1);
                if (selectedEditIdx >= count) setSelectedEditIdx(count - 1);
              }}
              style={{
                backgroundColor: '#181818',
                border: '1px solid #333',
                color: '#FFF',
                padding: '6px 12px',
                borderRadius: '6px',
                fontSize: '13px',
                fontWeight: 600,
                outline: 'none',
                cursor: 'pointer'
              }}
            >
              {[1, 2, 3, 4, 5, 6, 7].map(n => (
                <option key={n} value={n}>Level {n}</option>
              ))}
            </select>
          </div>
          <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--accent-logi-teal)' }}>
            Stage {activeStageIdx + 1}: {currentActiveStage.dpi} DPI
          </div>
        </div>

        {/* Stage Cards Row */}
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${totalStages}, 1fr)`, gap: '10px', marginBottom: '24px' }}>
          {stages.slice(0, totalStages).map((stg, idx) => {
            const isActiveHardware = activeStageIdx === idx;
            const isEditing = selectedEditIdx === idx;

            return (
              <div key={idx} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
                {/* Active Radio Selector Indicator */}
                <label style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                  <span style={{ fontSize: '10px', fontWeight: 700, color: isActiveHardware ? 'var(--accent-logi-teal)' : '#666' }}>
                    {isActiveHardware ? 'Current DPI' : ''}
                  </span>
                  <input
                    type="radio"
                    name="activeStage"
                    checked={isActiveHardware}
                    onChange={() => {
                      setActiveStageIdx(idx);
                      setSelectedEditIdx(idx);
                      triggerUpdate({ current_dpi: stg.dpi });
                      if (!isReadOnly && onSendDpiTable) {
                        onSendDpiTable({ stages: stages.slice(0, totalStages), activeIdx: idx, sensorType: dpiSettings.sensor_type });
                      }
                    }}
                    style={{ accentColor: 'var(--accent-logi-teal)', cursor: 'pointer' }}
                  />
                </label>

                {/* Stage DPI Card Box */}
                <div
                  onClick={() => setSelectedEditIdx(idx)}
                  style={{
                    width: '100%',
                    padding: '12px 6px',
                    borderRadius: '8px',
                    backgroundColor: isEditing ? '#2A2A2A' : '#181818',
                    border: isActiveHardware
                      ? '2px solid var(--accent-logi-teal)'
                      : isEditing
                      ? '1px solid #555'
                      : '1px solid #2E2E2E',
                    textAlign: 'center',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ fontSize: '14px', fontWeight: 700, color: '#FFF' }}>
                    {stg.dpi}
                  </div>
                </div>

                {/* Color Swatch Button replaced by native input type="color" */}
                <input
                  type="color"
                  value={stg.color}
                  onChange={(e) => {
                    const color = e.target.value;
                    setStages(prev => prev.map((s, idx2) => idx2 === idx ? { ...s, color } : s));
                    if (!isReadOnly && onSendLedColors) {
                      onSendLedColors(stages.map((s, idx2) => idx2 === idx ? { ...s, color } : s));
                    }
                  }}
                  style={{
                    width: '100%',
                    height: '24px',
                    borderRadius: '4px',
                    border: '1px solid rgba(255,255,255,0.2)',
                    cursor: 'pointer',
                    backgroundColor: 'transparent'
                  }}
                  title="Click to change LED color"
                />
              </div>
            );
          })}
        </div>

        {/* Multi-Marker DPI Track Slider */}
        <div style={{ position: 'relative', padding: '10px 0' }}>
          <input
            type="range"
            min="400"
            max="12000"
            step="100"
            value={currentEditStage.dpi}
            onChange={(e) => updateStageDpi(Number(e.target.value))}
            style={{ width: '100%', accentColor: 'var(--accent-logi-teal)', cursor: 'pointer' }}
          />

          {/* Dots along track for enabled stages */}
          <div style={{ position: 'relative', height: '10px', marginTop: '6px' }}>
            {stages.slice(0, totalStages).map((stg, idx) => {
              const posPercent = ((stg.dpi - 400) / (12000 - 400)) * 100;
              return (
                <div
                  key={idx}
                  style={{
                    position: 'absolute',
                    left: `${posPercent}%`,
                    top: '0',
                    transform: 'translateX(-50%)',
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    backgroundColor: stg.color,
                    border: '1px solid #000'
                  }}
                  title={`Stage ${idx + 1}: ${stg.dpi} DPI`}
                />
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            <span>(Slow) 400</span>
            <span>6,000</span>
            <span>12,000 (Fast)</span>
          </div>
        </div>
      </div>

      {/* Report Rate (Polling Rate) Card */}
      <div style={{ backgroundColor: 'var(--card-bg)', borderRadius: 'var(--radius-card)', padding: '24px', border: '1px solid var(--border-color)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '15px', color: 'var(--text-primary)' }}>Report Rate (Polling Rate)</h3>
            <p style={{ margin: '4px 0 0 0', fontSize: '12.5px', color: 'var(--text-secondary)' }}>Frequency of position updates sent to PC per second</p>
          </div>
          {isBT && (
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#f39c12', backgroundColor: 'rgba(243, 156, 18, 0.15)', padding: '4px 10px', borderRadius: '12px' }}>
              🔒 Capped at 250Hz in Bluetooth
            </span>
          )}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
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
                      // Polling rate uses its own dedicated device command.
                      onUpdatePollingRate(p.val);
                    } else if (onUpdateDpi) {
                      triggerUpdate({ polling_rate: p.val });
                    }
                  }
                }}
                style={{
                  padding: '12px',
                  borderRadius: 'var(--radius-btn)',
                  border: '1px solid var(--border-color)',
                  backgroundColor: isSelected ? 'var(--accent-logi-teal)' : 'var(--bg-secondary)',
                  color: isSelected ? '#000000' : isDisabled ? 'var(--text-secondary)' : 'var(--text-primary)',
                  fontWeight: isSelected ? 700 : 600,
                  opacity: isDisabled ? 0.4 : 1,
                  cursor: isDisabled ? 'not-allowed' : 'pointer',
                  transition: 'all 0.15s ease'
                }}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Lift-Off Distance (LOD) Card */}
      <div style={{ backgroundColor: 'var(--card-bg)', borderRadius: 'var(--radius-card)', padding: '24px', border: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '15px', color: 'var(--text-primary)' }}>Lift-Off Distance (LOD)</h3>
          <p style={{ margin: '4px 0 0 0', fontSize: '12.5px', color: 'var(--text-secondary)' }}>Sensor tracking height cutoff distance</p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          {[
            { label: 'Low (1 mm)', val: 1 },
            { label: 'High (2 mm)', val: 2 },
          ].map((item) => (
            <button
              key={item.val}
              onClick={() => {
                if (isReadOnly) {
                  if (onAttemptChange) onAttemptChange();
                  return;
                }
                setLod(item.val);
                triggerUpdate({ lod: item.val });
                // cmd 5: lift-off distance
                if (onSendCommand) onSendCommand(5, 1, [item.val]);
              }}
              style={{
                padding: '8px 16px',
                borderRadius: 'var(--radius-btn)',
                border: '1px solid var(--border-color)',
                backgroundColor: lod === item.val ? 'var(--accent-logi-teal)' : 'var(--bg-secondary)',
                color: lod === item.val ? '#000000' : 'var(--text-primary)',
                cursor: 'pointer',
                fontWeight: lod === item.val ? 700 : 600
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Power Management Card */}
      <div style={{ backgroundColor: 'var(--card-bg)', borderRadius: 'var(--radius-card)', padding: '24px', border: '1px solid var(--border-color)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div>
            <h3 style={{ margin: 0, fontSize: '15px', color: 'var(--text-primary)' }}>Power Management</h3>
            <p style={{ margin: '4px 0 0 0', fontSize: '12.5px', color: 'var(--text-secondary)' }}>Idle duration before mouse enters low-power sleep mode</p>
          </div>
          <span style={{ fontSize: '15px', fontWeight: 'bold', color: 'var(--accent-logi-teal)' }}>
            {sleepTimer} {sleepTimer === 1 ? 'minute' : 'minutes'}
          </span>
        </div>
        <input
          type="range"
          min="1"
          max="10"
          step="1"
          value={sleepTimer}
          onChange={(e) => {
            const val = Number(e.target.value);
            setSleepTimer(val);
            triggerUpdate({ sleep_timer: val });
            // cmd 7: [sleepTime, moveWakeup, moveLighting]
            if (!isReadOnly && onSendCommand) {
              clearTimeout(sleepTimerTimer.current);
              sleepTimerTimer.current = setTimeout(() => onSendCommand(7, 1, [val, 1, 1]), 250);
            }
            triggerUpdate({ sleep_timer: val });
          }}
          style={{ width: '100%', accentColor: 'var(--accent-logi-teal)', cursor: 'pointer' }}
        />
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)', marginTop: '8px' }}>
          <span>1 minute</span>
          <span>5 minutes</span>
          <span>10 minutes</span>
        </div>
      </div>

      {/* Sensor Advanced Settings Card */}
      <div style={{ backgroundColor: 'var(--card-bg)', borderRadius: 'var(--radius-card)', padding: '24px', border: '1px solid var(--border-color)' }}>
        <h3 style={{ margin: '0 0 4px 0', fontSize: '15px', color: 'var(--text-primary)' }}>Sensor Advanced Settings</h3>
        <p style={{ margin: '0 0 16px 0', fontSize: '12.5px', color: 'var(--text-secondary)' }}>Fine-tune tracking enhancements and sensor signal processing</p>

        <div style={{ display: 'flex', gap: '24px', flexWrap: 'wrap' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', color: 'var(--text-primary)', fontSize: '13.5px', fontWeight: 500 }}>
            <input
              type="checkbox"
              checked={angleSnap}
              onChange={(e) => {
                const checked = e.target.checked;
                updateSensorFlag(setAngleSnap, 'angle_snap', checked);
              }}
              style={{ accentColor: 'var(--accent-logi-teal)', width: '16px', height: '16px', cursor: 'pointer' }}
            />
            Angle Snap
          </label>

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', color: 'var(--text-primary)', fontSize: '13.5px', fontWeight: 500 }}>
            <input
              type="checkbox"
              checked={motionSync}
              onChange={(e) => {
                const checked = e.target.checked;
                updateSensorFlag(setMotionSync, 'motion_sync', checked);
              }}
              style={{ accentColor: 'var(--accent-logi-teal)', width: '16px', height: '16px', cursor: 'pointer' }}
            />
            Motion Sync
          </label>

          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', color: 'var(--text-primary)', fontSize: '14px', fontWeight: 500 }}>
            <input
              type="checkbox"
              checked={rippleControl}
              onChange={(e) => {
                const checked = e.target.checked;
                updateSensorFlag(setRippleControl, 'ripple_control', checked);
              }}
              style={{ accentColor: 'var(--accent-logi-teal)', width: '16px', height: '16px', cursor: 'pointer' }}
            />
            Ripple Control
          </label>
        </div>
      </div>


    </div>
  );
}
