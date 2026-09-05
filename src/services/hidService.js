/**
 * Client WebHID Protocol Service for XS Flow Control
 * Directly communicates with XS Flow series mice via Chromium's navigator.hid
 * Supports USB, 2.4G Dongle, and Bluetooth LE with full read/write capabilities.
 */

const VENDOR_ID = 0x04F3; // 1267

const PRODUCT_IDS = {
  BLE: 0x026D,      // 621
  USB: 0x026E,      // 622
  WIRELESS: 0x026F, // 623
};

const DEFAULT_STATUS = {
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
  sensor_type: 0,
  sleep_timer: 1,
  angle_snap: false,
  motion_sync: true,
  ripple_control: false,
};

class HidService {
  constructor() {
    this.device = null;
    this.status = { ...DEFAULT_STATUS };
    this.listeners = new Set();
    this.seq = 1;
    this.pollTimer = null;
    this.isConnecting = false;
    this.initialized = false;
    this.stages = null;
    this.activeStageIdx = 1;

    this.handleInputReport = this.handleInputReport.bind(this);
    this.handleConnect = this.handleConnect.bind(this);
    this.handleDisconnect = this.handleDisconnect.bind(this);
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

  /**
   * Subscribe to device status changes.
   * @param {Function} listener Callback receiving updated status object.
   * @returns {Function} Unsubscribe cleanup function.
   */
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

  /**
   * Initialize WebHID listeners and attempt immediate connection.
   */
  async init() {
    if (this.initialized) return;
    this.initialized = true;

    if (typeof navigator === 'undefined' || !navigator.hid) {
      console.warn('[WebHID] navigator.hid not supported in this environment.');
      return;
    }

    navigator.hid.addEventListener('connect', this.handleConnect);
    navigator.hid.addEventListener('disconnect', this.handleDisconnect);

    await this.connectDevice();
  }

  async handleConnect(event) {
    console.log('[WebHID] Device connected:', event.device);
    if (event.device?.vendorId === VENDOR_ID) {
      await this.connectDevice();
    }
  }

  handleDisconnect(event) {
    console.log('[WebHID] Device disconnected:', event.device);
    if (this.device && event.device === this.device) {
      this.cleanupDevice();
      this.updateStatus({
        ...DEFAULT_STATUS,
        connected: false,
        connection_mode: 'Disconnected',
        writable: false,
      });
    }
  }

  cleanupDevice() {
    clearInterval(this.pollTimer);
    this.pollTimer = null;
    if (this.device) {
      try {
        this.device.oninputreport = null;
        if (this.device.opened) {
          this.device.close().catch(() => {});
        }
      } catch (_) {}
      this.device = null;
    }
  }

  /**
   * Scan and open the XS Flow mouse device.
   */
  async connectDevice() {
    if (this.isConnecting) return false;
    this.isConnecting = true;

    try {
      if (typeof navigator === 'undefined' || !navigator.hid) {
        return false;
      }

      let devices = await navigator.hid.getDevices();
      let mouseDevices = devices.filter((d) => d.vendorId === VENDOR_ID);

      // If no devices previously granted, request access (handled silently by Electron main process)
      if (mouseDevices.length === 0) {
        try {
          const requested = await navigator.hid.requestDevice({
            filters: [{ vendorId: VENDOR_ID }],
          });
          if (requested && requested.length > 0) {
            devices = await navigator.hid.getDevices();
            mouseDevices = devices.filter((d) => d.vendorId === VENDOR_ID);
          }
        } catch (reqErr) {
          console.warn('[WebHID] requestDevice was cancelled or failed:', reqErr);
        }
      }

      if (mouseDevices.length === 0) {
        this.updateStatus({
          ...DEFAULT_STATUS,
          connected: false,
          connection_mode: 'Disconnected',
          writable: false,
        });
        return false;
      }

      // Prioritize vendor configuration collections (having multiple collections or feature report 6)
      let target = mouseDevices.find((d) => d.collections && d.collections.length > 2);
      if (!target) {
        target = mouseDevices.find((d) =>
          d.collections?.some((c) => c.featureReports?.some((r) => r.reportId === 6))
        );
      }
      if (!target) {
        target = mouseDevices[0];
      }

      if (!target.opened) {
        await target.open();
      }

      this.device = target;
      this.device.oninputreport = this.handleInputReport;

      // Determine connection mode based on Product ID
      const pid = target.productId;
      let mode = 'BT';
      if (pid === PRODUCT_IDS.WIRELESS) {
        mode = '2.4G';
      } else if (pid === PRODUCT_IDS.USB) {
        mode = 'USB';
      } else if (pid === PRODUCT_IDS.BLE) {
        mode = 'BT';
      }

      console.log(`[WebHID] Successfully connected to XS Flow Mouse (${mode}, PID: 0x${pid.toString(16)})`);

      // In Electron WebHID, enable write configuration across all transports
      this.updateStatus({
        connected: true,
        connection_mode: mode,
        writable: true,
      });

      // Request fresh telemetry report via feature report 5
      await this.pollStatusReport();

      // Set up periodic heartbeat poll
    clearInterval(this.pollTimer);
      this.pollTimer = setInterval(() => {
        this.pollStatusReport().catch((err) => {
          console.warn('[WebHID] Periodic status poll failed:', err);
        });
      }, 3000);

      return true;
    } catch (err) {
      console.error('[WebHID] Failed to connect device:', err);
      this.cleanupDevice();
      this.updateStatus({
        ...DEFAULT_STATUS,
        connected: false,
        connection_mode: 'Disconnected',
        writable: false,
      });
      return false;
    } finally {
      this.isConnecting = false;
    }
  }

  /**
   * Triggers the mouse firmware to emit Report ID 4 telemetry.
   */
  async pollStatusReport() {
    if (!this.device || !this.device.opened) return;
    try {
      await this.device.receiveFeatureReport(5);
    } catch (err) {
      // Non-fatal on some states (e.g. temporary sleep)
    }
  }

  /**
   * Decodes incoming input reports (specifically Report ID 4).
   */
  handleInputReport(event) {
    if (event.reportId !== 4) return;
    const { data } = event; // DataView
    if (data.byteLength < 6) return;

    // Check if report payload is all zeroes (uninitialized)
    let allZeros = true;
    for (let i = 0; i < data.byteLength; i++) {
      if (data.getUint8(i) !== 0) {
        allZeros = false;
        break;
      }
    }
    if (allZeros) return;

    const currentLevel = data.getUint8(1);
    const rateCode = data.getUint8(2);
    const batteryLevel = Math.min(100, data.getUint8(3));
    const batteryStatus = data.getUint8(4);
    const lightEffectMode = data.getUint8(5);

    // Rate code mapping: 1=1000Hz, 2=500Hz, 4=250Hz, 8=125Hz
    let pollingRate = 1000;
    if (rateCode === 1) pollingRate = 1000;
    else if (rateCode === 2) pollingRate = 500;
    else if (rateCode === 4) pollingRate = 250;
    else if (rateCode === 8) pollingRate = 125;

    // Sensor type byte
    const sensorIdx = data.byteLength >= 9 ? 8 : 7;
    const sensorType = data.byteLength > sensorIdx ? data.getUint8(sensorIdx) : 0x11;
    let sensorName = 'PAW3311';
    if (sensorType === 0x03 || sensorType === 0x20) sensorName = 'PAW3220';
    else if (sensorType === 0x11) sensorName = 'PAW3311';
    else if (sensorType === 0x95) sensorName = 'PAW3395';

    const currentDpi = this.stages?.[currentLevel]?.dpi || this.status.current_dpi;

    this.updateStatus({
      connected: true,
      writable: true,
      has_battery: true,
      battery_level: batteryLevel,
      battery_status: batteryStatus,
      current_level: currentLevel,
      current_dpi: currentDpi,
      polling_rate: pollingRate,
      light_effect_mode: lightEffectMode,
      sensor_type: sensorType,
      sensor_name: sensorName,
    });
  }

  /**
   * Builds the 31-byte command packet with checksum.
   */
  createCommandPacket(cmdId, actionId, dataBytes = [], padValue = 255) {
    const payload = [cmdId & 0xFF, this.seq & 0xFF, actionId & 0xFF];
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
    const checksum = sum & 0xFF;
    payload.splice(3, 0, checksum);
    return new Uint8Array(payload);
  }

  /**
   * Sends a configuration command feature report (Report ID 6) to the mouse.
   * Includes ACK verification and retry logic.
   */
  async sendCommand(cmdId, actionId, data = []) {
    if (!this.device || !this.device.opened) {
      const reconnected = await this.connectDevice();
      if (!reconnected || !this.device || !this.device.opened) {
        throw new Error('Mouse is not connected');
      }
    }

    const maxRetries = 3;
    let lastError = null;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        if (!this.device.opened) {
          await this.device.open();
          this.device.oninputreport = this.handleInputReport;
        }

        // BLE transmission delay matching vendor app
        await new Promise((resolve) => setTimeout(resolve, 100 + attempt * 50));

        this.seq = (this.seq + 1) % 256;
        const packet = this.createCommandPacket(cmdId, actionId, data, 255);

        let writeFailed = false;
        try {
          await this.device.sendFeatureReport(6, packet);
        } catch (sendErr) {
          writeFailed = true;
          lastError = sendErr;
          console.warn(`[WebHID] sendFeatureReport attempt ${attempt + 1}/${maxRetries} notice:`, sendErr);
        }

        // Microcontroller processing delay matching vendor h() function (60ms)
        await new Promise((resolve) => setTimeout(resolve, 60));

        try {
          const ackData = await this.device.receiveFeatureReport(6);
          if (ackData && ackData.byteLength > 1) {
            const ackStatus = ackData.getUint8(1);
            if (ackStatus === 1) {
              return true;
            }
          }
        } catch (ackErr) {
          console.warn(`[WebHID] ACK read attempt ${attempt + 1}:`, ackErr);
        }

        // If the write did not throw a hard error, treat as successful
        if (!writeFailed) {
          return true;
        }
      } catch (err) {
        lastError = err;
        console.warn(`[WebHID] Command attempt ${attempt + 1} error:`, err);
      }
    }
    throw lastError || new Error(`Failed to apply setting (${cmdId}/${actionId}). Please ensure no other browser tab is connected.`);
  }
}
export const hidService = new HidService();
export default hidService;
