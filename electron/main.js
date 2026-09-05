import { app, BrowserWindow, session, ipcMain, Tray, Menu, nativeImage, shell } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Disable Chromium's internal HID blocklist so all vendor collections (including mouse top-level collections)
// are accessible via navigator.hid in the renderer process.
app.commandLine.appendSwitch('disable-hid-blocklist');

const MOUSE_VID = 0x04F3; // 1267 Amkette / PixArt vendor ID

let mainWindow = null;
let tray = null;
let isQuitting = false;

// Config file management in app userData directory
const getConfigPath = () => path.join(app.getPath('userData'), 'xs_flow_config.json');

const loadConfig = () => {
  try {
    const p = getConfigPath();
    if (fs.existsSync(p)) {
      return JSON.parse(fs.readFileSync(p, 'utf-8'));
    }
  } catch (err) {
    console.warn('[Config] Failed to load config, using defaults:', err);
  }
  return {
    close_to_tray: true,
    start_on_boot: false,
  };
};

let appConfig = loadConfig();

const saveConfig = (newCfg) => {
  try {
    appConfig = { ...appConfig, ...newCfg };
    fs.writeFileSync(getConfigPath(), JSON.stringify(appConfig, null, 2), 'utf-8');
    
    // Apply start on boot if requested
    if (typeof appConfig.start_on_boot === 'boolean') {
      app.setLoginItemSettings({
        openAtLogin: appConfig.start_on_boot,
        openAsHidden: Boolean(appConfig.close_to_tray),
      });
    }
    return true;
  } catch (err) {
    console.error('[Config] Failed to save config:', err);
    return false;
  }
};

// Enforce single application instance
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      if (!mainWindow.isVisible()) mainWindow.show();
      mainWindow.focus();
    }
  });
}

function getIconPath() {
  const localIco = path.join(__dirname, 'icon.ico');
  const localPng = path.join(__dirname, 'icon.png');
  const buildIco = path.join(__dirname, '../build/icon.ico');
  const buildPng = path.join(__dirname, '../build/icon.png');

  if (process.platform === 'win32') {
    if (fs.existsSync(localIco)) return localIco;
    if (fs.existsSync(buildIco)) return buildIco;
  }
  if (fs.existsSync(localPng)) return localPng;
  if (fs.existsSync(buildPng)) return buildPng;
  return localIco;
}

let lastKnownStatus = null;

function updateTrayTooltip(status) {
  lastKnownStatus = status || lastKnownStatus;
  if (!tray) return;

  let tooltip = 'XS Flow Control';
  let statusLabel = 'Disconnected';
  let detailsLabel = '';

  if (lastKnownStatus && lastKnownStatus.connected) {
    const mode = lastKnownStatus.connection_mode === 'BT'
      ? 'Bluetooth'
      : lastKnownStatus.connection_mode === '2.4G'
      ? '2.4G Wireless'
      : 'USB Cable';
    const battery = lastKnownStatus.has_battery
      ? `${lastKnownStatus.battery_level}%${lastKnownStatus.battery_status === 1 ? ' (⚡ Charging)' : ''}`
      : '--';
    const dpi = lastKnownStatus.current_dpi
      ? `${lastKnownStatus.current_dpi} DPI`
      : (typeof lastKnownStatus.current_level === 'number' ? `Stage ${lastKnownStatus.current_level + 1}` : '');

    statusLabel = `Online (${mode})`;
    detailsLabel = `⚡ ${battery}  |  🎯 ${dpi}`;
    tooltip = `XS Flow Control\nConnection: ${mode}\nBattery: ${battery}\nDPI: ${dpi}`;
  } else {
    tooltip = 'XS Flow Control\nStatus: Disconnected';
  }

  try {
    tray.setToolTip(tooltip);
  } catch (err) {
    console.warn('[Tray] setToolTip warning:', err);
  }

  const contextMenu = Menu.buildFromTemplate([
    {
      label: `XS Flow Control — ${statusLabel}`,
      enabled: false,
    },
    ...(detailsLabel ? [{ label: detailsLabel, enabled: false }] : []),
    { type: 'separator' },
    {
      label: 'Open XS Flow Control',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  try {
    tray.setContextMenu(contextMenu);
  } catch (err) {
    console.warn('[Tray] setContextMenu warning:', err);
  }
}

function createTray() {
  if (tray) return;
  const iconPath = getIconPath();
  const trayIcon = nativeImage.createFromPath(iconPath);
  tray = new Tray(trayIcon);
  updateTrayTooltip(lastKnownStatus);

  tray.on('double-click', () => {
    if (mainWindow) {
      if (mainWindow.isVisible()) {
        mainWindow.focus();
      } else {
        mainWindow.show();
        mainWindow.focus();
      }
    }
  });
}

function createWindow() {
  const iconPath = getIconPath();

  mainWindow = new BrowserWindow({
    width: 1120,
    height: 760,
    minWidth: 960,
    minHeight: 640,
    frame: false,
    backgroundColor: '#09090B',
    icon: iconPath,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  // Configure silent WebHID device selection & permissions
  const ses = session.defaultSession;

  ses.on('select-hid-device', (event, details, callback) => {
    event.preventDefault();
    // Prioritize device matching our target mouse VID (0x04F3)
    const mouse = details.deviceList.find((d) => d.vendorId === MOUSE_VID);
    if (mouse) {
      callback(mouse.deviceId);
    } else if (details.deviceList.length > 0) {
      callback(details.deviceList[0].deviceId);
    } else {
      callback('');
    }
  });

  ses.setDevicePermissionHandler(() => true);
  ses.setPermissionCheckHandler(() => true);
  ses.setPermissionRequestHandler((_webContents, _permission, callback) => {
    callback(true);
  });
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting && appConfig.close_to_tray) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  // Load either Vite dev server or production index.html
  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (!app.isPackaged && devServerUrl) {
    mainWindow.loadURL(devServerUrl);
  } else if (!app.isPackaged) {
    mainWindow.loadURL('http://localhost:1420').catch(() => {
      // Fallback to built dist if dev server is not active
      mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
    });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  createTray();
}

// IPC Handlers for frameless window controls and config
ipcMain.on('window:minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.on('window:maximize', () => {
  if (mainWindow) {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  }
});

ipcMain.on('window:close', () => {
  if (mainWindow) {
    if (appConfig.close_to_tray) {
      mainWindow.hide();
    } else {
      isQuitting = true;
      mainWindow.close();
    }
  }
});

ipcMain.handle('config:get', () => {
  return appConfig;
});

ipcMain.handle('config:set', (_event, newCfg) => {
  saveConfig(newCfg);
  return appConfig;
});

ipcMain.on('open-external', (_event, url) => {
  if (typeof url === 'string' && (url.startsWith('https://') || url.startsWith('http://'))) {
    shell.openExternal(url);
  }
});

ipcMain.on('tray:update-status', (_event, status) => {
  updateTrayTooltip(status);
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else if (mainWindow) {
      mainWindow.show();
    }
  });
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin' && !appConfig.close_to_tray) {
    app.quit();
  }
});
