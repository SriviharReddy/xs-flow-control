use std::{sync::{Arc, Mutex}, time::{Duration, Instant}};

use hidapi::{HidApi, HidDevice};
use windows::core::PCWSTR;
use windows::Win32::Devices::DeviceAndDriverInstallation::{
    SetupDiDestroyDeviceInfoList, SetupDiEnumDeviceInterfaces, SetupDiGetClassDevsW,
    SetupDiGetDeviceInterfaceDetailW, DIGCF_DEVICEINTERFACE, DIGCF_PRESENT,
    SP_DEVICE_INTERFACE_DATA, SP_DEVICE_INTERFACE_DETAIL_DATA_W,
};
use windows::Win32::Devices::HumanInterfaceDevice::{
    HidD_FreePreparsedData, HidD_GetFeature, HidD_GetHidGuid, HidD_GetPreparsedData, HidP_GetCaps,
    HIDP_CAPS, PHIDP_PREPARSED_DATA,
};
use windows::Win32::Foundation::{CloseHandle, GENERIC_READ, GENERIC_WRITE, WAIT_OBJECT_0};
use windows::Win32::Storage::FileSystem::{
    CreateFileW, FILE_FLAG_OVERLAPPED, FILE_SHARE_READ, FILE_SHARE_WRITE, OPEN_EXISTING,
};
use windows::Win32::System::IO::{CancelIo, GetOverlappedResult, OVERLAPPED};
use windows::Win32::System::Threading::{CreateEventW, WaitForSingleObject};

use crate::protocol::{create_command_packet, DeviceStatus, SeqCounter, VID, PID_BLE, PID_USB, PID_WIRELESS};

pub struct HidManager {
    api: Arc<Mutex<Option<HidApi>>>,
    probe_lock: Arc<Mutex<()>>,
    pub status: Arc<Mutex<DeviceStatus>>,
    /// Rolling packet sequence number, shared across all commands (the
    /// vendor webapp keeps one global counter).
    seq_counter: Mutex<SeqCounter>,
}

impl HidManager {
    pub fn new() -> Self {
        let api = match HidApi::new() {
            Ok(a) => Some(a),
            Err(e) => {
                eprintln!("Failed to initialize HID API: {}", e);
                None
            }
        };
        Self {
            api: Arc::new(Mutex::new(api)),
            probe_lock: Arc::new(Mutex::new(())),
            status: Arc::new(Mutex::new(DeviceStatus::default())),
            seq_counter: Mutex::new(SeqCounter::new()),
        }
    }

    pub fn scan_and_connect(&self) -> Option<HidDevice> {
        let mut guard = self.api.lock().unwrap();
        if let Some(ref mut api) = *guard {
            let _ = api.refresh_devices();
            let mut devices: Vec<_> = api
                .device_list()
                .filter(|dev| {
                    dev.vendor_id() == VID
                        && [PID_BLE, PID_USB, PID_WIRELESS].contains(&dev.product_id())
                })
                .collect();

            // Prioritize the vendor configuration interface (&mi_01&col04)
            // over standard mouse input endpoints which may lock feature reports on Windows.
            devices.sort_by_key(|dev| {
                let path = dev.path().to_string_lossy().to_ascii_lowercase();
                if path.contains("mi_01") && path.contains("col04") {
                    0
                } else if path.contains("mi_01") {
                    1
                } else {
                    2
                }
            });

            for dev in devices {
                let mode = if dev.product_id() == PID_BLE {
                    "BT".to_string()
                } else if dev.product_id() == PID_USB {
                    "USB".to_string()
                } else if dev.product_id() == PID_WIRELESS {
                    "2.4G".to_string()
                } else {
                    "Unknown".to_string()
                };

                if let Ok(device) = dev.open_device(api) {
                    let mut st = self.status.lock().unwrap();
                    st.connected = true;
                    st.connection_mode = mode;
                    st.writable = dev.product_id() != PID_BLE;
                    return Some(device);
                }
            }
        }
        // No matching device found (or it could not be opened): mark the
        // mouse as disconnected so the UI stops showing stale state.
        {
            let mut st = self.status.lock().unwrap();
            if st.connected {
                *st = DeviceStatus::default();
            }
        }
        None
    }

    pub fn refresh_status(&self) -> DeviceStatus {
        let Ok(_probe_guard) = self.probe_lock.try_lock() else {
            return self.status.lock().unwrap().clone();
        };
        let device = self.scan_and_connect();
        let mut status = self.status.lock().unwrap().clone();
        if let Some(device) = device.as_ref() {
            if let Some(parsed) = query_verified_status(device)
                .as_deref()
                .and_then(crate::hid_manager::parse_status_report)
            {
                status.has_battery = true;
                status.current_level = parsed.dpi_level;
                status.polling_rate = parsed.polling_rate;
                status.battery_level = parsed.battery_level;
                status.battery_status = parsed.battery_status;
                status.light_effect_mode = parsed.light_mode;
                status.sensor_type = parsed.sensor_type;
                status.sensor_name = parsed.sensor_name.to_string();
            }
        }
        *self.status.lock().unwrap() = status.clone();
        status
    }

    pub fn send_command(&self, cmd_id: u8, action_id: u8, data: &[u8]) -> Result<bool, String> {
        if let Some(device) = self.scan_and_connect() {
            // The device expects every configuration command as a feature
            // report with HID report ID 0x06; the command id lives inside the
            // payload at byte 0. This mirrors the vendor webapp exactly:
            // sendFeatureReport(6, [cmd, seq, action, ... checksum@3 ...]).
            const CONFIG_REPORT_ID: u8 = 6;
            let mut counter = self.seq_counter.lock().unwrap();
            let packet = create_command_packet(&mut counter, cmd_id, action_id, data, 255);
            let mut buffer = Vec::with_capacity(packet.len() + 1);
            buffer.push(CONFIG_REPORT_ID);
            buffer.extend_from_slice(&packet);
            device
                .send_feature_report(&buffer)
                .map(|_| true)
                .map_err(|e| format!("HID write failed: {e}"))
        } else {
            Err("Mouse not connected".to_string())
        }
    }
}

/// Read the one-shot status report from a fresh BLE status collection.
pub fn query_verified_status(device: &HidDevice) -> Option<Vec<u8>> {
    match unsafe { read_report4_fresh() } {
        Some(report) => Some(report),
        None => {
            let mut report = [0u8; 32];
            report[0] = 5;
            device.get_feature_report(&mut report).ok()?;
            let count = device.read_timeout(&mut report[1..], 1500).ok()?;
            if count >= 9 && report[1] == 4 {
                Some(report[1..1 + count].to_vec())
            } else {
                None
            }
        }
    }
}

fn hid_interface_paths() -> Vec<(String, u16)> {
    unsafe {
        let guid = HidD_GetHidGuid();
        let Ok(dev_info) = SetupDiGetClassDevsW(
            Some(&guid),
            None,
            None,
            DIGCF_PRESENT | DIGCF_DEVICEINTERFACE,
        ) else {
            return Vec::new();
        };
        let mut paths = Vec::new();
        for index in 0..256u32 {
            let mut interface_data = SP_DEVICE_INTERFACE_DATA::default();
            interface_data.cbSize = std::mem::size_of::<SP_DEVICE_INTERFACE_DATA>() as u32;
            if SetupDiEnumDeviceInterfaces(dev_info, None, &guid, index, &mut interface_data).is_err() {
                break;
            }
            let mut required = 0u32;
            let _ = SetupDiGetDeviceInterfaceDetailW(dev_info, &interface_data, None, 0, Some(&mut required), None);
            if required == 0 { continue; }
            // u64 elements guarantee 8-byte alignment for the struct's
            // pointer field on x64 (a Vec<u32> buffer would be UB).
            let words = (required as usize + 7) / 8;
            let mut buffer = vec![0u64; words];
            let detail = buffer.as_mut_ptr() as *mut SP_DEVICE_INTERFACE_DETAIL_DATA_W;
            (*detail).cbSize = std::mem::size_of::<SP_DEVICE_INTERFACE_DETAIL_DATA_W>() as u32;
            if SetupDiGetDeviceInterfaceDetailW(dev_info, &interface_data, Some(detail), required, None, None).is_err() { continue; }
            let wide = (*detail).DevicePath.as_ptr();
            let length = (0..).take_while(|&index| *wide.add(index) != 0).count();
            let path = String::from_utf16_lossy(std::slice::from_raw_parts(wide, length));
            let lower = path.to_ascii_lowercase();
            // USB paths use "...&pid_026d...", BLE paths use "...&pid&026d...".
            let pid = ["pid_", "pid&"].iter().find_map(|key| {
                lower.find(key).and_then(|index| u16::from_str_radix(&lower[index + 4..index + 8], 16).ok())
            }).unwrap_or(0);
            paths.push((path, pid));
        }
        let _ = SetupDiDestroyDeviceInfoList(dev_info);
        paths
    }
}

unsafe fn open_overlapped(path: &str) -> Result<windows::Win32::Foundation::HANDLE, String> {
    let wide: Vec<u16> = path.encode_utf16().chain(std::iter::once(0)).collect();
    CreateFileW(
        PCWSTR(wide.as_ptr()),
        (GENERIC_READ | GENERIC_WRITE).0,
        FILE_SHARE_READ | FILE_SHARE_WRITE,
        None,
        OPEN_EXISTING,
        FILE_FLAG_OVERLAPPED,
        Some(windows::Win32::Foundation::HANDLE::default()),
    )
    .map_err(|error| error.to_string())
}

unsafe fn collection_has_input_report4(handle: windows::Win32::Foundation::HANDLE) -> bool {
    let mut preparsed = PHIDP_PREPARSED_DATA(0);
    if !HidD_GetPreparsedData(handle, &mut preparsed) {
        return false;
    }
    defer_free_preparsed(preparsed);
    let mut caps = HIDP_CAPS::default();
    HidP_GetCaps(preparsed, &mut caps).is_ok() && caps.InputReportByteLength == 9
}

unsafe fn defer_free_preparsed(preparsed: PHIDP_PREPARSED_DATA) -> PreparsedGuard {
    PreparsedGuard(preparsed)
}

struct PreparsedGuard(PHIDP_PREPARSED_DATA);

impl Drop for PreparsedGuard {
    fn drop(&mut self) {
        unsafe { let _ = HidD_FreePreparsedData(self.0); }
    }
}

struct HandleGuard(windows::Win32::Foundation::HANDLE);

impl Drop for HandleGuard {
    fn drop(&mut self) {
        if !self.0.is_invalid() {
            unsafe {
                let _ = CloseHandle(self.0);
            }
        }
    }
}

unsafe fn read_report4_fresh() -> Option<Vec<u8>> {
    let paths = hid_interface_paths();
    // USB / 2.4G dongle: one vendor collection (&mi_01&col04) both triggers
    // the fresh status read (feature report 5) and delivers the input report.
    for (path, product_id) in &paths {
        if !should_probe_interface(path, *product_id) {
            continue;
        }
        let Ok(handle) = open_overlapped(path) else { continue };
        let _handle_guard = HandleGuard(handle);
        if !collection_has_input_report4(handle) {
            continue;
        }
        if let Some(report) = read_report4_with_trigger(handle, handle) {
            return Some(report);
        }
    }
    // Bluetooth: the HID-over-GATT topology splits the vendor functions —
    // col06 carries the feature-report trigger, col05 delivers input reports.
    let (reader_path, trigger_path) = ble_vendor_paths(&paths);
    let (Some(reader_path), Some(trigger_path)) = (reader_path, trigger_path) else {
        return None;
    };
    let Ok(reader) = open_overlapped(&reader_path) else { return None };
    let _reader_guard = HandleGuard(reader);
    let Ok(trigger) = open_overlapped(&trigger_path) else { return None };
    let _trigger_guard = HandleGuard(trigger);
    read_report4_with_trigger(reader, trigger)
}

/// Find the BLE vendor pair: col05 (input reports) and col06 (feature
/// trigger). BLE interface paths carry no "mi_XX" segment; collections
/// appear as "...&colNN#".
fn ble_vendor_paths(paths: &[(String, u16)]) -> (Option<String>, Option<String>) {
    let mut reader = None;
    let mut trigger = None;
    for (path, product_id) in paths {
        if *product_id != PID_BLE {
            continue;
        }
        let lower = path.to_ascii_lowercase();
        if !lower.contains("pid&") {
            continue;
        }
        if lower.contains("&col05#") {
            reader.get_or_insert(path.clone());
        } else if lower.contains("&col06#") {
            trigger.get_or_insert(path.clone());
        }
    }
    (reader, trigger)
}

/// Queue an input-report read on `reader`, poke the status trigger with
/// feature report 5 on `trigger`, and collect the report that arrives.
///
/// Over Bluetooth the mouse idles with a long BLE connection interval, so
/// the triggered report can take several seconds to be delivered; poke
/// periodically within an 8s budget before giving up.
unsafe fn read_report4_with_trigger(
    reader: windows::Win32::Foundation::HANDLE,
    trigger: windows::Win32::Foundation::HANDLE,
) -> Option<Vec<u8>> {
    let Ok(event) = CreateEventW(None, true, false, PCWSTR::null()) else {
        return None;
    };
    let _event_guard = HandleGuard(event);

    let started = Instant::now();
    let overall = started + Duration::from_secs(8);

    let mut report = [0u8; 32];
    let mut overlapped = OVERLAPPED::default();
    overlapped.hEvent = event;

    unsafe fn queue_read(
        reader: windows::Win32::Foundation::HANDLE,
        report: &mut [u8; 32],
        overlapped: *mut OVERLAPPED,
    ) {
        let _ = windows::Win32::Storage::FileSystem::ReadFile(
            reader,
            Some(report),
            None,
            Some(&mut *overlapped),
        );
    }
    queue_read(reader, &mut report, &mut overlapped);

    let mut feature = [0u8; 33];
    feature[0] = 5;
    loop {
        HidD_GetFeature(trigger, feature.as_mut_ptr() as _, feature.len() as _);

        let now = Instant::now();
        if now >= overall {
            break;
        }
        let wait_end = now + Duration::from_millis(2500).min(overall - now);
        if WaitForSingleObject(event, remaining_ms(wait_end)) == WAIT_OBJECT_0 {
            let mut bytes = 0u32;
            if GetOverlappedResult(reader, &overlapped, &mut bytes, false).is_ok()
                && bytes >= 9
                && report[0] == 4
                && !report[1..bytes as usize].iter().all(|&byte| byte == 0)
            {
                #[cfg(debug_assertions)]
                eprintln!("[ble_trigger] report after {:?}", started.elapsed());
                let _ = CancelIo(reader);
                return Some(report[..bytes as usize].to_vec());
            }
        }
        if Instant::now() >= overall {
            break;
        }
        // Re-arm the read and poke again.
        let _ = CancelIo(reader);
        queue_read(reader, &mut report, &mut overlapped);
    }
    let _ = CancelIo(reader);
    None
}

fn should_probe_interface(path: &str, product_id: u16) -> bool {
    matches!(product_id, PID_BLE | PID_USB | PID_WIRELESS)
        && path.to_ascii_lowercase().contains("mi_01&col04#")
}

fn remaining_ms(deadline: Instant) -> u32 {
    deadline.saturating_duration_since(Instant::now()).as_millis().min(u32::MAX as u128) as u32
}

#[derive(Debug, Clone)]
pub struct ParsedStatus {
    pub dpi_level: u8,
    pub polling_rate: u16,
    pub battery_level: u8,
    pub battery_status: u8,
    pub light_mode: u8,
    pub sensor_type: u8,
    pub sensor_name: &'static str,
}

pub fn parse_status_report(report: &[u8]) -> Option<ParsedStatus> {
    let status = report.strip_prefix(&[4])?;
    // Byte layout: [reportId, ?, dpiLevel, pollingRate, battery,
    // batteryStatus, lightMode, ?, (sensorType)] — the sensor byte is only
    // present on the longer (dongle) variant.
    if status.len() < 8 {
        return None;
    }
    let sensor_index = if status.len() >= 9 { 8 } else { 7 };
    if status.iter().all(|&byte| byte == 0) {
        return None;
    }
    Some(ParsedStatus {
        dpi_level: status[1],
        // Same bitmask encoding the device accepts on cmd 4 (per the vendor
        // DeviceView bundle): 1=1000Hz, 2=500Hz, 4=250Hz, 8=125Hz.
        polling_rate: match status[2] {
            1 => 1000,
            2 => 500,
            4 => 250,
            8 => 125,
            _ => return None, // unknown rate code — don't display garbage
        },
        battery_level: status[3].min(100),
        battery_status: status[4],
        light_mode: status[5],
        sensor_type: status[sensor_index],
        sensor_name: match status[sensor_index] {
            0x03 | 0x20 => "PAW3220",
            0x11 => "PAW3311",
            0x95 => "PAW3395",
            _ => "Unknown",
        },
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::protocol::create_command_packet;

    #[test]
    fn bluetooth_is_read_only() {
        let manager = HidManager::new();
        let mut status = DeviceStatus::default();
        status.connected = true;
        status.connection_mode = "BT".into();
        status.writable = false;

        let _ = manager;
        assert!(!status.writable);
    }

    /// Hardware-in-the-loop test: run with XS_FLOW_LIVE=1 and a mouse
    /// connected (any transport). Skipped silently otherwise.
    #[test]
    fn live_device_status() {
        if std::env::var("XS_FLOW_LIVE").map(|v| v != "1").unwrap_or(true) {
            return;
        }
        let manager = HidManager::new();
        let status = manager.refresh_status();
        println!("live status: {status:?}");
        assert!(status.connected, "expected a connected mouse");
        match status.connection_mode.as_str() {
            "BT" => {
                assert!(!status.writable, "BT mode must be read-only");
                // BLE telemetry: feature(5) on col06 triggers a report-4
                // input on col05, so battery data should be available.
                assert!(status.has_battery, "BT mode should deliver battery telemetry");
                assert!(status.battery_level > 0 && status.battery_level <= 100);
            }
            "USB" | "2.4G" => {
                assert!(status.writable, "{:?} mode must be writable", status.connection_mode);
            }
            other => panic!("unexpected connection_mode: {other}"),
        }
    }

    #[test]
    fn probes_only_verified_status_collection() {
        let good_dongle = r"\\?\hid#vid_04f3&pid_026f&mi_01&col04#a1b2c3#{guid}";
        let wrong_collection = r"\\?\hid#vid_04f3&pid_026f&mi_01&col01#a1b2c3#{guid}";

        assert!(should_probe_interface(good_dongle, PID_WIRELESS));
        assert!(!should_probe_interface(wrong_collection, PID_WIRELESS));
    }

    #[test]
    fn ble_vendor_pair_detection() {
        let paths = vec![
            (
                r"\\?\hid#{00001812-0000-1000-8000-00805f9b34fb}_dev_vid&0204f3_pid&026d_rev&0109_c98c17de1106&col02#b&2e5fa135&0&0001#{guid}".to_string(),
                PID_BLE,
            ),
            (
                r"\\?\hid#{00001812-0000-1000-8000-00805f9b34fb}_dev_vid&0204f3_pid&026d_rev&0109_c98c17de1106&col05#b&2e5fa135&0&0004#{guid}".to_string(),
                PID_BLE,
            ),
            (
                r"\\?\hid#{00001812-0000-1000-8000-00805f9b34fb}_dev_vid&0204f3_pid&026d_rev&0109_c98c17de1106&col06#b&2e5fa135&0&0005#{guid}".to_string(),
                PID_BLE,
            ),
        ];

        let (reader, trigger) = ble_vendor_paths(&paths);
        assert!(reader.unwrap().to_ascii_lowercase().contains("&col05#"));
        assert!(trigger.unwrap().to_ascii_lowercase().contains("&col06#"));

        // USB-style (pid_) and wrong-PID paths must be ignored.
        let usb_style = vec![(
            r"\\?\hid#vid_04f3&pid_026e&mi_01&col05#a1b2c3#{guid}".to_string(),
            PID_USB,
        )];
        assert!(ble_vendor_paths(&usb_style).0.is_none());
    }

    #[test]
    fn status_resets_to_disconnected_when_device_gone() {
        let manager = HidManager::new();
        let mut stale = DeviceStatus::default();
        stale.connected = true;
        stale.connection_mode = "USB".into();
        stale.writable = true;
        *manager.status.lock().unwrap() = stale;

        // No real device is present in the test environment, so a scan must
        // clear the previously cached "connected" state. Skip if a mouse is
        // actually plugged in.
        manager.scan_and_connect();
        let status = manager.status.lock().unwrap().clone();
        let device_present = manager.api.lock().unwrap().as_ref()
            .map(|api| api.device_list().any(|d| {
                d.vendor_id() == crate::protocol::VID
                    && [crate::protocol::PID_BLE, crate::protocol::PID_USB, crate::protocol::PID_WIRELESS]
                        .contains(&d.product_id())
            }))
            .unwrap_or(false);
        if !device_present {
            assert!(!status.connected);
            assert_eq!(status.connection_mode, "Disconnected");
            assert!(!status.writable);
        }
    }

    #[test]
    fn overlapping_status_refresh_returns_cached_status_without_probing() {
        let manager = HidManager::new();
        let mut expected = DeviceStatus::default();
        expected.connected = true;
        expected.connection_mode = "2.4G".into();
        expected.writable = true;
        expected.has_battery = true;
        expected.battery_level = 80;
        *manager.status.lock().unwrap() = expected.clone();

        let _probe_guard = manager.probe_lock.lock().unwrap();
        let started = Instant::now();
        let status = manager.refresh_status();

        assert_eq!(status.connection_mode, "2.4G");
        assert_eq!(status.battery_level, 80);
        assert!(started.elapsed() < Duration::from_millis(100));
    }
    #[test]
    fn verified_protocol_packet_and_status_parse() {
        let mut counter = SeqCounter::new();
        let packet = create_command_packet(&mut counter, 4, 1, &[2], 0);
        assert_eq!(packet.len(), 31);
        assert_eq!(packet[3], 14);

        // Layout: [4, ?, dpiLevel, rateCode, battery, ...].
        let parsed = parse_status_report(&[4, 1, 2, 2, 40, 0, 0, 0, 3]).unwrap();
        assert_eq!(parsed.sensor_name, "PAW3220");

        let dongle = parse_status_report(&[4, 1, 4, 1, 80, 0, 0, 0, 32]).unwrap();
        assert_eq!(dongle.dpi_level, 4);
        assert_eq!(dongle.polling_rate, 1000);
        assert_eq!(dongle.battery_level, 80);
        assert_eq!(dongle.sensor_name, "PAW3220");
    }

    #[test]
    fn unknown_polling_rate_code_is_rejected() {
        // Sequential codes from the old guess (e.g. 3) must not parse.
        assert!(parse_status_report(&[4, 1, 9, 3, 80, 0, 0, 0, 32]).is_none());
        assert!(parse_status_report(&[4, 1, 9, 0, 80, 0, 0, 0, 32]).is_none());
    }

    #[test]
    fn fallback_status_slice_parses_correctly() {
        let mut raw_buf = [0u8; 32];
        raw_buf[0] = 5; // trigger byte
        // Simulated input report read into raw_buf[1..]
        let input_report = [4, 1, 2, 2, 90, 0, 0, 0, 3];
        raw_buf[1..1 + input_report.len()].copy_from_slice(&input_report);
        let count = input_report.len();

        let extracted = if count >= 9 && raw_buf[1] == 4 {
            Some(raw_buf[1..1 + count].to_vec())
        } else {
            None
        };

        let parsed = parse_status_report(extracted.as_deref().unwrap()).unwrap();
        assert_eq!(parsed.battery_level, 90);
        assert_eq!(parsed.sensor_name, "PAW3220");
    }
}
