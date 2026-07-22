# Mouse Connection Detection & UI Lockout Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add mouse connection detection and connection mode indicators (USB, 2.4G Dongle, Bluetooth, Disconnected) with clean SVG icons, and restrict setting edits when disconnected using warning banners, UI control lockouts, and pop-up toast alerts.

**Architecture:** Extend Rust `hid_manager.rs` to scan and detect connection mode (`USB`, `2.4G`, `BT`, `Disconnected`). Extend React `App.jsx` state and `Header.jsx` to render an SVG connection badge. Integrate a top warning banner and pop-up toast interceptor when any setting changes are attempted without a connected device.

**Tech Stack:** Rust (Tauri 2.0, hidapi), React 18, Vite, Vanilla CSS / Inline Styles.

## Global Constraints
- Target workspace: `d:\Dev\Stuff\xs_flow_app\.worktrees\feature-mouse-connection-detection`
- Target files: `src-tauri/src/protocol.rs`, `src-tauri/src/hid_manager.rs`, `src/components/Header.jsx`, `src/components/DisconnectedBanner.jsx`, `src/components/Toast.jsx`, `src/App.jsx`, `src/components/PointAndScroll.jsx`, `src/components/MouseBlueprint.jsx`, `src/components/ActionDrawer.jsx`, `src/components/Profiles.jsx`, `src/components/AppSettings.jsx`

---

### Task 1: Backend Connection Detection & Mode Reporting (Rust)

**Files:**
- Modify: `src-tauri/src/protocol.rs`
- Modify: `src-tauri/src/hid_manager.rs`

**Interfaces:**
- Consumes: `hidapi::HidApi`, `VID`, `PID_USB`, `PID_WIRELESS`
- Produces: Updated `DeviceStatus` struct with `connected: bool`, `connection_mode: String` (`"USB"`, `"2.4G"`, `"BT"`, `"Disconnected"`)

- [ ] **Step 1: Write unit tests in `src-tauri/src/protocol.rs` for `DeviceStatus` default connection values**

```rust
#[test]
fn test_default_device_status_connection() {
    let status = DeviceStatus::default();
    assert_eq!(status.connected, false);
    assert_eq!(status.connection_mode, "Disconnected");
}
```

- [ ] **Step 2: Run `cargo test` to verify unit tests**

Run: `cargo test --manifest-path src-tauri/Cargo.toml`
Expected: PASS

- [ ] **Step 3: Update `hid_manager.rs` scan and connect logic**

In `src-tauri/src/hid_manager.rs`:

```rust
pub fn scan_and_connect(&self) -> Option<HidDevice> {
    let mut guard = self.api.lock().unwrap();
    if let Some(ref mut api) = *guard {
        let _ = api.refresh_devices();
        for dev in api.device_list() {
            if dev.vendor_id() == VID {
                let mode = if dev.product_id() == PID_USB {
                    "USB".to_string()
                } else if dev.product_id() == PID_WIRELESS {
                    "2.4G".to_string()
                } else {
                    "BT".to_string()
                };

                if let Ok(device) = dev.open_device(api) {
                    let mut st = self.status.lock().unwrap();
                    st.connected = true;
                    st.connection_mode = mode;
                    return Some(device);
                }
            }
        }
    }
    let mut st = self.status.lock().unwrap();
    st.connected = false;
    st.connection_mode = "Disconnected".to_string();
    None
}
```

- [ ] **Step 4: Verify `cargo test` passes**

Run: `cargo test --manifest-path src-tauri/Cargo.toml`
Expected: PASS

- [ ] **Step 5: Commit changes**

```bash
git add src-tauri/src/protocol.rs src-tauri/src/hid_manager.rs
git commit -m "feat(rust): add hid connection mode detection and disconnected state"
```

---

### Task 2: SVG Icons & Sidebar Connection Badge Component (`Header.jsx`)

**Files:**
- Modify: `src/components/Header.jsx`

**Interfaces:**
- Consumes: `status: { connected: boolean, connection_mode: string, battery_level: number }`
- Produces: Connection Badge rendering SVG icon for USB, 2.4G, BT, or Disconnected.

- [ ] **Step 1: Add SVG Connection Icon components in `src/components/Header.jsx`**

```jsx
const UsbIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 2v6" />
    <path d="M6 8v3a6 6 0 0 0 12 0V8" />
    <rect x="9" y="2" width="6" height="4" rx="1" />
    <line x1="12" y1="17" x2="12" y2="22" />
  </svg>
);

const DongleIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="7" y="10" width="10" height="10" rx="2" />
    <rect x="9" y="4" width="6" height="6" />
    <line x1="12" y1="14" x2="12" y2="16" />
  </svg>
);

const BluetoothIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m7 7 10 10-5 5V2l5 5L7 17" />
  </svg>
);

const DisconnectedIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="8" x2="12" y2="12" />
    <line x1="12" y1="16" x2="12.01" y2="16" />
  </svg>
);
```

- [ ] **Step 2: Update Sidebar Footer in `Header.jsx` to display Connection Badge**

```jsx
const renderConnectionIcon = (mode, connected) => {
  if (!connected) return <DisconnectedIcon />;
  switch (mode) {
    case 'USB': return <UsbIcon />;
    case '2.4G': return <DongleIcon />;
    case 'BT': return <BluetoothIcon />;
    default: return <DisconnectedIcon />;
  }
};

{/* Bottom Section: Connection & Battery Badges */}
<div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingLeft: '4px' }}>
  {/* Connection Status Badge */}
  <div style={{
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: '#1E1E1E',
    border: `1px solid ${status?.connected ? '#2E2E2E' : '#7F1D1D'}`,
    padding: '6px 12px',
    borderRadius: '16px',
    fontSize: '12px',
    fontWeight: 600,
    color: status?.connected ? 'var(--text-primary)' : '#EF4444'
  }}>
    <span style={{
      width: '6px',
      height: '6px',
      borderRadius: '50%',
      backgroundColor: status?.connected ? '#10B981' : '#EF4444',
      display: 'inline-block'
    }} />
    <span style={{ display: 'flex', alignItems: 'center', color: status?.connected ? 'var(--accent-logi-teal)' : '#EF4444' }}>
      {renderConnectionIcon(status?.connection_mode, status?.connected)}
    </span>
    <span>{status?.connected ? status?.connection_mode : 'Disconnected'}</span>
  </div>

  {/* Battery Badge */}
  <div style={{
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    backgroundColor: '#1E1E1E',
    border: '1px solid #2E2E2E',
    padding: '6px 12px',
    borderRadius: '16px',
    fontSize: '12px',
    fontWeight: 700,
    color: status?.connected ? 'var(--text-primary)' : 'var(--text-secondary)'
  }}>
    <span>{status?.connected ? `${status?.battery_level ?? 100}%` : '--'}</span>
    <span style={{ color: status?.connected ? 'var(--accent-logi-teal)' : 'var(--text-secondary)' }}>⚡</span>
  </div>
</div>
```

- [ ] **Step 3: Test frontend build**

Run: `npm run build`
Expected: Build succeeds with 0 errors.

- [ ] **Step 4: Commit changes**

```bash
git add src/components/Header.jsx
git commit -m "feat(ui): add connection badge with SVG icons for USB, 2.4G, Bluetooth, and Disconnected"
```

---

### Task 3: Disconnected Warning Banner & Toast Components

**Files:**
- Create: `src/components/DisconnectedBanner.jsx`
- Create: `src/components/Toast.jsx`

**Interfaces:**
- `DisconnectedBanner`: Component rendered at top of main stage when disconnected.
- `Toast`: Component rendered at bottom right when user triggers an alert. Props: `message: string`, `onClose: () => void`.

- [ ] **Step 1: Create `src/components/DisconnectedBanner.jsx`**

```jsx
import React from 'react';

const WarningIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
    <line x1="12" y1="9" x2="12" y2="13" />
    <line x1="12" y1="17" x2="12.01" y2="17" />
  </svg>
);

export default function DisconnectedBanner() {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      backgroundColor: 'rgba(245, 158, 11, 0.1)',
      border: '1px solid rgba(245, 158, 11, 0.3)',
      padding: '12px 20px',
      borderRadius: '8px',
      margin: '16px 24px 0 24px',
      color: '#FBBF24',
      fontSize: '13px',
      fontWeight: 500
    }}>
      <WarningIcon />
      <span>
        <strong>Mouse Disconnected:</strong> Please connect your mouse via USB cable, 2.4G dongle, or Bluetooth to make settings changes.
      </span>
    </div>
  );
}
```

- [ ] **Step 2: Create `src/components/Toast.jsx`**

```jsx
import React, { useEffect } from 'react';

const AlertIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#EF4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <line x1="12" y1="8" x2="12" y2="12" />
    <line x1="12" y1="16" x2="12.01" y2="16" />
  </svg>
);

export default function Toast({ message, onClose }) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, 3000);
    return () => clearTimeout(timer);
  }, [onClose]);

  return (
    <div style={{
      position: 'fixed',
      bottom: '24px',
      right: '24px',
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      backgroundColor: '#1E1E1E',
      border: '1px solid #EF4444',
      padding: '14px 20px',
      borderRadius: '10px',
      boxShadow: '0 10px 25px rgba(0,0,0,0.5)',
      zIndex: 1000,
      color: 'var(--text-primary)',
      fontSize: '13px',
      fontWeight: 600,
      animation: 'fadeIn 0.2s ease-out'
    }}>
      <AlertIcon />
      <span>{message}</span>
      <button
        onClick={onClose}
        style={{
          background: 'none',
          border: 'none',
          color: 'var(--text-secondary)',
          cursor: 'pointer',
          marginLeft: '8px',
          fontSize: '14px'
        }}
      >
        ✕
      </button>
    </div>
  );
}
```

- [ ] **Step 3: Test frontend build**

Run: `npm run build`
Expected: PASS

- [ ] **Step 4: Commit changes**

```bash
git add src/components/DisconnectedBanner.jsx src/components/Toast.jsx
git commit -m "feat(ui): add DisconnectedBanner and Toast notification components"
```

---

### Task 4: Connect Guards, Intercept Handlers & Visual Lockout (`src/App.jsx` & Views)

**Files:**
- Modify: `src/App.jsx`
- Modify: `src/components/PointAndScroll.jsx`
- Modify: `src/components/ActionDrawer.jsx`
- Modify: `src/components/Profiles.jsx`
- Modify: `src/components/AppSettings.jsx`

**Interfaces:**
- Consumes: `status.connected`
- Produces: Intercepted handlers that trigger `showToast("Please connect mouse to change settings")` when `!status.connected`, plus greyed out styles.

- [ ] **Step 1: Update `src/App.jsx` with Toast state and disconnected guard wrapper**

Add state in `App.jsx`:
```jsx
const [toastMessage, setToastMessage] = useState(null);

const triggerDisconnectedNotice = () => {
  setToastMessage('⚠️ Mouse Not Connected — Please connect the mouse to apply settings.');
};
```

In `handleAssignAction`, `handleUpdateDpi`, `handleFlashHardware`:
```jsx
const handleAssignAction = async (buttonId, action) => {
  if (!status.connected) {
    triggerDisconnectedNotice();
    return;
  }
  setButtons(prev => ({
    ...prev,
    [buttonId]: { name: action.label, code: action.code }
  }));
  await invokeTauri('send_mouse_command', { cmdId: 2, payload: [1, ...action.code] });
};

const handleUpdateDpi = async (newSettings) => {
  if (!status.connected) {
    triggerDisconnectedNotice();
    return;
  }
  setStatus(newSettings);
  const dpiLow = newSettings.current_dpi & 0xFF;
  const dpiHigh = (newSettings.current_dpi >> 8) & 0xFF;
  await invokeTauri('send_mouse_command', { cmdId: 1, payload: [1, dpiLow, dpiHigh, 3, newSettings.lod] });
};

const handleFlashHardware = async (profile) => {
  if (!status.connected) {
    triggerDisconnectedNotice();
    return;
  }
  await invokeTauri('send_mouse_command', { cmdId: 15, payload: [1, 255] });
  alert(`Flashing profile "${profile.name}" directly to mouse EEPROM hardware memory...`);
};
```

Render `DisconnectedBanner` at top of main stage when `!status.connected`, and `Toast` when `toastMessage` is present.

- [ ] **Step 2: Update `PointAndScroll.jsx`, `Profiles.jsx`, `ActionDrawer.jsx`, `AppSettings.jsx` with container opacity & lockout handling**

When `!status.connected`, wrap containers with container style:
`style={{ opacity: status?.connected ? 1 : 0.65, pointerEvents: status?.connected ? 'auto' : 'none' }}`
And wrap container click handlers with `onAttemptChange` to trigger the toast alert if clicked.

- [ ] **Step 3: Test frontend build**

Run: `npm run build`
Expected: PASS

- [ ] **Step 4: Commit changes**

```bash
git add src/App.jsx src/components/PointAndScroll.jsx src/components/ActionDrawer.jsx src/components/Profiles.jsx src/components/AppSettings.jsx
git commit -m "feat(ui): protect settings changes with mouse connection guards, toast alerts, and visual lockout"
```

---

### Task 5: Final End-to-End Build & Test Verification

**Files:**
- None (verification phase)

- [ ] **Step 1: Run Rust unit tests**

Run: `cargo test --manifest-path src-tauri/Cargo.toml`
Expected: PASS (5 passed)

- [ ] **Step 2: Run Vite production build**

Run: `npm run build`
Expected: PASS (built in <3s)

- [ ] **Step 3: Verify git status is clean**

Run: `git status`
Expected: Working tree clean
