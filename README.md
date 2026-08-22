# XS Flow Control

[![GitHub Release](https://img.shields.io/github/v/release/SriviharReddy/xs-flow-control?style=flat-square&logo=github&color=blue)](https://github.com/SriviharReddy/xs-flow-control/releases/latest)
[![Build](https://img.shields.io/github/actions/workflow/status/SriviharReddy/xs-flow-control/release.yml?style=flat-square&logo=github-actions&label=build)](https://github.com/SriviharReddy/xs-flow-control/actions)
[![License: MIT](https://img.shields.io/badge/license-MIT-green?style=flat-square)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows-0078d4?style=flat-square&logo=windows)]()

**XS Flow Control** is a sleek, modern, open-source desktop companion application for **XS Flow series** wireless mice (including the Amkette Evo Fox XS Flow 2 Speed).

Built with **Tauri 2.0 (Rust) + React 18 + Vite**, it features a **Logitech Options+ inspired dark user interface** focused on efficiency, deep hardware customization, low latency, and aesthetic excellence.

> ⚠️ **Compatibility Note:** This app has been built and tested against the **XS Flow 2**. It may work with other mice in the XS Flow series, but has not been tested on them. Use on untested hardware at your own discretion.

### Connection Modes

| Mode | Status telemetry | Configuration writes |
| --- | --- | --- |
| Bluetooth LE | Battery, DPI stage, polling rate, sensor | Blocked by Windows BLE HID policy |
| USB | Supported | Expected; verify with your device |
| 2.4G dongle | Supported | Expected; verify with your device |

The Windows HID stack exposes BLE feature-report reads but rejects SET_REPORT
operations, including Chromium's direct `IOCTL_HID_SET_FEATURE` path. The app
detects this mode explicitly instead of showing controls that cannot be applied.

---

## 🌟 Key Features

* **Interactive Dual-View Blueprint**: Visual interactive key remapping with line indicators and active selection badges for all mouse buttons.
* **7-Stage Configurable DPI**: Multi-stage DPI switcher supporting custom stages, color swatches with custom color picker, and per-stage toggle.
* **Transport-Aware Performance Controls**: Polling Rate, Lift-Off Distance (LOD), Angle Snap, Motion Sync, and Ripple Control with explicit read-only handling over Bluetooth.
* **Power Management**: Auto-sleep timer configuration and real-time battery monitoring.
* **Dual Profiles**: Seamless profile switching between work and gaming configurations.
* **System Tray Support**: Closing the main window hides the app to the system tray — it keeps running in the background and can be restored with a single click.
* **Lightweight & Fast**: Powered by Rust backend with minimal memory footprint and instant startup time.

---

## 🛠️ Tech Stack

* **Frontend**: React 18, Vite, Lucide Icons, Vanilla CSS (Dark Logi Options+ design system)
* **Backend**: Rust, Tauri 2.0, HID API
* **Build Target**: Windows x64 / Cross-platform desktop app

---

## 📥 Download

Pre-built Windows installers are available on the [**Releases**](https://github.com/SriviharReddy/xs-flow-control/releases/latest) page.

> **SmartScreen warning:** Windows may show an "Unknown Publisher" warning since the installer is unsigned. Click **More info → Run anyway** to proceed — this is expected for open-source software without a paid code signing certificate.

---

## 🚀 Getting Started

### Prerequisites

* [Node.js](https://nodejs.org/) (v18 or higher)
* [Rust](https://www.rust-lang.org/tools/install) (latest stable)
* [C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) (for Windows compilation)

### Development

```bash
# Clone the repository
git clone https://github.com/SriviharReddy/xs-flow-control.git
cd xs-flow-control

# Install dependencies
npm install

# Run application in desktop development mode
npm run tauri dev
```

### Building for Production

```bash
# Build the production executable (generates installer in src-tauri/target/release/bundle/)
npm run tauri build
```

The compiled installer will be generated at `src-tauri/target/release/bundle/nsis/` (`.exe`) and `src-tauri/target/release/bundle/msi/` (`.msi`).

### Publishing a Release

Releases are built and published automatically via GitHub Actions. To cut a new release:

```bash
# Tag the commit with a version number
git tag v1.0.0
git push origin v1.0.0
```

This triggers the CI workflow which builds the Windows installer and creates a GitHub Release with the installer attached.

---

## ⚖️ Disclaimer & Trademark Notice

This project is an independent open-source community initiative and is **not** affiliated with, authorized, maintained, sponsored, or endorsed by Amkette or Allied Electronics & Magnetics Pvt. Ltd.

All product names, trademarks, registered trademarks, and logos used in this project are property of their respective owners. Mention of model names (such as *Amkette Evo Fox XS Flow 2 Speed*) is solely for compatibility identification under nominative fair use.

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).
