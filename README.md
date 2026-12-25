# XS Flow Control

<div align="center">
  <img src="src/assets/images/app_icon.svg" width="96" height="96" alt="XS Flow Control Logo" />
  <h3>Next-Generation Desktop Companion for XS Flow Mice</h3>
  <p>Engineered with a <strong>Precision Monochrome Studio</strong> interface with electric teal hardware indicators, powered by Chromium WebHID.</p>

  <p>
    <a href="https://github.com/SriviharReddy/xs-flow-control/releases/latest"><img src="https://img.shields.io/github/v/release/SriviharReddy/xs-flow-control?style=for-the-badge&logo=github&color=00E5A3&logoColor=black" alt="Latest Release" /></a>
    <a href="https://github.com/SriviharReddy/xs-flow-control/actions"><img src="https://img.shields.io/github/actions/workflow/status/SriviharReddy/xs-flow-control/release.yml?style=for-the-badge&logo=github-actions&label=Release&color=00B4D8" alt="Release CI Status" /></a>
    <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-white?style=for-the-badge" alt="License: MIT" /></a>
    <img src="https://img.shields.io/badge/Platform-Windows%2011%20%2F%2010-0078D4?style=for-the-badge&logo=windows&logoColor=white" alt="Platform: Windows" />
  </p>
</div>

---

## 📸 Interface Showcase

### Hardware Studio Blueprint Stage (`Buttons`)
Interactive key remapping with central studio illumination, laser hairline callout rays, glowing contact pins, and real-time Bluetooth LE telemetry.

<div align="center">
  <img src="docs/screenshots/buttons-view.webp" width="100%" alt="XS Flow Control - Hardware Blueprint Stage" />
</div>

<br/>

### Precision Performance Deck (`Performance`)
Multi-stage DPI switcher, fine-adjust precision scrub rail with notch markers, per-stage RGB LED color customizer (8 curated swatches + custom color wheel), and double-bezel sensor calibration bays.

<div align="center">
  <img src="docs/screenshots/performance-view.webp" width="100%" alt="XS Flow Control - Performance Deck" />
</div>

---

## 🌟 Key Highlights

* **Precision Monochrome Studio Design**: Matte carbon palette (`#09090B`), hairline-bordered machined containers, tabular numeric telemetry, and restrained Electric Teal (`#00E5A3`) hardware indicators.
* **Seamless WebHID Connectivity**: Zero third-party drivers or Win32 driver bridges needed. Communicates directly with mouse firmware using Chromium's native WebHID API (`navigator.hid`) with silent zero-prompt auto-pairing.
* **Full Transport Coverage**:
  * **Bluetooth Low Energy (BLE)**: Live battery telemetry, active stage monitoring, and configuration writes with vendor transmission pacing and firmware ACK verification.
  * **2.4G Wireless Dongle**: Full 1000Hz polling rate and rapid profile flashing.
  * **USB-C Cable**: Concurrent charging and zero-latency wired mode.
* **Interactive Per-Stage LED Color Picker**: Click any stage pill to customize the exact RGB color illuminated by the mouse scroll wheel and logo, featuring 8 curated hardware swatches and a full system color picker.
* **Dual-Axis DPI & Color Synchronization**: Replicates the vendor firmware protocol with X-axis and Y-axis tables and automatic LED color flashing.
* **Deep Sensor Tuning**:
  * Report Rate (Polling): Segmented pill switch (`125Hz`, `250Hz`, `500Hz`, `1000Hz`).
  * Lift-Off Distance (LOD): Segmented toggle (`Low 1mm` / `High 2mm`).
  * Sensor Calibration: Digital signal smoothing toggles for `Angle Snap`, `Motion Sync`, and `Ripple Control`.
  * Power Management: Idle sleep timer slider (`1 min` to `10 mins`).
* **On-Board Microcontroller Memory**: Save custom configuration presets locally or flash configurations directly into the mouse EEPROM hardware memory.
* **Persistent Settings State**: All stage counts, customized DPI values, and active selections are automatically saved in local storage and maintained across view transitions and app restarts.
* **Native Windows 11 Integration**:
  * Frameless 38px top title bar with app branding and live device status badge.
  * **System Tray with Live Hover Telemetry**: Hovering over the taskbar notification icon displays a multi-line card with Connection Mode, Battery Percentage (with charging state), and active DPI.
  * Context menu for single-click window restoration.

---

## 📡 Transport Compatibility

| Transport | Status Telemetry | Configuration Writes | Maximum Polling Rate |
| :--- | :---: | :---: | :---: |
| **Bluetooth LE (`0x026D`)** | Supported (Battery %, DPI, Polling) | Supported (Vendor Paced Sequence) | `250 Hz` (BLE hardware limit) |
| **2.4G Wireless Dongle (`0x026F`)** | Supported | Supported | `1000 Hz` |
| **USB-C Cable (`0x026E`)** | Supported | Supported | `1000 Hz` |

> ℹ️ **Device Access Note:** Under Windows, only one application can hold an active WebHID connection to a Bluetooth LE device at a time. If you have the vendor web app open in Google Chrome, close or disconnect that browser tab so XS Flow Control can communicate with the mouse.

---

## 🛠️ Architecture & Tech Stack

* **Desktop Runtime**: [Electron](https://www.electronjs.org/) (Chromium WebHID subsystem, silent session permission hooks, system tray, single-instance lock)
* **User Interface**: [React 18](https://react.dev/), [Vite](https://vitejs.dev/), [Lucide Icons](https://lucide.dev/)
* **Design System**: OLED Studio Design Tokens, Double-Bezel Hardware Architecture, Spring Motion Physics (`cubic-bezier(0.32, 0.72, 0, 1)`)
* **Packaging**: `electron-builder` (Windows x64 NSIS one-click installer)

---

## 📥 Download & Installation

Pre-compiled Windows installers are available on the [**Releases**](https://github.com/SriviharReddy/xs-flow-control/releases/latest) page.

1. Download **`XS.Flow.Control.Setup.2.1.0.exe`**.
2. Run the installer to set up the app and create desktop/start menu shortcuts.
3. Turn on your XS Flow mouse via Bluetooth, 2.4G dongle, or USB cable—the app connects automatically.

> ⚠️ **Windows SmartScreen Note:** Windows may display an *"Unknown Publisher"* warning because the installer is an open-source build without a paid corporate code-signing certificate. Click **More info → Run anyway** to proceed.

---

## 🚀 Building from Source

### Prerequisites

* [Node.js](https://nodejs.org/) (v20 or higher recommended)
* [npm](https://www.npmjs.com/) (v10 or higher)

### Setup & Development

```bash
# 1. Clone the repository
git clone https://github.com/SriviharReddy/xs-flow-control.git
cd xs-flow-control

# 2. Install dependencies
npm install

# 3. Start the Vite development server
npm run dev

# 4. In a separate terminal, launch the Electron app
npm run electron:dev
```

### Compiling the Windows Installer

```bash
npm run build
```

The compiled NSIS installer will be output to:
```
release/XS Flow Control Setup 2.1.0.exe
```

---

## ⚖️ Disclaimer & Trademark Notice

This project is an independent, open-source community initiative and is **not** affiliated with, authorized, maintained, sponsored, or endorsed by Amkette or Allied Electronics & Magnetics Pvt. Ltd.

All product names, trademarks, registered trademarks, and logos used in this project are property of their respective owners. Mention of model names (such as *Amkette Evo Fox XS Flow 2 Speed*) is solely for compatibility identification under nominative fair use.

---

## 📄 License

This project is open source and licensed under the [MIT License](LICENSE).
