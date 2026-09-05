# XS Flow Control

[![GitHub Release](https://img.shields.io/github/v/release/SriviharReddy/xs-flow-control?style=flat-square&logo=github&color=blue)](https://github.com/SriviharReddy/xs-flow-control/releases/latest)
[![Build](https://img.shields.io/github/actions/workflow/status/SriviharReddy/xs-flow-control/build.yml?style=flat-square&logo=github-actions&label=build)](https://github.com/SriviharReddy/xs-flow-control/actions)
[![License: MIT](https://img.shields.io/badge/license-MIT-green?style=flat-square)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows-0078d4?style=flat-square&logo=windows)]()

**XS Flow Control** is a sleek, modern, open-source desktop companion application for **XS Flow series** wireless mice (including the Amkette Evo Fox XS Flow 2 Speed).

Built with **Electron + React 18 + Vite + WebHID**, it features a **Logitech Options+ inspired OLED Studio interface** focused on efficiency, deep hardware customization, low latency, and aesthetic excellence.

> ⚠️ **Compatibility Note:** This app has been built and tested against the **XS Flow 2 Speed**. It may work with other mice in the XS Flow series, but has not been tested on them. Use on untested hardware at your own discretion.

### Connection Modes

| Mode | Status Telemetry | Configuration Writes | Notes |
| --- | --- | --- | --- |
| **Bluetooth LE** | Battery %, active DPI stage, polling rate, sensor | Supported via WebHID | Vendor sequence with pre-send delay and ACK verification |
| **2.4G Dongle** | Supported | Supported | Full speed, up to 1000Hz polling rate |
| **USB Cable** | Supported | Supported | Full speed, up to 1000Hz polling rate |

---

## 🌟 Key Features

* **Hardware Studio Blueprint Stage**: Interactive visual key remapping with central studio lighting, laser hairline SVG callout rays, and floating frosted tag capsules for all mouse buttons.
* **7-Stage Configurable DPI**: Multi-stage DPI switcher supporting custom stages, fine-adjust precision scrub rail with notch markers, and interactive stage LED color picker (8 curated hardware swatches + custom color wheel).
* **Dual-Axis DPI & Color Synchronization**: Replicates the vendor firmware protocol with X/Y dual-axis tables and LED color flashing.
* **Performance Tuning**: Segmented controls for Polling Rate (`125Hz` to `1000Hz`), Lift-Off Distance (LOD `1mm`/`2mm`), Angle Snap, Motion Sync, and Ripple Control.
* **Power Management**: Auto-sleep timer configuration and real-time battery percentage monitoring.
* **On-Board Memory Profiles**: Save custom configuration presets locally or flash configurations directly into the mouse microcontroller EEPROM.
* **System Tray Integration**:
  - Minimizes or closes to the Windows notification tray.
  - **Live Hardware Stats on Hover (Tooltip)**: Displays connection type, battery percentage, charging state, and active DPI on cursor hover.
  - Context menu with live hardware telemetry readout and quick restoration.
* **Custom Windows 11 TitleBar**: Frameless top bar with custom window controls, app branding, and live device connection badge.

---

## 🛠️ Tech Stack

* **Runtime**: Electron (Chromium WebHID, zero-prompt auto-pairing)
* **Frontend**: React 18, Vite, Plus Jakarta Sans, High-End Visual Design System (OLED Titanium palette, double-bezel cards, spring cubic-bezier motion)
* **Packaging**: `electron-builder` (Windows x64 NSIS installer)

---

## 📥 Download

Pre-built Windows installers are available on the [**Releases**](https://github.com/SriviharReddy/xs-flow-control/releases/latest) page.

> **SmartScreen warning:** Windows may show an "Unknown Publisher" warning since the installer is unsigned. Click **More info → Run anyway** to proceed — this is expected for open-source software without a paid code signing certificate.

---

## 🚀 Getting Started

### Prerequisites

* [Node.js](https://nodejs.org/) (v18 or higher)
* [npm](https://www.npmjs.com/) (v9 or higher)

### Development

```bash
# Clone the repository
git clone https://github.com/SriviharReddy/xs-flow-control.git
cd xs-flow-control

# Install dependencies
npm install

# Run frontend dev server
npm run dev

# In another terminal (or simultaneously), launch Electron
npm run electron:dev
```

### Building for Production

```bash
# Build production assets and the Windows installer (generates installer in release/)
npm run build
```

The compiled installer will be generated at `release/XS Flow Control Setup 2.0.0.exe`.

### Publishing a Release

Releases are built and published automatically via GitHub Actions. To cut a new release:

```bash
# Tag the commit with a version number
git tag v2.0.0
git push origin v2.0.0
```

This triggers the GitHub Actions release workflow which compiles the Windows installer and attaches it directly to a new GitHub Release.

---

## ⚖️ Disclaimer & Trademark Notice

This project is an independent open-source community initiative and is **not** affiliated with, authorized, maintained, sponsored, or endorsed by Amkette or Allied Electronics & Magnetics Pvt. Ltd.

All product names, trademarks, registered trademarks, and logos used in this project are property of their respective owners. Mention of model names (such as *Amkette Evo Fox XS Flow 2 Speed*) is solely for compatibility identification under nominative fair use.

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).
