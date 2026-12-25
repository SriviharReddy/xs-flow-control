<div align="center">
  <img src="src/assets/images/app_icon.svg" width="88" height="88" alt="XS Flow Control Logo" />
  <h1>XS Flow Control</h1>
  <p>Open-source Windows desktop companion for <strong>XS Flow</strong> series wireless mice — built with Electron, React, and native WebHID.</p>

  <p>
    <a href="https://github.com/SriviharReddy/xs-flow-control/releases/latest"><img src="https://img.shields.io/github/v/release/SriviharReddy/xs-flow-control?style=flat-square&logo=github&color=00E5A3&labelColor=121217&logoColor=white" alt="Latest Release" /></a>
    <a href="https://github.com/SriviharReddy/xs-flow-control/actions"><img src="https://img.shields.io/github/actions/workflow/status/SriviharReddy/xs-flow-control/release.yml?style=flat-square&logo=github-actions&label=Release&color=00B4D8&labelColor=121217&logoColor=white" alt="Release CI Status" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-E4E7EC?style=flat-square&labelColor=121217" alt="License: MIT" /></a>
    <img src="https://img.shields.io/badge/Platform-Windows%2010%20%2F%2011-0078D4?style=flat-square&logo=windows&labelColor=121217&logoColor=white" alt="Platform: Windows" />
  </p>
</div>

---

## Interface

### Buttons
Interactive top and underside mapping for all 10 buttons with dot-grid studio backdrop, hover-synced leader lines, live search drawer, and instant EEPROM writes.

<div align="center">
  <img src="docs/screenshots/buttons-view.webp" width="100%" alt="XS Flow Control — Buttons view" />
</div>

### Performance
Multi-stage DPI deck (2–7 stages, 400–12,000 DPI in 50 DPI steps), per-stage scroll wheel LED colors, polling rate (capped at 250 Hz on BLE), lift-off distance, sleep timer, and sensor calibration toggles.

<div align="center">
  <img src="docs/screenshots/performance-view.webp" width="100%" alt="XS Flow Control — Performance view" />
</div>

---

## Features

- **Zero-Driver WebHID** — Talks directly to the mouse (`VID 0x04F3`) through Chromium's `navigator.hid` with silent auto-pairing and no external driver installation.
- **Reliable Bluetooth LE Writes** — Handles BLE's split HID-over-GATT collection topology (`col05` input report `#4`, `col06` feature reports `#5`/`#6`/`#188`), serializes GATT I/O through a single queue, and verifies writes via echo report `#188` (`0xBC`) + consume-on-read ACK `#6` to work around Windows `hidbthle.sys` false write errors.
- **Full Performance & Sensor Control** — DPI stage tables, LED indicator colors (8 swatches + custom picker), polling rate (`125` / `250` / `500` / `1000 Hz`), lift-off distance (`1 mm` / `2 mm`), sleep timer (`1–10 min`), `Angle Snap`, `Motion Sync`, and `Ripple Control`.
- **Profile Snapshots & EEPROM Flashing** — Capture your current buttons, DPI table, polling rate, and sensor settings locally with summary chips, or flash directly to on-board mouse memory.
- **Built-in HID / BLE Diagnostics** — Inspect detected `0x04F3` collections, report lengths, split/combined topology, and live TX/RX/ACK logs in **Settings**, with one-click JSON export.
- **Precision Monochrome Studio UI** — Matte carbon `#09090B` surfaces, hairline borders, `tabular-nums` telemetry readouts, and restrained electric teal `#00E5A3` hardware indicators.
- **Windows Integration** — Frameless `38px` title bar, single-instance lock, close-to-tray and start-with-Windows toggles, and a system tray tooltip displaying live mode, battery %, charging state, and active DPI.

---

## Supported Transports

| Transport | Product ID | Telemetry | Configuration Writes | Max Polling Rate |
| :--- | :---: | :---: | :---: | :---: |
| **Bluetooth LE** | `0x026D` | Battery %, DPI stage, polling, sensor | Verified via echo `#188` + ACK `#6` | `250 Hz` (BLE limit) |
| **2.4G Dongle** | `0x026F` | Battery %, DPI stage, polling, sensor | Direct + ACK `#6` | `1000 Hz` |
| **USB-C Wired** | `0x026E` | Battery %, DPI stage, polling, sensor | Direct + ACK `#6` | `1000 Hz` |

> **Note:** On Windows, close or disconnect the vendor web app tab in Chrome/Edge while using XS Flow Control so both apps don't contend for the same BLE HID session.

---

## Installation

1. Download **`XS.Flow.Control.Setup.2.1.1.exe`** from the [latest release](https://github.com/SriviharReddy/xs-flow-control/releases/latest).
2. Run the installer.
3. Connect your XS Flow mouse over Bluetooth, 2.4G dongle, or USB-C — the app detects and connects automatically.

> **Windows SmartScreen:** Because this is an unsigned open-source build, Windows may show an *"Unknown Publisher"* prompt. Choose **More info → Run anyway** to install.

---

## Development

**Prerequisites:** [Node.js](https://nodejs.org/) v20+ (v24 used in CI) and npm v10+.

```bash
# Clone and install dependencies
git clone https://github.com/SriviharReddy/xs-flow-control.git
cd xs-flow-control
npm ci

# Run unit tests (Node built-in test runner)
npm test

# Start Vite dev server (terminal 1) and Electron (terminal 2)
npm run dev
npm run electron:dev

# Build production renderer + Windows NSIS installer
npm run build
```

The installer is written to:

```text
release/XS Flow Control Setup 2.1.1.exe
```

### Project Layout

```text
electron/                  Main process, preload bridge, tray, and app icons
src/
  assets/images/           App icon (SVG/PNG) and hardware photography
  components/              TitleBar, Header (sidebar), MouseBlueprint,
                           ActionDrawer, PointAndScroll, Profiles,
                           AppSettings, HidDiagnostics, Toast
  services/hidService.js   WebHID transport, split-BLE handling, protocol & logs
  styles/theme.css         Design tokens and shared styles
tests/hidService.test.js   Node unit tests for protocol, selection, queue & BLE echo
.github/workflows/         release.yml (Windows NSIS build & publish on v* tags)
```

---

## Tech Stack

- [Electron](https://www.electronjs.org/) — desktop shell, WebHID permissions, tray, `electron-builder` NSIS packaging
- [React 18](https://react.dev/) & [Vite](https://vitejs.dev/) — UI and bundling
- [Lucide Icons](https://lucide.dev/) — consistent monochrome line iconography
- `node:test` — zero-dependency unit test suite

---

## Disclaimer

This is an independent, open-source community project and is **not** affiliated with, sponsored by, or endorsed by Amkette or Allied Electronics & Magnetics Pvt. Ltd. All product names and trademarks belong to their respective owners and are used solely to identify hardware compatibility.

## License

[MIT](LICENSE)
