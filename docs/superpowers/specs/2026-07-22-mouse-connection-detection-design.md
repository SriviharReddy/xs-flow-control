# Design Spec: Mouse Connection Detection & UI Lockout

## Goal & Summary
Add mouse connection detection and mode indication (USB Cable, 2.4G Dongle, Bluetooth, Disconnected) to the **XS Flow Control** application. Protect hardware setting changes by showing a clear warning banner, greying out interactive controls, displaying toast alerts on interaction attempts, and enforcing backend connection guards when the mouse is disconnected.

---

## 1. Connection Detection & Backend Logic (`src-tauri`)

### Device Status Model (`src-tauri/src/protocol.rs`)
- `DeviceStatus` struct fields:
  - `connected: bool`
  - `connection_mode: String` — Values: `"USB"`, `"2.4G"`, `"BT"`, `"Disconnected"`

### HID Scan Logic (`src-tauri/src/hid_manager.rs`)
- Scan HID device list for Vendor ID (`VID` = `0x04F3`):
  - Product ID `PID_USB` (`0x026E`) → Mode: `"USB"`
  - Product ID `PID_WIRELESS` (`0x026F`) → Mode: `"2.4G"`
  - Any other matching device → Mode: `"BT"`
- On successful device open: `st.connected = true`, `st.connection_mode = mode`
- On failure to find or open device: `st.connected = false`, `st.connection_mode = "Disconnected"`
- In `send_command`: Check `scan_and_connect()`. If `None`, return `Err("Mouse not connected")`.

---

## 2. Sidebar Connection Status Indicator (`src/components/Header.jsx`)

### Custom SVG Icons
Implement standalone SVG components inside `Header.jsx`:
- **USB Plug Icon:** Cable connector design for `"USB"`.
- **2.4G Wireless Dongle Icon:** Dongle shape with wireless waves for `"2.4G"`.
- **Bluetooth Icon:** Official Bluetooth rune design for `"BT"`.
- **Disconnected Icon:** Warning alert triangle / severed signal icon for `"Disconnected"`.

### Sidebar Bottom Section Layout
- In the sidebar footer, render the **Connection Badge** next to the **Battery Badge**:
  - Active Connection Badge: Light green status dot (`#10B981`), SVG mode icon, and mode label (`USB`, `2.4G`, `BT`).
  - Disconnected Badge: Red status dot (`#EF4444`), Disconnected SVG icon, label `Disconnected`, and muted styling.

---

## 3. Disconnected UI Lockout & Notifications (`src/`)

### 1. Warning Banner (`src/components/DisconnectedBanner.jsx`)
- Rendered at the top of the main stage when `status.connected === false`.
- **Styling:** Dark amber theme (`rgba(245, 158, 11, 0.1)` background, `#F59E0B` border & text, alert icon).
- **Message:** *"Mouse Disconnected — Please connect your mouse via USB cable, 2.4G dongle, or Bluetooth to modify settings."*

### 2. Toast Notification (`src/components/Toast.jsx`)
- Floating toast alert positioned at the bottom right.
- Appears whenever the user attempts an interactive action (button re-assignment, DPI slide, toggle switch, profile flash) while disconnected.
- **Message:** *"⚠️ Mouse Not Connected — Please connect the mouse to apply settings."*
- Auto-dismisses after 3 seconds.

### 3. UI Control Lockout
- Apply visual disabling (`opacity: 0.6`, `cursor: not-allowed`, `pointer-events: none` on interactive containers with intercept wrappers) to:
  - `MouseBlueprint.jsx` & `ActionDrawer.jsx` (Button reassignment)
  - `PointAndScroll.jsx` (DPI sliders, polling rate, LOD)
  - `Profiles.jsx` (Flash to Hardware)
  - `AppSettings.jsx` (Mouse config updates)

---

## 4. Verification Plan

### Automated Tests
- Run `cargo test` in `src-tauri/` to ensure Rust unit tests pass without breakage.

### Manual Verification
- Test disconnected state: Verify sidebar badge shows "Disconnected", top warning banner appears, controls are greyed out, and clicking triggers the toast notification.
- Test connected state (USB / 2.4G / BT): Verify status badge updates live, controls unlock, top banner hides, and IPC commands execute cleanly.
