<div align="center">
  <img src="src/assets/images/app_icon.svg" width="88" height="88" alt="XS Flow Control Logo" />
  <h1>XS Flow Control</h1>
  <p>Lightweight Windows companion for <strong>XS Flow</strong> series wireless mice — built with <strong>Tauri 2</strong>, Rust, and React.</p>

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
  <img src="docs/screenshots/buttons-v2.webp" width="100%" alt="XS Flow Control — Buttons view" />
</div>

### Performance
Multi-stage DPI deck (2–7 stages, 400–12,000 DPI in 50 DPI steps), per-stage scroll wheel LED colors, polling rate (capped at 250 Hz on BLE), lift-off distance, sleep timer, and sensor calibration toggles.

<div align="center">
  <img src="docs/screenshots/performance-v2.webp" width="100%" alt="XS Flow Control — Performance view" />
</div>

---

## Highlights

- **Tiny Native Footprint** — **~2.2 MB** NSIS installer (down from ~109 MB on Electron) using Windows WebView2 and pure Win32 HID in Rust — no bundled Chromium, no external drivers, zero `hidapi` dependency.
- **Verified Bluetooth LE Writes** — Handles BLE's split HID-over-GATT collection topology (`col05` input report `#4`, `col06` feature reports `#5`/`#6`/`#188`) and verifies every write via echo report `#188` (`0xBC`) + consume-on-read ACK `#6` to work around Windows `hidbthle.sys` returning `ERROR_INVALID_HANDLE` after successful execution.
- **Non-Blocking Async Architecture** — All Win32 HID polling and writes execute on Tokio's blocking pool with instant poll preemption when a user click queues a write.
- **Full Performance & Sensor Control** — DPI stage tables, LED indicator colors (8 swatches + custom picker), polling rate (`125` / `250` / `500` / `1000 Hz`), lift-off distance (`1 mm` / `2 mm`), sleep timer (`1–10 min`), `Angle Snap`, `Motion Sync`, and `Ripple Control`.
- **Profile Snapshots & EEPROM Flashing** — Capture buttons, DPI table, polling rate, and sensor settings locally with summary chips, or flash directly to on-board mouse memory.
- **Built-in HID / BLE Diagnostics** — Inspect detected `0x04F3` collections, report lengths, topology, and live TX/RX/ACK logs in **Settings**, with one-click JSON export.
- **Precision Monochrome Studio UI** — Matte carbon `#09090B` surfaces, hairline borders, `tabular-nums` telemetry readouts, and restrained electric teal `#00E5A3` hardware indicators.
- **Windows Integration** — Frameless `38px` title bar, close-to-tray and start-with-Windows toggles (`HKCU\...\Run`), and live system tray tooltip telemetry.

---

## Supported Transports

| Transport | Product ID | Telemetry | Configuration Writes | Max Polling Rate |
| :--- | :---: | :---: | :---: | :---: |
| **Bluetooth LE** | `0x026D` | Battery %, DPI stage, polling, sensor | Verified via echo `#188` + ACK `#6` | `250 Hz` (BLE limit) |
| **2.4G Dongle** | `0x026F` | Battery %, DPI stage, polling, sensor | Direct + ACK `#6` | `1000 Hz` |
| **USB-C Wired** | `0x026E` | Battery %, DPI stage, polling, sensor | Direct + ACK `#6` | `1000 Hz` |

> **Note:** On Windows, close any open vendor web-app tab in Chrome/Edge while using XS Flow Control so both apps don't contend for the same BLE session.

---

## Installation

1. Download **`XS.Flow.Control_2.2.0_x64-setup.exe`** (or `XS Flow Control_2.2.0_x64-setup.exe`) from the [latest release](https://github.com/SriviharReddy/xs-flow-control/releases/latest).
2. Run the installer (requires WebView2, pre-installed on Windows 11 and updated Windows 10).
3. Connect your XS Flow mouse over Bluetooth, 2.4G dongle, or USB-C — the app detects and connects automatically.

> **Windows SmartScreen:** Because this is an unsigned open-source build, Windows may show an *"Unknown Publisher"* prompt. Choose **More info → Run anyway** to install.

---

## Development

**Prerequisites:** [Node.js](https://nodejs.org/) v20+, npm v10+, and [Rust](https://rustup.rs/) (stable MSVC toolchain).

```bash
# Clone and install frontend dependencies
git clone https://github.com/SriviharReddy/xs-flow-control.git
cd xs-flow-control
npm ci

# Run frontend and Rust unit tests
npm test
cargo test --manifest-path src-tauri/Cargo.toml

# Run live BLE hardware checks (mouse connected)
XS_FLOW_LIVE=1 cargo test --manifest-path src-tauri/Cargo.toml -- --nocapture

# Develop with hot reload
npm run tauri:dev

# Build production executable + NSIS installer
npm run tauri:build
```

The installer is written to:

```text
src-tauri/target/release/bundle/nsis/XS Flow Control_2.2.0_x64-setup.exe
```

### Project Layout

```text
src-tauri/
  src/
    main.rs          Tauri 2 commands (async spawn_blocking), tray, frameless window
    hid_manager.rs   Pure Win32 HID: split-BLE overlapped IO, echo #188 verify & logs
    protocol.rs      Packet framing, checksum, sequence counter & echo validation
    config.rs        Per-user JSON config & Windows Run-key autostart
  icons/             Desktop PNG/ICO icon assets
src/
  assets/images/     App icon (SVG/PNG) and hardware photography
  components/        TitleBar, Header (sidebar), MouseBlueprint, ActionDrawer,
                     PointAndScroll, Profiles, AppSettings, HidDiagnostics, Toast
  services/
    platform.js      Tauri 2 IPC bridge
    hidService.js    Unified HID service (Tauri runtime + WebHID test helpers)
  styles/theme.css   Precision monochrome design tokens
tests/               Node unit tests for protocol, selection, queue & BLE echo
.github/workflows/   release.yml (tests + Tauri 2 Windows NSIS release on v* tags)
```

---

## Tech Stack

- [Tauri 2](https://v2.tauri.app/) & [Rust](https://www.rust-lang.org/) — native shell, system tray, Win32 HID, NSIS packaging
- [React 18](https://react.dev/) & [Vite](https://vitejs.dev/) — UI and bundling
- [Lucide Icons](https://lucide.dev/) — monochrome line iconography
- `node:test` & `cargo test` — frontend and backend unit test suites

---

## Disclaimer

This is an independent, open-source community project and is **not** affiliated with, sponsored by, or endorsed by Amkette or Allied Electronics & Magnetics Pvt. Ltd. All product names and trademarks belong to their respective owners and are used solely to identify hardware compatibility.

## License

[MIT](LICENSE)
