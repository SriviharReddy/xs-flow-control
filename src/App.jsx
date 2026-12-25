import React, { useState, useEffect, useCallback, useRef } from 'react';
import TitleBar from './components/TitleBar';
import Header from './components/Header';
import MouseBlueprint from './components/MouseBlueprint';
import ActionDrawer from './components/ActionDrawer';
import PointAndScroll from './components/PointAndScroll';
import Profiles from './components/Profiles';
import AppSettings from './components/AppSettings';
import DisconnectedBanner from './components/DisconnectedBanner';
import Toast from './components/Toast';
import { hidService } from './services/hidService';
import './styles/theme.css';

const DPI_STORAGE_KEY = 'xsflow_dpi_config';

const DEFAULT_DPI_STAGES = [
  { level: 1, dpi: 800, color: '#FF4444', enabled: true },
  { level: 2, dpi: 1600, color: '#00E5A3', enabled: true },
  { level: 3, dpi: 2000, color: '#FFB020', enabled: true },
  { level: 4, dpi: 2400, color: '#FFE040', enabled: true },
  { level: 5, dpi: 3200, color: '#38BDF8', enabled: true },
  { level: 6, dpi: 6400, color: '#E879F9', enabled: true },
  { level: 7, dpi: 8000, color: '#F8FAFC', enabled: true },
];

const loadSavedDpiConfig = () => {
  try {
    const raw = window.localStorage.getItem(DPI_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.stages)) {
        return {
          stages: parsed.stages,
          totalStages: typeof parsed.totalStages === 'number' ? parsed.totalStages : 7,
          activeStageIdx: typeof parsed.activeStageIdx === 'number' ? parsed.activeStageIdx : 1,
          selectedEditIdx: typeof parsed.selectedEditIdx === 'number' ? parsed.selectedEditIdx : 1,
        };
      }
    }
  } catch (_) {}
  return {
    stages: DEFAULT_DPI_STAGES,
    totalStages: 7,
    activeStageIdx: 1,
    selectedEditIdx: 1,
  };
};

export default function App() {
  const [activeTab, setActiveTab] = useState('buttons');
  const [selectedButton, setSelectedButton] = useState('button1');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Centralized & Persisted DPI Configuration
  const [dpiConfig, setDpiConfig] = useState(loadSavedDpiConfig);
  const stagesRef = useRef(dpiConfig.stages);

  const [status, setStatus] = useState(() => {
    const initial = hidService.getDeviceStatus();
    const currentDpi = dpiConfig.stages[dpiConfig.activeStageIdx]?.dpi || 1600;
    return {
      ...initial,
      current_dpi: currentDpi,
      current_level: dpiConfig.activeStageIdx,
    };
  });

  const triggerDisconnectedNotice = () => {
    setToastMessage('⚠️ Mouse Not Connected — Please connect the mouse to apply settings.');
  };

  const closeToast = useCallback(() => setToastMessage(null), []);

  const canConfigure = Boolean(status.connected);

  const [config, setConfig] = useState({
    close_to_tray: true,
    start_on_boot: false,
  });

  // Sync DPI stages to hidService so incoming telemetry resolves real DPI numbers
  useEffect(() => {
    stagesRef.current = dpiConfig.stages;
    hidService.setDpiStages(dpiConfig.stages, dpiConfig.activeStageIdx);
  }, [dpiConfig.stages, dpiConfig.activeStageIdx]);

  // Handle updates to DPI stages & persist to localStorage
  const handleDpiConfigChange = useCallback((partial) => {
    setDpiConfig((prev) => {
      const next = { ...prev, ...partial };
      stagesRef.current = next.stages;
      try {
        window.localStorage.setItem(DPI_STORAGE_KEY, JSON.stringify(next));
      } catch (_) {}

      const activeDpi = next.stages[next.activeStageIdx]?.dpi || 1600;
      hidService.setDpiStages(next.stages, next.activeStageIdx);

      setStatus((prevStatus) => {
        const updated = {
          ...prevStatus,
          current_level: next.activeStageIdx,
          current_dpi: activeDpi,
        };
        if (typeof window !== 'undefined' && window.electronAPI?.updateTrayStatus) {
          window.electronAPI.updateTrayStatus(updated);
        }
        return updated;
      });

      return next;
    });
  }, []);

  // Load persisted app preferences from Electron main process
  useEffect(() => {
    if (typeof window !== 'undefined' && window.electronAPI?.getConfig) {
      window.electronAPI
        .getConfig()
        .then((cfg) => {
          if (cfg && typeof cfg === 'object') {
            setConfig((prev) => ({ ...prev, ...cfg }));
          }
        })
        .catch((err) => console.warn('[Config] Failed to load config:', err));
    }
  }, []);

  const [buttons, setButtons] = useState({
    button1: { name: 'Left Click', code: [16, 1, 0] },
    button2: { name: 'Right Click', code: [16, 2, 0] },
    button3: { name: 'Middle Click', code: [16, 4, 0] },
    button4: { name: 'Mode Switch', code: [96, 1, 0] },
    button5: { name: 'DPI Cycle', code: [64, 1, 0] },
    button6: { name: 'Forward', code: [16, 16, 0] },
    button7: { name: 'Backward', code: [16, 8, 0] },
    button8: { name: 'Tilt Left', code: [16, 32, 0] },
    button9: { name: 'Tilt Right', code: [16, 64, 0] },
    button10: { name: 'Bottom Mode', code: [96, 1, 0] },
  });

  // Initialize WebHID service and subscribe to telemetry updates once
  useEffect(() => {
    const unsubscribe = hidService.subscribe((updatedStatus) => {
      setStatus((prev) => {
        const activeLevel = typeof updatedStatus.current_level === 'number'
          ? updatedStatus.current_level
          : prev.current_level;
        const resolvedDpi = stagesRef.current[activeLevel]?.dpi || updatedStatus.current_dpi || prev.current_dpi;

        const nextStatus = {
          ...prev,
          ...updatedStatus,
          current_dpi: resolvedDpi,
        };

        if (typeof window !== 'undefined' && window.electronAPI?.updateTrayStatus) {
          window.electronAPI.updateTrayStatus(nextStatus);
        }
        return nextStatus;
      });
    });

    hidService.init().catch((err) => {
      console.warn('[WebHID] init failed:', err);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const handleSelectButton = (id) => {
    setSelectedButton(id);
    setIsDrawerOpen(true);
  };

  const ensureConfigurable = () => {
    if (!status.connected) {
      triggerDisconnectedNotice();
      return false;
    }
    return true;
  };

  const handleSendCommand = async (cmdId, actionId, data) => {
    if (!ensureConfigurable()) return false;
    try {
      await hidService.sendCommand(cmdId, actionId, data);
      return true;
    } catch (err) {
      console.warn(`[WebHID] command ${cmdId}/${actionId} failed:`, err);
      setToastMessage(`⚠️ Failed to apply setting — ${err.message || err}`);
      return false;
    }
  };

  const BUTTON_SLOT_ORDER = ['button1', 'button2', 'button3', 'button4', 'button5', 'button6', 'button7', 'button8', 'button9'];

  const handleAssignAction = async (buttonId, action) => {
    const next = { ...buttons, [buttonId]: { name: action.label, code: action.code } };
    if (!ensureConfigurable()) return;

    const slotCode = (id) => next[id]?.code || [255, 255, 255];
    const first = BUTTON_SLOT_ORDER.flatMap((id) => slotCode(id));
    const second = slotCode('button10');

    // cmd 1, actionId 2: hardware slots 0-8 (buttons 1-9)
    const ok = await handleSendCommand(1, 2, first);
    if (!ok) return;
    // cmd 1, actionId 18: hardware slots 9+ (button 10)
    const ok2 = await handleSendCommand(1, 18, second);
    if (!ok2) return;
    setButtons(next);
  };

  const POLLING_RATE_CODES = { 125: 8, 250: 4, 500: 2, 1000: 1 };

  const handleUpdatePollingRate = async (rate) => {
    if (!(await handleSendCommand(4, 1, [POLLING_RATE_CODES[rate]]))) return false;
    setStatus((prev) => {
      const next = { ...prev, polling_rate: rate };
      if (typeof window !== 'undefined' && window.electronAPI?.updateTrayStatus) {
        window.electronAPI.updateTrayStatus(next);
      }
      return next;
    });
    return true;
  };

  const encodeDpi = (dpi, sensorType) => {
    const step = sensorType === 0x95 || sensorType === 0x50 ? 50 : 100;
    return Math.max(0, Math.floor(dpi / step) - 1) & 0xFFFF;
  };

  const handleUpdateDpi = async (newSettings) => {
    if (!ensureConfigurable()) return;
    setStatus((prev) => {
      const next = { ...prev, ...newSettings };
      if (typeof window !== 'undefined' && window.electronAPI?.updateTrayStatus) {
        window.electronAPI.updateTrayStatus(next);
      }
      return next;
    });
  };

  const handleSendDpiTable = async ({ stages, activeIdx, sensorType }) => {
    const mask = stages.reduce((acc, _s, i) => acc | (1 << i), 0);
    const encoded = stages.map((s) => encodeDpi(s.dpi, sensorType));
    const data = [activeIdx, mask & 0xFF];
    for (let i = 0; i < 8; i++) {
      const v = encoded[i] ?? encodeDpi(stages[stages.length - 1]?.dpi ?? 1600, sensorType);
      data.push(v & 0xFF, (v >> 8) & 0xFF);
    }

    const ok = await handleSendCommand(2, 2, data);
    if (!ok) return false;

    await new Promise((resolve) => setTimeout(resolve, 200));
    const ok2 = await handleSendCommand(2, 18, data);
    if (!ok2) return false;
    return handleSendLedColors(stages);
  };

  const handleSendLedColors = async (stages) => {
    const data = [];
    for (let i = 0; i < 8; i++) {
      const hex = (stages[i]?.color || '#ea5e56').replace('#', '');
      data.push(
        parseInt(hex.substring(0, 2), 16) || 0,
        parseInt(hex.substring(2, 4), 16) || 0,
        parseInt(hex.substring(4, 6), 16) || 0,
      );
    }
    return handleSendCommand(3, 1, data);
  };

  const getCurrentProfileSnapshot = () => ({
    buttons,
    dpiConfig,
    polling_rate: status.polling_rate,
    lod: status.lod,
    sleep_timer: status.sleep_timer,
    angle_snap: status.angle_snap,
    motion_sync: status.motion_sync,
    ripple_control: status.ripple_control,
  });

  const handleFlashHardware = async (profile) => {
    if (!ensureConfigurable()) return;

    const snap = profile?.snapshot;
    if (snap) {
      if (snap.buttons && typeof snap.buttons === 'object') {
        const slotCode = (id) => snap.buttons[id]?.code || [255, 255, 255];
        const first = BUTTON_SLOT_ORDER.flatMap((id) => slotCode(id));
        if (!(await handleSendCommand(1, 2, first))) return;
        if (!(await handleSendCommand(1, 18, slotCode('button10')))) return;
        setButtons(snap.buttons);
      }
      if (Array.isArray(snap.dpiConfig?.stages) && snap.dpiConfig.stages.length > 0) {
        const count = Math.max(1, Math.min(snap.dpiConfig.totalStages ?? snap.dpiConfig.stages.length, snap.dpiConfig.stages.length));
        const activeIdx = Math.max(0, Math.min(snap.dpiConfig.activeStageIdx ?? 1, count - 1));
        const ok = await handleSendDpiTable({
          stages: snap.dpiConfig.stages.slice(0, count),
          activeIdx,
          sensorType: status.sensor_type,
        });
        if (!ok) return;
        handleDpiConfigChange(snap.dpiConfig);
      }
      if (typeof snap.polling_rate === 'number') {
        const clamped = status.connection_mode === 'BT' ? Math.min(snap.polling_rate, 250) : snap.polling_rate;
        if (POLLING_RATE_CODES[clamped]) {
          if (!(await handleUpdatePollingRate(clamped))) return;
        }
      }
      const statusUpdates = {};
      if (typeof snap.lod === 'number') {
        if (!(await handleSendCommand(5, 1, [snap.lod]))) return;
        statusUpdates.lod = snap.lod;
      }
      if (typeof snap.sleep_timer === 'number') {
        if (!(await handleSendCommand(7, 1, [snap.sleep_timer, 1, 1]))) return;
        statusUpdates.sleep_timer = snap.sleep_timer;
      }
      if (
        typeof snap.angle_snap === 'boolean' ||
        typeof snap.motion_sync === 'boolean' ||
        typeof snap.ripple_control === 'boolean'
      ) {
        const nextFlags = {
          angle_snap: snap.angle_snap ?? status.angle_snap,
          motion_sync: snap.motion_sync ?? status.motion_sync,
          ripple_control: snap.ripple_control ?? status.ripple_control,
        };
        if (!(await handleSendCommand(8, 1, [
          nextFlags.angle_snap ? 1 : 0,
          nextFlags.motion_sync ? 1 : 0,
          nextFlags.ripple_control ? 1 : 0,
        ]))) return;
        Object.assign(statusUpdates, nextFlags);
      }
      if (Object.keys(statusUpdates).length > 0) {
        setStatus((prev) => ({ ...prev, ...statusUpdates }));
      }
    }

    const ok = await handleSendCommand(15, 1, [255]);
    if (!ok) return;
    setToastMessage(`✅ Profile "${profile.name}" flashed to mouse EEPROM.`);
  };

  return (
    <div className="app-root">
      {/* Custom Windows 11 TitleBar */}
      <TitleBar status={status} />

      <div className="app-shell">
        {/* Left Navigation Sidebar */}
        <Header status={status} activeTab={activeTab} setActiveTab={setActiveTab} />

        {/* Main Content Stage with Permanent View Mounting */}
        <main className="main-stage">
          {!status.connected && (
            <DisconnectedBanner onReconnect={() => hidService.connectDevice()} />
          )}

          {/* View 1: Buttons */}
          <div
            style={{
              display: activeTab === 'buttons' ? 'flex' : 'none',
              flex: 1,
              position: 'relative',
              width: '100%',
              height: '100%',
            }}
          >
            <MouseBlueprint
              buttons={buttons}
              selectedButton={selectedButton}
              onSelectButton={handleSelectButton}
            />
            <ActionDrawer
              isOpen={isDrawerOpen}
              onClose={() => setIsDrawerOpen(false)}
              selectedButton={selectedButton}
              buttons={buttons}
              onAssignAction={handleAssignAction}
              isConnected={status.connected}
              onAttemptChange={triggerDisconnectedNotice}
            />
          </div>

          {/* View 2: Performance (DPI and Scroll) */}
          <div
            style={{
              display: activeTab === 'point-and-scroll' ? 'block' : 'none',
            }}
          >
            <PointAndScroll
              dpiSettings={status}
              dpiConfig={dpiConfig}
              onDpiConfigChange={handleDpiConfigChange}
              onUpdateDpi={handleUpdateDpi}
              onUpdatePollingRate={handleUpdatePollingRate}
              onSendDpiTable={handleSendDpiTable}
              onSendLedColors={handleSendLedColors}
              onSendCommand={handleSendCommand}
              isConnected={status.connected}
              onAttemptChange={triggerDisconnectedNotice}
            />
          </div>

          {/* View 3: Profiles */}
          <div
            style={{
              display: activeTab === 'profiles' ? 'block' : 'none',
            }}
          >
            <Profiles
              onFlashHardware={handleFlashHardware}
              getCurrentSnapshot={getCurrentProfileSnapshot}
              isConnected={status.connected}
              onAttemptChange={triggerDisconnectedNotice}
            />
          </div>

          {/* View 4: App Settings */}
          <div
            style={{
              display: activeTab === 'settings' ? 'block' : 'none',
            }}
          >
            <AppSettings
              config={config}
              onUpdateConfig={(newCfg) => {
                setConfig(newCfg);
                if (typeof window !== 'undefined' && window.electronAPI?.setConfig) {
                  window.electronAPI.setConfig(newCfg).catch((err) => {
                    console.warn('[Electron IPC] setConfig failed:', err);
                    setToastMessage(`⚠️ Failed to save settings — ${err}`);
                  });
                }
              }}
            />
          </div>
        </main>

        {toastMessage && (
          <Toast key={toastMessage} message={toastMessage} onClose={closeToast} />
        )}
      </div>
    </div>
  );
}
