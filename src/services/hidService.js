import { isTauri, tauriInvoke } from './platform.js';

/**
 * Unified HID Protocol Service for XS Flow Control.
 * - Inside Tauri 2 (primary desktop runtime): delegates to native Win32 Rust
 *   commands (overlapped col05/col06 BLE telemetry + HidD_SetFeature with
 *   report 188 echo verification for Windows hidbthle.sys).
 * - In browsers / unit tests: uses Chromium WebHID (or injected mock `hid`).
 */

export const VENDOR_ID = 0x04F3; // 1267

export const PRODUCT_IDS = {
  BLE: 0x026D,      // 621
  USB: 0x026E,      // 622
  WIRELESS: 0x026F, // 623
};

const KNOWN_PIDS = new Set(Object.values(PRODUCT_IDS));

export const POLLING_RATE_FROM_CODE = {
  1: 1000,
  2: 500,
  4: 250,
  8: 125,
};

export const SENSOR_NAMES = {
  0x03: 'PAW3220',
  0x20: 'PAW3220',
  0x11: 'PAW3311',
  0x95: 'PAW3395',
};

const MAX_LOG_ENTRIES = 120;

export const DEFAULT_STATUS = {
  connected: false,
  connection_mode: 'Disconnected',
  writable: false,
  has_battery: false,
  battery_level: 0,
  battery_status: 0,
  light_effect_mode: 0,
  current_level: 1,
  current_dpi: 1600,
  polling_rate: 1000,
  lod: 1,
  sensor_name: 'Unknown',
  sensor_type: 0,
  sleep_timer: 1,
  angle_snap: false,
  motion_sync: true,
  ripple_control: false,
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const formatHex = (data) => {
  if (!data) return '';
  const bytes = data instanceof DataView
    ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
    : data instanceof Uint8Array
      ? data
      : new Uint8Array(data);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ');
};

/**
 * Determine connection mode label from a HID Product ID.
 */
export function getConnectionMode(productId) {
  if (productId === PRODUCT_IDS.WIRELESS) return '2.4G';
  if (productId === PRODUCT_IDS.USB) return 'USB';
  if (productId === PRODUCT_IDS.BLE) return 'BT';
  return 'BT';
}

/**
 * Verify whether a WebHID echo feature report (Report ID 188 / 0xBC) matches
 * the command packet that was just sent on Report ID 6.
 * Layout (including report ID at byte 0 per WebHID receiveFeatureReport):
 *   [0xBC, 0x06, cmdId, seq, actionId, checksum, data0, data1]
 */
export function matchesEchoReport(echoData, packet) {
  if (!echoData || !packet || echoData.byteLength < 6 || packet.byteLength < 4) return false;
  return (
    echoData.getUint8(0) === 188 &&
    echoData.getUint8(1) === 6 &&
    echoData.getUint8(2) === packet[0] &&
    echoData.getUint8(3) === packet[1] &&
    echoData.getUint8(4) === packet[2] &&
    echoData.getUint8(5) === packet[3]
  );
}

/**
 * Check whether a WebHID device declares a specific report ID.
 * @param {HIDDevice} device
 * @param {'inputReports'|'outputReports'|'featureReports'} reportType
 * @param {number} reportId
 */
export function hasReport(device, reportType, reportId) {
  if (!device || !Array.isArray(device.collections)) return false;
  return device.collections.some((c) =>
    Array.isArray(c[reportType]) && c[reportType].some((r) => r.reportId === reportId)
  );
}

/**
 * Compute declared payload byte length (excluding report ID) for a report, if available.
 */
export function getReportByteLength(device, reportType, reportId) {
  if (!device || !Array.isArray(device.collections)) return null;
  for (const collection of device.collections) {
    const reports = collection[reportType];
    if (!Array.isArray(reports)) continue;
    const match = reports.find((r) => r.reportId === reportId);
    if (!match) continue;
    if (!Array.isArray(match.items) || match.items.length === 0) return null;
    const totalBits = match.items.reduce((sum, item) => {
      const size = Number(item.reportSize) || 0;
      const count = Number(item.reportCount) || 0;
      return sum + size * count;
    }, 0);
    if (totalBits > 0) return Math.ceil(totalBits / 8);
  }
  return null;
}

/**
 * Select the feature (reports 5/6) and input (report 4) WebHID collections.
 * - USB / 2.4G expose a single combined vendor collection (mi_01&col04).
 * - BLE (0x026D) splits them across col05 (input report 4) and col06 (feature reports 5/6).
 */
export function selectVendorDevices(devices) {
  const allVendor = (devices || []).filter((d) => d && d.vendorId === VENDOR_ID);
  if (allVendor.length === 0) {
    return {
      featureDevice: null,
      inputDevice: null,
      mode: 'Disconnected',
      writable: false,
      matchedDevices: [],
    };
  }

  const knownPidDevices = allVendor.filter((d) => KNOWN_PIDS.has(d.productId));
  const pool = knownPidDevices.length > 0 ? knownPidDevices : allVendor;

  // Group by productId so we never mix collections from different transports
  // (e.g., USB cable plugged in while BLE is also paired).
  const byPid = new Map();
  for (const dev of pool) {
    if (!byPid.has(dev.productId)) byPid.set(dev.productId, []);
    byPid.get(dev.productId).push(dev);
  }

  // Prefer USB > 2.4G > BLE when multiple transports are simultaneously connected.
  const pidPriority = [PRODUCT_IDS.USB, PRODUCT_IDS.WIRELESS, PRODUCT_IDS.BLE];
  const orderedPids = [...byPid.keys()].sort((a, b) => {
    const ia = pidPriority.indexOf(a);
    const ib = pidPriority.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });

  const selectedPid = orderedPids[0];
  const candidates = byPid.get(selectedPid);

  const anyHasFeatureMeta = candidates.some((d) =>
    Array.isArray(d.collections) && d.collections.some((c) => Array.isArray(c.featureReports))
  );
  const anyHasInputMeta = candidates.some((d) =>
    Array.isArray(d.collections) && d.collections.some((c) => Array.isArray(c.inputReports))
  );

  // 1. Prefer a single combined collection carrying both input(4) and feature(6 or 5).
  const combined = candidates.find(
    (d) => hasReport(d, 'inputReports', 4) && (hasReport(d, 'featureReports', 6) || hasReport(d, 'featureReports', 5))
  );

  let featureDevice = combined || null;
  let inputDevice = combined || null;

  if (!combined) {
    featureDevice =
      candidates.find((d) => hasReport(d, 'featureReports', 6)) ||
      candidates.find((d) => hasReport(d, 'featureReports', 5)) ||
      candidates.find((d) => Array.isArray(d.collections) && d.collections.length > 2) ||
      null;

    inputDevice =
      candidates.find((d) => hasReport(d, 'inputReports', 4)) ||
      null;

    // Fallback only when Chromium omits report descriptor metadata completely
    if (!featureDevice && !anyHasFeatureMeta) {
      featureDevice = inputDevice || candidates[0];
    }
    if (!inputDevice && !anyHasInputMeta) {
      inputDevice = featureDevice || candidates[0];
    }
    if (!featureDevice && !inputDevice) {
      featureDevice = candidates[0];
      inputDevice = candidates[0];
    }
  }

  const writable = Boolean(
    featureDevice && (hasReport(featureDevice, 'featureReports', 6) || !anyHasFeatureMeta)
  );

  return {
    featureDevice,
    inputDevice,
    mode: getConnectionMode(selectedPid),
    writable,
    matchedDevices: candidates,
  };
}

/**
 * Advance sequence counter in the range 1..=255 (never 0), matching vendor app.
 */
export function nextSeq(current) {
  const next = ((Number(current) || 0) + 1) & 0xFF;
  return next === 0 ? 1 : next;
}

/**
 * Build a command packet with checksum inserted at index 3.
 * Matches vendor 31-byte format: [cmdId, seq, actionId, checksum, data..., padding].
 * If targetLength > 31 (e.g., wider BLE descriptor), appends padValue bytes.
 */
export function buildCommandPacket(cmdId, seq, actionId, dataBytes = [], padValue = 255, targetLength = null) {
  const payload = [cmdId & 0xFF, seq & 0xFF, actionId & 0xFF];
  for (let i = 0; i < dataBytes.length; i++) {
    payload.push(dataBytes[i] & 0xFF);
  }
  while (payload.length < 30) {
    payload.push(padValue & 0xFF);
  }
  if (payload.length > 30) {
    payload.length = 30;
  }

  // Checksum: (6 + sum(all 30 bytes)) & 0xFF inserted at index 3
  let sum = 6;
  for (let i = 0; i < payload.length; i++) {
    sum += payload[i];
  }
  payload.splice(3, 0, sum & 0xFF);

  if (typeof targetLength === 'number' && targetLength > payload.length) {
    while (payload.length < targetLength) {
      payload.push(padValue & 0xFF);
    }
  }

  return new Uint8Array(payload);
}

/**
 * Decode an incoming Report ID 4 telemetry payload (report ID already stripped by WebHID).
 * Layout: [?, dpiLevel, rateCode, battery, batteryStatus, lightMode, ?, (sensorType)]
 * Returns null for truncated, all-zero, or unrecognized polling-rate payloads.
 */
export function parseStatusReport(data) {
  if (!data) return null;
  const bytes = data instanceof DataView
    ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
    : data instanceof Uint8Array
      ? data
      : new Uint8Array(data);

  if (bytes.byteLength < 8) return null;

  let allZeros = true;
  for (let i = 0; i < bytes.byteLength; i++) {
    if (bytes[i] !== 0) {
      allZeros = false;
      break;
    }
  }
  if (allZeros) return null;

  const currentLevel = bytes[1];
  const rateCode = bytes[2];
  const pollingRate = POLLING_RATE_FROM_CODE[rateCode];
  if (!pollingRate) return null;

  const batteryLevel = Math.min(100, bytes[3]);
  const batteryStatus = bytes[4];
  const lightEffectMode = bytes[5];

  const sensorIdx = bytes.byteLength >= 9 ? 8 : 7;
  const sensorType = bytes.byteLength > sensorIdx ? bytes[sensorIdx] : 0;
  const sensorName = SENSOR_NAMES[sensorType] || 'Unknown';

  return {
    current_level: currentLevel,
    polling_rate: pollingRate,
    battery_level: batteryLevel,
    battery_status: batteryStatus,
    light_effect_mode: lightEffectMode,
    sensor_type: sensorType,
    sensor_name: sensorName,
  };
}

/**
 * Summarize a WebHID device and its collections for diagnostics.
 */
export function describeDevice(device) {
  if (!device) return null;
  const summarizeReports = (reports) =>
    (Array.isArray(reports) ? reports : []).map((r) => {
      const totalBits = (Array.isArray(r.items) ? r.items : []).reduce(
        (sum, item) => sum + (Number(item.reportSize) || 0) * (Number(item.reportCount) || 0),
        0
      );
      return {
        reportId: r.reportId,
        byteLength: totalBits > 0 ? Math.ceil(totalBits / 8) : null,
      };
    });

  return {
    vendorId: `0x${(device.vendorId ?? 0).toString(16).toUpperCase().padStart(4, '0')}`,
    productId: `0x${(device.productId ?? 0).toString(16).toUpperCase().padStart(4, '0')}`,
    productName: device.productName || 'Unknown Device',
    opened: Boolean(device.opened),
    collections: (Array.isArray(device.collections) ? device.collections : []).map((c) => ({
      usagePage: `0x${(c.usagePage ?? 0).toString(16).toUpperCase().padStart(4, '0')}`,
      usage: `0x${(c.usage ?? 0).toString(16).toUpperCase().padStart(4, '0')}`,
      inputReports: summarizeReports(c.inputReports),
      outputReports: summarizeReports(c.outputReports),
      featureReports: summarizeReports(c.featureReports),
    })),
  };
}

export class HidService {
  constructor(options = {}) {
    this.hid = options.hid ?? null; // Optional injection for unit tests
    this.sleepFn = options.sleepFn ?? sleep;
    this.featureDevice = null;
    this.inputDevice = null;
    this.allVendorDevices = [];
    this.status = { ...DEFAULT_STATUS };
    this.listeners = new Set();
    this.logListeners = new Set();
    this.logs = [];
    this.seq = 1;
    this.pollTimer = null;
    this.pollInFlight = false;
    this.ioQueue = Promise.resolve();
    this.isConnecting = false;
    this.connectPromise = null;
    this.initialized = false;
    this.stages = null;
    this.activeStageIdx = 1;
    this.lastPollAt = null;
    this.lastReportAt = null;
    this.lastWriteAt = 0;
    this.tauriDiag = null;
    this.tauriActive = options.hid ? false : isTauri();

    this.handleInputReport = this.handleInputReport.bind(this);
    this.handleConnect = this.handleConnect.bind(this);
    this.handleDisconnect = this.handleDisconnect.bind(this);
  }

  get device() {
    return this.featureDevice || this.inputDevice;
  }

  getHid() {
    if (this.hid) return this.hid;
    if (typeof navigator !== 'undefined' && navigator.hid) return navigator.hid;
    return null;
  }

  addLog(level, message, meta = null) {
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      ts: new Date().toISOString(),
      level,
      message,
      meta,
    };
    this.logs.push(entry);
    if (this.logs.length > MAX_LOG_ENTRIES) {
      this.logs.splice(0, this.logs.length - MAX_LOG_ENTRIES);
    }
    for (const listener of this.logListeners) {
      try {
        listener(this.logs);
      } catch (_) {}
    }
  }

  subscribeLogs(listener) {
    this.logListeners.add(listener);
    listener([...this.logs]);
    return () => {
      this.logListeners.delete(listener);
    };
  }

  clearDiagnostics() {
    this.logs = [];
    if (this.tauriActive) {
      tauriInvoke('clear_hid_diagnostics')
        .then(() => this.refreshTauriDiagnostics())
        .catch(() => {});
    }
    for (const listener of this.logListeners) {
      try {
        listener([]);
      } catch (_) {}
    }
  }

  async refreshTauriDiagnostics() {
    if (!this.tauriActive) return;
    try {
      const snap = await tauriInvoke('get_hid_diagnostics');
      this.tauriDiag = snap;
      this.logs = Array.isArray(snap?.logs) ? snap.logs : [];
      for (const listener of this.logListeners) {
        try {
          listener(this.logs);
        } catch (_) {}
      }
    } catch (_) {}
  }

  getDiagnostics() {
    if (this.tauriActive && this.tauriDiag) {
      return {
        ...this.tauriDiag,
        logs: [...(this.tauriDiag.logs || [])],
      };
    }
    return {
      connected: this.status.connected,
      mode: this.status.connection_mode,
      writable: this.status.writable,
      splitCollections: Boolean(
        this.featureDevice && this.inputDevice && this.featureDevice !== this.inputDevice
      ),
      lastPollAt: this.lastPollAt,
      lastReportAt: this.lastReportAt,
      featureDevice: describeDevice(this.featureDevice),
      inputDevice: describeDevice(this.inputDevice),
      allVendorDevices: this.allVendorDevices.map(describeDevice),
      logs: [...this.logs],
    };
  }

  /**
   * Serialize all HID/GATT operations so polls and multi-packet writes never collide.
   */
  enqueue(task) {
    const run = this.ioQueue.then(task, task);
    this.ioQueue = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  /**
   * Sync configured DPI stages and active index to resolve DPI values from telemetry.
   */
  setDpiStages(stages, activeIdx) {
    this.stages = stages;
    if (typeof activeIdx === 'number') {
      this.activeStageIdx = activeIdx;
    }
    const currentDpi = stages?.[this.activeStageIdx]?.dpi || this.status.current_dpi;
    this.updateStatus({
      current_dpi: currentDpi,
      current_level: this.activeStageIdx,
    });
  }

  subscribe(listener) {
    this.listeners.add(listener);
    listener(this.status);
    return () => {
      this.listeners.delete(listener);
    };
  }

  notify() {
    for (const listener of this.listeners) {
      try {
        listener(this.status);
      } catch (err) {
        console.error('[WebHID] Listener error:', err);
      }
    }
  }

  updateStatus(partial) {
    this.status = { ...this.status, ...partial };
    this.notify();
  }

  getDeviceStatus() {
    return this.status;
  }

  async init() {
    if (this.initialized) return;
    this.initialized = true;

    if (this.tauriActive) {
      await this.connectDevice();
      clearInterval(this.pollTimer);
      this.pollTimer = setInterval(() => {
        if (this.pollInFlight) return;
        if (this.status.connection_mode === 'BT' && Date.now() - this.lastWriteAt < 1500) {
          return;
        }
        this.pollStatusReport().catch(() => {});
      }, 4000);
      return;
    }

    const hid = this.getHid();
    if (!hid) {
      this.addLog('warn', 'WebHID (navigator.hid) is not available in this environment.');
      return;
    }

    hid.addEventListener('connect', this.handleConnect);
    hid.addEventListener('disconnect', this.handleDisconnect);

    await this.connectDevice();
  }

  async handleConnect(event) {
    if (event?.device?.vendorId === VENDOR_ID) {
      this.addLog('info', `HID connect event (PID 0x${event.device.productId.toString(16)})`);
      await this.connectDevice();
    }
  }

  handleDisconnect(event) {
    const dev = event?.device;
    if (dev && (dev === this.featureDevice || dev === this.inputDevice)) {
      const role = dev === this.featureDevice && dev === this.inputDevice
        ? 'combined'
        : dev === this.featureDevice
          ? 'feature'
          : 'input';
      this.addLog('warn', `HID disconnect event (${role} handle, PID 0x${dev.productId.toString(16)})`);
      this.cleanupDevice();
      this.updateStatus({ ...DEFAULT_STATUS });
    }
  }

  cleanupDevice() {
    clearInterval(this.pollTimer);
    this.pollTimer = null;
    this.pollInFlight = false;

    const handles = new Set([this.featureDevice, this.inputDevice].filter(Boolean));
    for (const dev of handles) {
      try {
        dev.oninputreport = null;
        if (dev.opened) {
          dev.close().catch(() => {});
        }
      } catch (_) {}
    }
    this.featureDevice = null;
    this.inputDevice = null;
  }

  async openIfNeeded(dev, label) {
    if (!dev) return false;
    if (dev.opened) return true;
    await dev.open();
    this.addLog('info', `Opened ${label} collection (PID 0x${dev.productId.toString(16)})`);
    return true;
  }

  /**
   * Scan and open the XS Flow mouse device (both feature & input collections on BLE).
   * Deduplicates concurrent callers so callers share the in-flight connection promise.
   */
  connectDevice() {
    if (this.connectPromise) return this.connectPromise;
    this.isConnecting = true;
    this.connectPromise = this._connectDeviceInternal().finally(() => {
      this.isConnecting = false;
      this.connectPromise = null;
    });
    return this.connectPromise;
  }

  async _connectDeviceInternal() {
    if (this.tauriActive) {
      await this.pollStatusReport();
      return Boolean(this.status.connected);
    }

    try {
      const hid = this.getHid();
      if (!hid) return false;

      let devices = await hid.getDevices();
      let vendorDevices = devices.filter((d) => d.vendorId === VENDOR_ID);

      if (vendorDevices.length === 0) {
        try {
          const requested = await hid.requestDevice({
            filters: [{ vendorId: VENDOR_ID }],
          });
          if (requested && requested.length > 0) {
            devices = await hid.getDevices();
            vendorDevices = devices.filter((d) => d.vendorId === VENDOR_ID);
          }
        } catch (reqErr) {
          this.addLog('warn', `requestDevice cancelled/failed: ${reqErr?.message || reqErr}`);
        }
      }

      this.allVendorDevices = vendorDevices;

      if (vendorDevices.length === 0) {
        this.cleanupDevice();
        this.updateStatus({ ...DEFAULT_STATUS });
        this.addLog('info', 'No XS Flow (0x04F3) HID devices found.');
        return false;
      }

      const selection = selectVendorDevices(vendorDevices);
      const { featureDevice, inputDevice, mode, writable } = selection;

      // Close previous handles if selection changed.
      const prevHandles = new Set([this.featureDevice, this.inputDevice].filter(Boolean));
      const nextHandles = new Set([featureDevice, inputDevice].filter(Boolean));
      for (const old of prevHandles) {
        if (!nextHandles.has(old)) {
          try {
            old.oninputreport = null;
            if (old.opened) old.close().catch(() => {});
          } catch (_) {}
        }
      }

      // Open feature and input handles independently so a failure on one still logs clearly.
      let openedFeature = null;
      let openedInput = null;

      if (featureDevice) {
        try {
          await this.openIfNeeded(featureDevice, featureDevice === inputDevice ? 'combined' : 'feature');
          openedFeature = featureDevice;
        } catch (err) {
          this.addLog('error', `Failed to open feature collection: ${err?.message || err}`);
        }
      }

      if (inputDevice) {
        if (inputDevice === openedFeature) {
          openedInput = openedFeature;
        } else {
          try {
            await this.openIfNeeded(inputDevice, 'input');
            openedInput = inputDevice;
          } catch (err) {
            this.addLog('error', `Failed to open input collection: ${err?.message || err}`);
          }
        }
      }

      if (!openedFeature && !openedInput) {
        this.cleanupDevice();
        this.updateStatus({ ...DEFAULT_STATUS });
        return false;
      }

      this.featureDevice = openedFeature;
      this.inputDevice = openedInput;

      if (this.inputDevice) {
        this.inputDevice.oninputreport = this.handleInputReport;
      }

      const effectiveWritable = Boolean(openedFeature && writable);
      const split = Boolean(openedFeature && openedInput && openedFeature !== openedInput);
      this.addLog(
        'info',
        `Connected (${mode}, split=${split}, writable=${effectiveWritable}, vendorCollections=${vendorDevices.length})`
      );

      this.updateStatus({
        connected: true,
        connection_mode: mode,
        writable: effectiveWritable,
      });

      // Trigger initial telemetry read
      await this.pollStatusReport();

      // Use a gentler poll interval on BLE to respect longer GATT connection intervals
      const pollIntervalMs = mode === 'BT' ? 5000 : 3000;
      clearInterval(this.pollTimer);
      this.pollTimer = setInterval(() => {
        if (this.pollInFlight) return;
        // Skip periodic poll right after a config write on BLE
        if (this.status.connection_mode === 'BT' && Date.now() - this.lastWriteAt < 1500) {
          return;
        }
        this.pollStatusReport().catch((err) => {
          this.addLog('warn', `Periodic poll failed: ${err?.message || err}`);
        });
      }, pollIntervalMs);

      return true;
    } catch (err) {
      this.addLog('error', `connectDevice failed: ${err?.message || err}`);
      this.cleanupDevice();
      this.updateStatus({ ...DEFAULT_STATUS });
      return false;
    }
  }

  /**
   * Triggers the mouse firmware to emit Report ID 4 telemetry via feature report 5.
   */
  pollStatusReport() {
    if (this.tauriActive) {
      if (this.pollInFlight) return Promise.resolve();
      this.pollInFlight = true;
      return tauriInvoke('get_device_status')
        .then((next) => {
          if (next && typeof next === 'object') {
            const currentDpi = this.stages?.[next.current_level]?.dpi || this.status.current_dpi;
            this.updateStatus({ ...next, current_dpi: currentDpi });
          }
          return this.refreshTauriDiagnostics();
        })
        .catch((err) => {
          this.addLog('warn', `Status poll error: ${err?.message || err}`);
        })
        .finally(() => {
          this.pollInFlight = false;
        });
    }

    if (this.pollInFlight) return Promise.resolve();
    this.pollInFlight = true;

    return this.enqueue(async () => {
      const target = this.featureDevice;
      if (!target || !target.opened) return;
      if (Array.isArray(target.collections) && target.collections.length > 0) {
        const hasAnyFeatureMeta = target.collections.some((c) => Array.isArray(c.featureReports));
        if (hasAnyFeatureMeta && !hasReport(target, 'featureReports', 5)) {
          return;
        }
      }

      this.lastPollAt = new Date().toISOString();
      try {
        await target.receiveFeatureReport(5);
      } catch (err) {
        this.addLog('warn', `Status trigger (feature 5) error: ${err?.message || err}`);
      }
    }).finally(() => {
      this.pollInFlight = false;
    });
  }

  /**
   * Decodes incoming input reports (specifically Report ID 4).
   */
  handleInputReport(event) {
    if (event?.reportId !== 4) return;
    const { data } = event;
    const parsed = parseStatusReport(data);
    if (!parsed) {
      this.addLog('warn', `Ignored report 4 payload (${data?.byteLength ?? 0} bytes)`, formatHex(data));
      return;
    }

    this.lastReportAt = new Date().toISOString();
    this.addLog(
      'rx',
      `Report 4: lvl=${parsed.current_level} rate=${parsed.polling_rate}Hz bat=${parsed.battery_level}% sensor=${parsed.sensor_name}`,
      formatHex(data)
    );

    const currentDpi = this.stages?.[parsed.current_level]?.dpi || this.status.current_dpi;

    this.updateStatus({
      connected: true,
      has_battery: true,
      battery_level: parsed.battery_level,
      battery_status: parsed.battery_status,
      current_level: parsed.current_level,
      current_dpi: currentDpi,
      polling_rate: parsed.polling_rate,
      light_effect_mode: parsed.light_effect_mode,
      sensor_type: parsed.sensor_type,
      sensor_name: parsed.sensor_name,
    });
  }

  createCommandPacket(cmdId, actionId, dataBytes = [], padValue = 255) {
    const targetLength = getReportByteLength(this.featureDevice, 'featureReports', 6);
    return buildCommandPacket(cmdId, this.seq, actionId, dataBytes, padValue, targetLength);
  }

  /**
   * Sends a configuration command feature report (Report ID 6) serialized via ioQueue.
   */
  async sendCommand(cmdId, actionId, data = []) {
    if (this.tauriActive) {
      this.lastWriteAt = Date.now();
      try {
        const ok = await tauriInvoke('send_mouse_command', {
          cmdId,
          actionId,
          data: Array.from(data, (b) => b & 0xFF),
        });
        await this.refreshTauriDiagnostics();
        return ok;
      } catch (err) {
        await this.refreshTauriDiagnostics();
        throw new Error(typeof err === 'string' ? err : err?.message || String(err));
      }
    }

    // Reconnect before entering ioQueue: connectDevice() triggers pollStatusReport(),
    // which also uses ioQueue and would deadlock if awaited from inside an enqueued task.
    if (!this.featureDevice || !this.featureDevice.opened) {
      const reconnected = await this.connectDevice();
      if (!reconnected || !this.featureDevice || !this.featureDevice.opened) {
        throw new Error('Mouse is not connected');
      }
    }

    return this.enqueue(async () => {
      if (!this.featureDevice || !this.featureDevice.opened) {
        throw new Error('Mouse is not connected');
      }

      if (!this.status.writable) {
        throw new Error('Active HID interface does not support configuration writes (report 6)');
      }

      const isBT = this.status.connection_mode === 'BT';
      const maxRetries = 3;
      let lastError = null;
      const targetLength = getReportByteLength(this.featureDevice, 'featureReports', 6);

      for (let attempt = 0; attempt < maxRetries; attempt++) {
        try {
          if (!this.featureDevice.opened) {
            await this.featureDevice.open();
            if (this.inputDevice === this.featureDevice) {
              this.inputDevice.oninputreport = this.handleInputReport;
            }
          }

          const preDelay = isBT ? 100 + attempt * 50 : 20 + attempt * 30;
          await this.sleepFn(preDelay);

          this.seq = nextSeq(this.seq);
          const packet = buildCommandPacket(cmdId, this.seq, actionId, data, 255, targetLength);
          this.lastWriteAt = Date.now();
          this.addLog(
            'tx',
            `cmd=${cmdId} action=${actionId} seq=${this.seq} attempt=${attempt + 1}/${maxRetries} len=${packet.byteLength}`,
            formatHex(packet)
          );

          let writeError = null;
          try {
            await this.featureDevice.sendFeatureReport(6, packet);
          } catch (err) {
            writeError = err;
            this.addLog(
              'warn',
              `sendFeatureReport attempt ${attempt + 1}/${maxRetries} threw: ${err?.message || err}`
            );
          }

          const ackDelay = isBT ? 100 + attempt * 40 : 60;
          await this.sleepFn(ackDelay);

          // On Windows BLE (hidbthle.sys), HidD_SetFeature for report 6 often returns
          // ERROR_INVALID_HANDLE (WebHID: "Failed to write the feature report.") even
          // after the mouse firmware receives, executes, and echoes the command in
          // feature report 188 (0xBC) with ACK=1 in report 6. Verify before failing.
          if (writeError) {
            let echoMatched = false;
            if (hasReport(this.featureDevice, 'featureReports', 188)) {
              try {
                const echoData = await this.featureDevice.receiveFeatureReport(188);
                echoMatched = matchesEchoReport(echoData, packet);
                this.addLog(
                  echoMatched ? 'ack' : 'warn',
                  `Echo #188 verify for ${cmdId}/${actionId} seq=${this.seq}: ${echoMatched ? 'MATCH' : 'MISMATCH'}`,
                  formatHex(echoData)
                );
              } catch (echoErr) {
                this.addLog('warn', `Echo #188 read failed: ${echoErr?.message || echoErr}`);
              }
            }

            if (echoMatched) {
              try {
                const ackData = await this.featureDevice.receiveFeatureReport(6);
                if (ackData && ackData.byteLength > 1) {
                  const ackStatus = ackData.getUint8(1);
                  this.addLog('ack', `BLE verified ${cmdId}/${actionId} ackStatus=${ackStatus}`, formatHex(ackData));
                  if (ackStatus === 1) {
                    return true;
                  }
                  lastError = new Error(`Device rejected command ${cmdId}/${actionId} (ACK status ${ackStatus})`);
                  continue;
                }
              } catch (ackErr) {
                this.addLog('warn', `ACK #6 read failed after echo match: ${ackErr?.message || ackErr}`);
              }
              return true;
            }

            // Fallback if BLE firmware omits report 188: check ACK report 6 directly.
            if (isBT && !hasReport(this.featureDevice, 'featureReports', 188)) {
              try {
                const ackData = await this.featureDevice.receiveFeatureReport(6);
                if (ackData && ackData.byteLength > 1 && ackData.getUint8(1) === 1) {
                  this.addLog('ack', `BLE write verified via ACK #6 for ${cmdId}/${actionId}`, formatHex(ackData));
                  return true;
                }
              } catch (_) {}
            }

            lastError = writeError;
            continue;
          }

          try {
            const ackData = await this.featureDevice.receiveFeatureReport(6);
            if (ackData && ackData.byteLength > 1) {
              const ackStatus = ackData.getUint8(1);
              this.addLog('ack', `cmd=${cmdId}/${actionId} ackStatus=${ackStatus}`, formatHex(ackData));
              if (ackStatus === 1) {
                return true;
              }
              lastError = new Error(`Device rejected command ${cmdId}/${actionId} (ACK status ${ackStatus})`);
              continue; // Explicit non-ACK: retry
            }
            this.addLog('warn', `cmd=${cmdId}/${actionId} short ACK (${ackData?.byteLength ?? 0} bytes)`);
            return true;
          } catch (ackErr) {
            // Some Windows HOGP drivers do not support GET_FEATURE on report 6 after SET_FEATURE.
            // Avoid duplicating an already-sent write command on every retry.
            this.addLog('warn', `ACK read unsupported/failed for ${cmdId}/${actionId}: ${ackErr?.message || ackErr}`);
            return true;
          }
        } catch (err) {
          lastError = err;
          this.addLog('error', `sendFeatureReport attempt ${attempt + 1}/${maxRetries} failed: ${err?.message || err}`);
        }
      }

      throw lastError || new Error(`Failed to apply setting (${cmdId}/${actionId}). Please ensure no other app or browser tab is connected.`);
    });
  }
}

export const hidService = new HidService();
export default hidService;
