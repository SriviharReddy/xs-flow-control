import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import MouseBlueprint from './components/MouseBlueprint';
import ActionDrawer from './components/ActionDrawer';
import PointAndScroll from './components/PointAndScroll';
import Profiles from './components/Profiles';
import AppSettings from './components/AppSettings';
import DisconnectedBanner from './components/DisconnectedBanner';
import Toast from './components/Toast';
import './styles/theme.css';

const invokeTauri = async (cmd, args) => {
  try {
    if (window.__TAURI_INTERNALS__ || window.__TAURI__) {
      const { invoke } = await import('@tauri-apps/api/core');
      return await invoke(cmd, args);
    }
  } catch (err) {
    console.warn(`[Tauri IPC] ${cmd} call skipped in non-Tauri environment:`, err);
  }
  return null;
};

export default function App() {
  const [activeTab, setActiveTab] = useState('buttons');
  const [selectedButton, setSelectedButton] = useState('button1');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const [status, setStatus] = useState({
    connected: false,
    connection_mode: 'Disconnected',
    writable: false,
    has_battery: false,
    battery_level: 0,
    battery_status: 0,
    current_level: 1,
    current_dpi: 1600,
    polling_rate: 1000,
    lod: 1,
    sensor_name: 'Unknown',
    sleep_timer: 1,
    angle_snap: false,
    motion_sync: true,
    ripple_control: false,
  });

  const triggerDisconnectedNotice = () => {
    setToastMessage('⚠️ Mouse Not Connected — Please connect the mouse to apply settings.');
  };

  const triggerReadOnlyNotice = () => {
    setToastMessage('🔒 Bluetooth is read-only — connect via USB or the 2.4G dongle to change settings.');
  };

  const closeToast = React.useCallback(() => setToastMessage(null), []);

  const canConfigure = Boolean(status.connected && status.writable);

  const [config, setConfig] = useState({
    close_to_tray: true,
  });

  // Load persisted app preferences from the backend on startup.
  useEffect(() => {
    invokeTauri('get_app_config').then((cfg) => {
      if (cfg && typeof cfg.close_to_tray === 'boolean') setConfig(cfg);
    });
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

  useEffect(() => {
    let polling = false;
    let timer = null;
    const pollConnection = async () => {
      if (polling) return;
      polling = true;
      const res = await invokeTauri('get_device_status');
      if (res) setStatus(prev => ({ ...prev, ...res }));
      polling = false;
      timer = setTimeout(pollConnection, 2000);
    };
    pollConnection();
    return () => {
      clearTimeout(timer);
    };
  }, []);

  const handleSelectButton = (id) => {
    setSelectedButton(id);
    setIsDrawerOpen(true);
  };

  const handleAssignAction = async (buttonId, action) => {
    if (!canConfigure) {
      if (status.connected) triggerReadOnlyNotice();
      else triggerDisconnectedNotice();
      return;
    }
    setButtons(prev => ({
      ...prev,
      [buttonId]: { name: action.label, code: action.code }
    }));
        await invokeTauri('send_mouse_command', { cmdId: 2, actionId: 1, data: [...action.code] });
  };

  const POLLING_RATE_CODES = { 125: 0, 250: 1, 500: 2, 1000: 3 };

  const handleUpdatePollingRate = async (rate) => {
    if (!canConfigure) {
      if (status.connected) triggerReadOnlyNotice();
      else triggerDisconnectedNotice();
      return;
    }
    setStatus(prev => ({ ...prev, polling_rate: rate }));
    await invokeTauri('send_mouse_command', { cmdId: 4, actionId: 1, data: [POLLING_RATE_CODES[rate]] });
  };

  const handleUpdateDpi = async (newSettings) => {
    if (!canConfigure) {
      if (status.connected) triggerReadOnlyNotice();
      else triggerDisconnectedNotice();
      return;
    }
    setStatus(newSettings);
    const dpiLow = newSettings.current_dpi & 0xFF;
    const dpiHigh = (newSettings.current_dpi >> 8) & 0xFF;
    await invokeTauri('send_mouse_command', { cmdId: 1, actionId: 1, data: [dpiLow, dpiHigh, 3, newSettings.lod] });
  };

  const handleFlashHardware = async (profile) => {
    if (!canConfigure) {
      if (status.connected) triggerReadOnlyNotice();
      else triggerDisconnectedNotice();
      return;
    }
    await invokeTauri('send_mouse_command', { cmdId: 15, payload: [1, 255] });
    alert(`Flashing profile "${profile.name}" directly to mouse EEPROM hardware memory...`);
  };

  return (
    <div className="app-shell">
      {/* Logitech Options+ Style Left Sidebar */}
      <Header status={status} activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Main Content Stage */}
      <main className="main-stage">
        {status.connected && !status.writable && <DisconnectedBanner readOnly />}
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
              readOnly={!status.writable}
              onAttemptChange={status.connected ? triggerReadOnlyNotice : triggerDisconnectedNotice}
            />
          </div>
        )}

        {activeTab === 'point-and-scroll' && (
          <div style={{ padding: '32px 40px' }}>
            <PointAndScroll
              dpiSettings={status}
              onUpdateDpi={handleUpdateDpi}
              onUpdatePollingRate={handleUpdatePollingRate}
              isConnected={status.connected}
              readOnly={!status.writable}
              onAttemptChange={status.connected ? triggerReadOnlyNotice : triggerDisconnectedNotice}
            />
          </div>
        )}

        {activeTab === 'profiles' && (
          <div style={{ padding: '32px 40px' }}>
            <Profiles
              onFlashHardware={handleFlashHardware}
              isConnected={status.connected}
              readOnly={!status.writable}
              onAttemptChange={status.connected ? triggerReadOnlyNotice : triggerDisconnectedNotice}
            />
          </div>
        )}

        {activeTab === 'settings' && (
          <div style={{ padding: '32px 40px' }}>
            <AppSettings
              config={config}
              onUpdateConfig={(newCfg) => {
                if (!status.connected) {
                  triggerDisconnectedNotice();
                  return;
                }
                setConfig(newCfg);
                invokeTauri('update_app_config', { cfg: newCfg });
              }}
              isConnected={status.connected}
              onAttemptChange={triggerDisconnectedNotice}
            />
          </div>
        )}
      </main>

      {toastMessage && (
        <Toast key={toastMessage} message={toastMessage} onClose={closeToast} />
      )}
    </div>
  );
}
