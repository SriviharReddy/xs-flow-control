import test from 'node:test';
import assert from 'node:assert/strict';

import {
  VENDOR_ID,
  PRODUCT_IDS,
  HidService,
  buildCommandPacket,
  getReportByteLength,
  matchesEchoReport,
  nextSeq,
  parseStatusReport,
  selectVendorDevices,
} from '../src/services/hidService.js';

function makeMockDevice({
  vendorId = VENDOR_ID,
  productId = PRODUCT_IDS.BLE,
  productName = 'XS Flow 2',
  collections = [],
  onOpen,
  onClose,
  onSendFeatureReport,
  onReceiveFeatureReport,
} = {}) {
  const dev = {
    vendorId,
    productId,
    productName,
    collections,
    opened: false,
    oninputreport: null,
    calls: [],
    async open() {
      dev.calls.push({ op: 'open' });
      if (onOpen) await onOpen(dev);
      dev.opened = true;
    },
    async close() {
      dev.calls.push({ op: 'close' });
      dev.opened = false;
      if (onClose) await onClose(dev);
    },
    async sendFeatureReport(reportId, data) {
      const copy = new Uint8Array(data);
      dev.calls.push({ op: 'sendFeatureReport', reportId, data: copy });
      if (onSendFeatureReport) return onSendFeatureReport(reportId, copy, dev);
    },
    async receiveFeatureReport(reportId) {
      dev.calls.push({ op: 'receiveFeatureReport', reportId });
      if (onReceiveFeatureReport) return onReceiveFeatureReport(reportId, dev);
      return new DataView(new Uint8Array([reportId, 1]).buffer);
    },
  };
  return dev;
}

function makeMockHid(devices) {
  const listeners = new Map();
  return {
    async getDevices() {
      return devices;
    },
    async requestDevice() {
      return devices;
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    emit(type, event) {
      for (const fn of listeners.get(type) || []) {
        fn(event);
      }
    },
  };
}

function makeBlePair() {
  const col02 = makeMockDevice({
    productId: PRODUCT_IDS.BLE,
    productName: 'XS Flow BLE Mouse',
    collections: [{ usagePage: 0x01, usage: 0x02, inputReports: [{ reportId: 1 }], featureReports: [] }],
  });
  const col05 = makeMockDevice({
    productId: PRODUCT_IDS.BLE,
    productName: 'XS Flow BLE Input',
    collections: [
      {
        usagePage: 0xff00,
        usage: 0x01,
        inputReports: [{ reportId: 4, items: [{ reportSize: 8, reportCount: 8 }] }],
        featureReports: [],
      },
    ],
  });
  const col06 = makeMockDevice({
    productId: PRODUCT_IDS.BLE,
    productName: 'XS Flow BLE Feature',
    collections: [
      {
        usagePage: 0xff00,
        usage: 0x02,
        inputReports: [],
        featureReports: [
          { reportId: 5, items: [{ reportSize: 8, reportCount: 32 }] },
          { reportId: 6, items: [{ reportSize: 8, reportCount: 31 }] },
        ],
      },
    ],
  });
  return { col02, col05, col06 };
}

test('nextSeq wraps in 1..=255 and never emits 0', () => {
  assert.equal(nextSeq(1), 2);
  assert.equal(nextSeq(254), 255);
  assert.equal(nextSeq(255), 1);
  assert.equal(nextSeq(0), 1);
});

test('buildCommandPacket matches vendor 31-byte checksum format and supports wider BLE padding', () => {
  // Matches v1.3.0 protocol.rs unit test: cmd=4, seq=1, action=1, data=[2], pad=0 -> checksum=14
  const pkt = buildCommandPacket(4, 1, 1, [2], 0);
  assert.equal(pkt.byteLength, 31);
  assert.equal(pkt[0], 4);
  assert.equal(pkt[1], 1);
  assert.equal(pkt[2], 1);
  assert.equal(pkt[3], 14);
  assert.equal(pkt[4], 2);
  assert.equal(pkt[30], 0);

  const padded = buildCommandPacket(4, 1, 1, [2], 255, 32);
  assert.equal(padded.byteLength, 32);
  assert.equal(padded[31], 255);
});

test('parseStatusReport validates length, zeros, polling codes, battery cap, and sensor names', () => {
  // Valid 8-byte payload (report ID 4 already stripped by WebHID)
  const parsed = parseStatusReport(new Uint8Array([1, 2, 2, 80, 1, 0, 0, 0x03]));
  assert.deepEqual(parsed, {
    current_level: 2,
    polling_rate: 500,
    battery_level: 80,
    battery_status: 1,
    light_effect_mode: 0,
    sensor_type: 0x03,
    sensor_name: 'PAW3220',
  });

  // Valid 9-byte payload clamps battery to 100 and reads sensor from index 8
  const longer = parseStatusReport(new Uint8Array([1, 4, 1, 120, 0, 2, 0, 0, 0x95]));
  assert.equal(longer.polling_rate, 1000);
  assert.equal(longer.battery_level, 100);
  assert.equal(longer.sensor_name, 'PAW3395');

  // Unknown sensor does not silently claim PAW3311
  const unknownSensor = parseStatusReport(new Uint8Array([1, 0, 4, 55, 0, 0, 0, 0x77]));
  assert.equal(unknownSensor.polling_rate, 250);
  assert.equal(unknownSensor.sensor_name, 'Unknown');

  // Rejects truncated (< 8 bytes), all-zero, and unknown rate code
  assert.equal(parseStatusReport(new Uint8Array([1, 2, 1, 50, 0, 0])), null);
  assert.equal(parseStatusReport(new Uint8Array(8)), null);
  assert.equal(parseStatusReport(new Uint8Array([1, 2, 3, 50, 0, 0, 0, 0x11])), null);
});

test('getReportByteLength computes report payload size from collection items', () => {
  const { col06 } = makeBlePair();
  assert.equal(getReportByteLength(col06, 'featureReports', 5), 32);
  assert.equal(getReportByteLength(col06, 'featureReports', 6), 31);
  assert.equal(getReportByteLength(col06, 'featureReports', 99), null);
});

test('selectVendorDevices handles split BLE, combined USB/2.4G, read-only BLE, and multi-transport priority', () => {
  const { col02, col05, col06 } = makeBlePair();
  const bleSel = selectVendorDevices([col02, col05, col06]);
  assert.equal(bleSel.mode, 'BT');
  assert.equal(bleSel.featureDevice, col06);
  assert.equal(bleSel.inputDevice, col05);
  assert.equal(bleSel.writable, true);

  // Input-only BLE collection is read-only
  const roSel = selectVendorDevices([col02, col05]);
  assert.equal(roSel.featureDevice, null);
  assert.equal(roSel.inputDevice, col05);
  assert.equal(roSel.writable, false);

  // Combined USB interface uses one handle for both
  const usbCol04 = makeMockDevice({
    productId: PRODUCT_IDS.USB,
    collections: [
      {
        usagePage: 0xff00,
        usage: 0x01,
        inputReports: [{ reportId: 4 }],
        featureReports: [{ reportId: 5 }, { reportId: 6 }],
      },
    ],
  });
  const multiSel = selectVendorDevices([col05, col06, usbCol04]);
  assert.equal(multiSel.mode, 'USB');
  assert.equal(multiSel.featureDevice, usbCol04);
  assert.equal(multiSel.inputDevice, usbCol04);
  assert.equal(multiSel.writable, true);

  // No matching vendor devices
  const emptySel = selectVendorDevices([makeMockDevice({ vendorId: 0x1234 })]);
  assert.equal(emptySel.mode, 'Disconnected');
  assert.equal(emptySel.featureDevice, null);
  assert.equal(emptySel.inputDevice, null);
});

test('HidService opens split BLE pair, handles report 4 on col05, polls feature 5 on col06, and cleans up both on disconnect', async () => {
  const { col02, col05, col06 } = makeBlePair();
  const hid = makeMockHid([col02, col05, col06]);
  const svc = new HidService({ hid, sleepFn: async () => {} });

  try {
    await svc.init();
    assert.equal(col02.opened, false);
    assert.equal(col05.opened, true);
    assert.equal(col06.opened, true);
    assert.equal(svc.getDeviceStatus().connected, true);
    assert.equal(svc.getDeviceStatus().connection_mode, 'BT');
    assert.equal(svc.getDeviceStatus().writable, true);
    assert.ok(col06.calls.some((c) => c.op === 'receiveFeatureReport' && c.reportId === 5));

    // Deliver telemetry on col05
    col05.oninputreport({
      reportId: 4,
      data: new DataView(new Uint8Array([1, 3, 4, 72, 1, 0, 0, 0x20]).buffer),
    });
    const st = svc.getDeviceStatus();
    assert.equal(st.has_battery, true);
    assert.equal(st.battery_level, 72);
    assert.equal(st.polling_rate, 250);
    assert.equal(st.sensor_name, 'PAW3220');
    assert.equal(st.writable, true);

    const diag = svc.getDiagnostics();
    assert.equal(diag.splitCollections, true);
    assert.equal(diag.allVendorDevices.length, 3);

    // Disconnect on input handle cleans up both col05 and col06
    hid.emit('disconnect', { device: col05 });
    assert.equal(col05.opened, false);
    assert.equal(col06.opened, false);
    assert.equal(svc.getDeviceStatus().connected, false);
    assert.equal(svc.getDeviceStatus().connection_mode, 'Disconnected');
  } finally {
    svc.cleanupDevice();
  }
});

test('HidService retries on explicit NACK, fails after 3 NACKs, and does not resend when GET_FEATURE 6 throws', async () => {
  // Case 1: NACK then ACK
  let ackCount = 0;
  const col06Retry = makeMockDevice({
    productId: PRODUCT_IDS.BLE,
    collections: [{ inputReports: [{ reportId: 4 }], featureReports: [{ reportId: 5 }, { reportId: 6 }] }],
    onReceiveFeatureReport: async (reportId) => {
      if (reportId === 5) return new DataView(new Uint8Array([5]).buffer);
      ackCount += 1;
      return new DataView(new Uint8Array([6, ackCount >= 2 ? 1 : 0]).buffer);
    },
  });
  const svc1 = new HidService({ hid: makeMockHid([col06Retry]), sleepFn: async () => {} });
  try {
    await svc1.init();
    const ok = await svc1.sendCommand(4, 1, [4]);
    assert.equal(ok, true);
    assert.equal(col06Retry.calls.filter((c) => c.op === 'sendFeatureReport').length, 2);
  } finally {
    svc1.cleanupDevice();
  }

  // Case 2: 3 consecutive NACKs throw
  const col06Nack = makeMockDevice({
    productId: PRODUCT_IDS.BLE,
    collections: [{ inputReports: [{ reportId: 4 }], featureReports: [{ reportId: 5 }, { reportId: 6 }] }],
    onReceiveFeatureReport: async (reportId) => {
      if (reportId === 5) return new DataView(new Uint8Array([5]).buffer);
      return new DataView(new Uint8Array([6, 0]).buffer);
    },
  });
  const svc2 = new HidService({ hid: makeMockHid([col06Nack]), sleepFn: async () => {} });
  try {
    await svc2.init();
    await assert.rejects(() => svc2.sendCommand(4, 1, [4]), /ACK status 0/);
    assert.equal(col06Nack.calls.filter((c) => c.op === 'sendFeatureReport').length, 3);
  } finally {
    svc2.cleanupDevice();
  }

  // Case 3: ACK read throws (driver unsupported) -> accepts write once without duplicate sends
  const col06NoAckRead = makeMockDevice({
    productId: PRODUCT_IDS.BLE,
    collections: [{ inputReports: [{ reportId: 4 }], featureReports: [{ reportId: 5 }, { reportId: 6 }] }],
    onReceiveFeatureReport: async (reportId) => {
      if (reportId === 6) throw new Error('Not supported');
      return new DataView(new Uint8Array([5]).buffer);
    },
  });
  const svc3 = new HidService({ hid: makeMockHid([col06NoAckRead]), sleepFn: async () => {} });
  try {
    await svc3.init();
    const ok = await svc3.sendCommand(4, 1, [4]);
    assert.equal(ok, true);
    assert.equal(col06NoAckRead.calls.filter((c) => c.op === 'sendFeatureReport').length, 1);
  } finally {
    svc3.cleanupDevice();
  }
});

test('HidService serializes concurrent sendCommand calls through ioQueue', async () => {
  let active = 0;
  let maxConcurrent = 0;
  const col04 = makeMockDevice({
    productId: PRODUCT_IDS.WIRELESS,
    collections: [{ inputReports: [{ reportId: 4 }], featureReports: [{ reportId: 5 }, { reportId: 6 }] }],
    onSendFeatureReport: async () => {
      active += 1;
      maxConcurrent = Math.max(maxConcurrent, active);
      await new Promise((r) => setTimeout(r, 15));
      active -= 1;
    },
  });
  const svc = new HidService({ hid: makeMockHid([col04]), sleepFn: async () => {} });
  try {
    await svc.init();
    await Promise.all([
      svc.sendCommand(2, 2, [0, 1]),
      svc.sendCommand(2, 18, [0, 1]),
      svc.sendCommand(3, 1, [255, 0, 0]),
    ]);
    assert.equal(maxConcurrent, 1);
  } finally {
    svc.cleanupDevice();
  }
});

test('matchesEchoReport validates report 188 echo framing and packet header bytes', () => {
  const pkt = buildCommandPacket(2, 0x41, 2, [1, 0x1F]);
  const validEcho = new DataView(new Uint8Array([188, 6, pkt[0], pkt[1], pkt[2], pkt[3], 1, 0x1F]).buffer);
  assert.equal(matchesEchoReport(validEcho, pkt), true);

  // Wrong seq
  const wrongSeq = new DataView(new Uint8Array([188, 6, pkt[0], pkt[1] + 1, pkt[2], pkt[3], 1, 0x1F]).buffer);
  assert.equal(matchesEchoReport(wrongSeq, pkt), false);

  // Wrong report ID
  const wrongRid = new DataView(new Uint8Array([189, 6, pkt[0], pkt[1], pkt[2], pkt[3], 1, 0x1F]).buffer);
  assert.equal(matchesEchoReport(wrongRid, pkt), false);

  // Truncated
  const shortEcho = new DataView(new Uint8Array([188, 6, pkt[0], pkt[1]]).buffer);
  assert.equal(matchesEchoReport(shortEcho, pkt), false);
});

test('HidService verifies Windows BLE hidbthle.sys false write error via echo report 188 and ACK 6', async () => {
  // Case 1: sendFeatureReport throws, but firmware received it (echo #188 matches, ACK #6 = 1)
  let lastPacket = null;
  let ackAvailable = 0;
  const col06Ble = makeMockDevice({
    productId: PRODUCT_IDS.BLE,
    collections: [
      {
        inputReports: [{ reportId: 4 }],
        featureReports: [
          { reportId: 5, items: [{ reportSize: 8, reportCount: 31 }] },
          { reportId: 6, items: [{ reportSize: 8, reportCount: 31 }] },
          { reportId: 188, items: [{ reportSize: 8, reportCount: 7 }] },
        ],
      },
    ],
    onSendFeatureReport: async (_rid, data) => {
      // Simulate hidbthle.sys delivering the command then throwing ERROR_INVALID_HANDLE
      lastPacket = data;
      ackAvailable = 1;
      throw new Error('Failed to write the feature report.');
    },
    onReceiveFeatureReport: async (reportId) => {
      if (reportId === 5) return new DataView(new Uint8Array([5]).buffer);
      if (reportId === 188) {
        return new DataView(
          new Uint8Array([188, 6, lastPacket[0], lastPacket[1], lastPacket[2], lastPacket[3], lastPacket[4], lastPacket[5]]).buffer
        );
      }
      const ack = ackAvailable;
      ackAvailable = 0; // consume-on-read like real firmware
      return new DataView(new Uint8Array([6, ack]).buffer);
    },
  });
  const svc1 = new HidService({ hid: makeMockHid([col06Ble]), sleepFn: async () => {} });
  try {
    await svc1.init();
    const ok = await svc1.sendCommand(2, 2, [1, 0x1F]);
    assert.equal(ok, true);
    assert.equal(col06Ble.calls.filter((c) => c.op === 'sendFeatureReport').length, 1);
  } finally {
    svc1.cleanupDevice();
  }

  // Case 2: sendFeatureReport throws and echo #188 does NOT match -> retries 3x and throws
  const col06Mismatch = makeMockDevice({
    productId: PRODUCT_IDS.BLE,
    collections: [
      {
        inputReports: [{ reportId: 4 }],
        featureReports: [{ reportId: 5 }, { reportId: 6 }, { reportId: 188 }],
      },
    ],
    onSendFeatureReport: async () => {
      throw new Error('Failed to write the feature report.');
    },
    onReceiveFeatureReport: async (reportId) => {
      if (reportId === 5) return new DataView(new Uint8Array([5]).buffer);
      if (reportId === 188) return new DataView(new Uint8Array([188, 6, 4, 99, 1, 0, 4, 255]).buffer);
      return new DataView(new Uint8Array([6, 0]).buffer);
    },
  });
  const svc2 = new HidService({ hid: makeMockHid([col06Mismatch]), sleepFn: async () => {} });
  try {
    await svc2.init();
    await assert.rejects(() => svc2.sendCommand(2, 2, [1, 0x1F]), /Failed to write the feature report/);
    assert.equal(col06Mismatch.calls.filter((c) => c.op === 'sendFeatureReport').length, 3);
  } finally {
    svc2.cleanupDevice();
  }

  // Case 3: echo #188 matches, but firmware explicitly returned ACK=0 -> retries and rejects
  let lastBadPacket = null;
  const col06Nack = makeMockDevice({
    productId: PRODUCT_IDS.BLE,
    collections: [
      {
        inputReports: [{ reportId: 4 }],
        featureReports: [{ reportId: 5 }, { reportId: 6 }, { reportId: 188 }],
      },
    ],
    onSendFeatureReport: async (_rid, data) => {
      lastBadPacket = data;
      throw new Error('Failed to write the feature report.');
    },
    onReceiveFeatureReport: async (reportId) => {
      if (reportId === 5) return new DataView(new Uint8Array([5]).buffer);
      if (reportId === 188) {
        return new DataView(
          new Uint8Array([188, 6, lastBadPacket[0], lastBadPacket[1], lastBadPacket[2], lastBadPacket[3], 0, 0]).buffer
        );
      }
      return new DataView(new Uint8Array([6, 0]).buffer);
    },
  });
  const svc3 = new HidService({ hid: makeMockHid([col06Nack]), sleepFn: async () => {} });
  try {
    await svc3.init();
    await assert.rejects(() => svc3.sendCommand(2, 2, [1, 0x1F]), /ACK status 0/);
    assert.equal(col06Nack.calls.filter((c) => c.op === 'sendFeatureReport').length, 3);
  } finally {
    svc3.cleanupDevice();
  }
});

test('HidService sendCommand reconnects without deadlocking ioQueue and shares in-flight connect', async () => {
  const { col05, col06 } = makeBlePair();
  let getDevicesCalls = 0;
  const hid = {
    ...makeMockHid([col05, col06]),
    async getDevices() {
      getDevicesCalls += 1;
      await new Promise((r) => setTimeout(r, 10));
      return [col05, col06];
    },
  };
  const svc = new HidService({ hid, sleepFn: async () => {} });
  try {
    // Device is disconnected initially; both concurrent sends must share one reconnect
    // and complete without deadlocking against connectDevice()'s pollStatusReport().
    const results = await Promise.all([
      svc.sendCommand(4, 1, [4]),
      svc.sendCommand(5, 1, [1]),
    ]);
    assert.deepEqual(results, [true, true]);
    assert.equal(getDevicesCalls, 1);
    assert.equal(col06.opened, true);
    assert.equal(col05.opened, true);
    assert.equal(col06.calls.filter((c) => c.op === 'receiveFeatureReport' && c.reportId === 5).length, 1);
    assert.equal(col06.calls.filter((c) => c.op === 'sendFeatureReport').length, 2);
  } finally {
    svc.cleanupDevice();
  }
});
