import React, { useState, useEffect } from 'react';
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

export default function App() {
  const [activeTab, setActiveTab] = useState('buttons');
  const [selectedButton, setSelectedButton] = useState('button1');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const [status, setStatus] = useState(hidService.getDeviceStatus());

  const triggerDisconnectedNotice = () => {
    setToastMessage('⚠️ Mouse Not Connected — Please connect the mouse to apply settings.');
  };

  const closeToast = React.useCallback(() => setToastMessage(null), []);

  const canConfigure = Boolean(status.connected);

  const [config, setConfig] = useState({
    close_to_tray: true,
    start_on_boot: false,
  });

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
    button4: { name: 'Mode Switch', code: [48, 50, 2] },
    button5: { name: 'DPI Cycle', code: [64, 1, 0] },
    button6: { name: 'Forward', code: [16, 16, 0] },
    button7: { name: 'Backward', code: [16, 8, 0] },
    button8: { name: 'Tilt Left', code: [16, 32, 0] },
    button9: { name: 'Tilt Right', code: [16, 64, 0] },
    button10: { name: 'Bottom Mode', code: [48, 50, 2] },
  });

  // Initialize WebHID service and subscribe to telemetry updates
  useEffect(() => {
    const unsubscribe = hidService.subscribe((updatedStatus) => {
      setStatus(updatedStatus);
      if (typeof window !== 'undefined' && window.electronAPI?.updateTrayStatus) {
        window.electronAPI.updateTrayStatus(updatedStatus);
      }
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

  // Button configuration is written as a full map (like the vendor app):
  // cmd 1 with all button codes; 9 buttons per packet (actionId 2 for the
  // first packet, 18 for the second when > 9 buttons).
  const BUTTON_SLOT_ORDER = ['button1', 'button2', 'button3', 'button4', 'button5', 'button6', 'button7', 'button8', 'button9'];

  const handleAssignAction = async (buttonId, action) => {
    const next = { ...buttons, [buttonId]: { name: action.label, code: action.code } };
    if (!ensureConfigurable()) return;

    const slotCode = (id) => next[id]?.code || [255, 255, 255];
    const first = BUTTON_SLOT_ORDER.flatMap((id) => slotCode(id));
    const second = slotCode('button10');

    setButtons(next);
    // cmd 1, actionId 2: hardware slots 0-8 (buttons 1-9)
    const ok = await handleSendCommand(1, 2, first);
    if (!ok) return;
    // cmd 1, actionId 18: hardware slots 9+ (button 10)
    await handleSendCommand(1, 18, second);
  };

  const POLLING_RATE_CODES = { 125: 8, 250: 4, 500: 2, 1000: 1 };

  const handleUpdatePollingRate = async (rate) => {
    if (!(await handleSendCommand(4, 1, [POLLING_RATE_CODES[rate]]))) return;
    setStatus((prev) => ({ ...prev, polling_rate: rate }));
  };

  // DPI (cmd 2) expects the full stage table: [activeStage, stageMask,
  // 8 x (dpiLow, dpiHigh)] with dpi encoded as dpi/50-1 on PAW3395/PAW3311
  // sensors and dpi/100-1 otherwise (per vendor app).
  const encodeDpi = (dpi, sensorType) => {
    const step = sensorType === 0x95 || sensorType === 0x50 ? 50 : 100;
    return Math.max(0, Math.floor(dpi / step) - 1) & 0xFFFF;
  };

  const handleUpdateDpi = async (newSettings) => {
    if (!ensureConfigurable()) return;
    setStatus((prev) => ({ ...prev, ...newSettings }));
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
    if (!ok) return;
    await new Promise((resolve) => setTimeout(resolve, 200));
    await handleSendCommand(2, 18, data);
    await handleSendLedColors(stages);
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
    await handleSendCommand(3, 1, data);
  };

  const handleFlashHardware = async (profile) => {
    const ok = await handleSendCommand(15, 1, [255]);
    if (!ok) return;
    alert(`Flashing profile "${profile.name}" directly to mouse EEPROM hardware memory...`);
  };

  return (
    <div className="app-root">
      {/* Custom Windows 11 TitleBar */}
      <TitleBar status={status} />

      <div className="app-shell">
        {/* Logitech Options+ Style Left Sidebar */}
        <Header status={status} activeTab={activeTab} setActiveTab={setActiveTab} />

        {/* Main Content Stage */}
        <main className="main-stage">
          {!status.connected && <DisconnectedBanner />}
          {activeTab === 'buttons' && (
            <div style={{ flex: 1, position: 'relative', width: '100%', height: '100%' }}>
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
          )}

          {activeTab === 'point-and-scroll' && (
            <div style={{ padding: '32px 40px' }}>
              <PointAndScroll
                dpiSettings={status}
                onUpdateDpi={handleUpdateDpi}
                onUpdatePollingRate={handleUpdatePollingRate}
                onSendDpiTable={handleSendDpiTable}
                onSendLedColors={handleSendLedColors}
                onSendCommand={handleSendCommand}
                isConnected={status.connected}
                onAttemptChange={triggerDisconnectedNotice}
              />
            </div>
          )}

          {activeTab === 'profiles' && (
            <div style={{ padding: '32px 40px' }}>
              <Profiles
                onFlashHardware={handleFlashHardware}
                isConnected={status.connected}
                onAttemptChange={triggerDisconnectedNotice}
              />
            </div>
          )}

          {activeTab === 'settings' && (
            <div style={{ padding: '32px 40px' }}>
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
          )}
        </main>

        {toastMessage && (
          <Toast key={toastMessage} message={toastMessage} onClose={closeToast} />
        )}
      </div>
    </div>
  );
}
