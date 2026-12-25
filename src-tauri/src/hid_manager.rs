use std::{
    sync::{
        atomic::{AtomicBool, Ordering},
        Arc, Mutex,
    },
    thread,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

use windows::core::PCWSTR;
use windows::Win32::Devices::DeviceAndDriverInstallation::{
    SetupDiDestroyDeviceInfoList, SetupDiEnumDeviceInterfaces, SetupDiGetClassDevsW,
    SetupDiGetDeviceInterfaceDetailW, DIGCF_DEVICEINTERFACE, DIGCF_PRESENT,
    SP_DEVICE_INTERFACE_DATA, SP_DEVICE_INTERFACE_DETAIL_DATA_W,
};
use windows::Win32::Devices::HumanInterfaceDevice::{
    HidD_FreePreparsedData, HidD_GetFeature, HidD_GetHidGuid, HidD_GetPreparsedData,
    HidD_SetFeature, HidP_GetCaps, HIDP_CAPS, PHIDP_PREPARSED_DATA,
};
use windows::Win32::Foundation::{CloseHandle, GENERIC_READ, GENERIC_WRITE, WAIT_OBJECT_0};
use windows::Win32::Storage::FileSystem::{
    CreateFileW, FILE_FLAG_OVERLAPPED, FILE_SHARE_READ, FILE_SHARE_WRITE, OPEN_EXISTING,
};
use windows::Win32::System::IO::{CancelIo, GetOverlappedResult, OVERLAPPED};
use windows::Win32::System::Threading::{CreateEventW, WaitForSingleObject};

use crate::protocol::{
    create_command_packet, matches_echo_report, DeviceStatus, SeqCounter, CONFIG_REPORT_ID,
    ECHO_REPORT_ID, PID_BLE, PID_USB, PID_WIRELESS, STATUS_TRIGGER_REPORT_ID, VID,
};

const MAX_LOG_ENTRIES: usize = 120;

#[derive(Debug, Clone, serde::Serialize)]
pub struct LogEntry {
    pub id: String,
    pub ts: String,
    pub level: String,
    pub message: String,
    pub meta: Option<String>,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct ReportSummary {
    #[serde(rename = "reportId")]
    pub report_id: u8,
    #[serde(rename = "byteLength")]
    pub byte_length: Option<u16>,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct CollectionSummary {
    #[serde(rename = "usagePage")]
    pub usage_page: String,
    pub usage: String,
    #[serde(rename = "inputReports")]
    pub input_reports: Vec<ReportSummary>,
    #[serde(rename = "outputReports")]
    pub output_reports: Vec<ReportSummary>,
    #[serde(rename = "featureReports")]
    pub feature_reports: Vec<ReportSummary>,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct DeviceSummary {
    #[serde(rename = "vendorId")]
    pub vendor_id: String,
    #[serde(rename = "productId")]
    pub product_id: String,
    #[serde(rename = "productName")]
    pub product_name: String,
    pub opened: bool,
    pub collections: Vec<CollectionSummary>,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct DiagnosticsSnapshot {
    pub connected: bool,
    pub mode: String,
    pub writable: bool,
    #[serde(rename = "splitCollections")]
    pub split_collections: bool,
    #[serde(rename = "lastPollAt")]
    pub last_poll_at: Option<String>,
    #[serde(rename = "lastReportAt")]
    pub last_report_at: Option<String>,
    #[serde(rename = "featureDevice")]
    pub feature_device: Option<DeviceSummary>,
    #[serde(rename = "inputDevice")]
    pub input_device: Option<DeviceSummary>,
    #[serde(rename = "allVendorDevices")]
    pub all_vendor_devices: Vec<DeviceSummary>,
    pub logs: Vec<LogEntry>,
}

struct SelectedTopology {
    mode: &'static str,
    pid: u16,
    split: bool,
    feature_path: Option<String>,
    input_path: Option<String>,
}

pub struct HidManager {
    io_lock: Arc<Mutex<()>>,
    probe_lock: Arc<Mutex<()>>,
    write_waiting: Arc<AtomicBool>,
    pub status: Arc<Mutex<DeviceStatus>>,
    seq_counter: Mutex<SeqCounter>,
    logs: Mutex<Vec<LogEntry>>,
    log_seq: Mutex<u64>,
    last_poll_at: Mutex<Option<String>>,
    last_report_at: Mutex<Option<String>>,
    last_write_at: Mutex<Option<Instant>>,
}

impl HidManager {
    pub fn new() -> Self {
        Self {
            io_lock: Arc::new(Mutex::new(())),
            probe_lock: Arc::new(Mutex::new(())),
            write_waiting: Arc::new(AtomicBool::new(false)),
            status: Arc::new(Mutex::new(DeviceStatus::default())),
            seq_counter: Mutex::new(SeqCounter::new()),
            logs: Mutex::new(Vec::new()),
            log_seq: Mutex::new(0),
            last_poll_at: Mutex::new(None),
            last_report_at: Mutex::new(None),
            last_write_at: Mutex::new(None),
        }
    }

    fn add_log(&self, level: &str, message: impl Into<String>, meta: Option<String>) {
        let mut seq = self.log_seq.lock().unwrap();
        *seq += 1;
        let entry = LogEntry {
            id: format!("{}", *seq),
            ts: utc_timestamp(),
            level: level.to_string(),
            message: message.into(),
            meta,
        };
        let mut logs = self.logs.lock().unwrap();
        logs.push(entry);
        if logs.len() > MAX_LOG_ENTRIES {
            let overflow = logs.len() - MAX_LOG_ENTRIES;
            logs.drain(0..overflow);
        }
    }

    pub fn clear_diagnostics(&self) {
        self.logs.lock().unwrap().clear();
    }

    pub fn get_diagnostics(&self) -> DiagnosticsSnapshot {
        let paths = hid_interface_paths();
        let vendor_paths: Vec<_> = paths
            .iter()
            .filter(|(p, pid)| {
                let lower = p.to_ascii_lowercase();
                lower.contains("04f3") && [PID_BLE, PID_USB, PID_WIRELESS].contains(pid)
            })
            .cloned()
            .collect();

        let topo = select_topology(&vendor_paths);
        let status = self.status.lock().unwrap().clone();

        let describe_path = |path: &str, pid: u16| -> DeviceSummary {
            let label = match pid {
                PID_USB => "XS Flow USB",
                PID_WIRELESS => "XS Flow 2.4G",
                PID_BLE => {
                    let lower = path.to_ascii_lowercase();
                    if lower.contains("&col05#") {
                        "XS Flow BLE Input (col05)"
                    } else if lower.contains("&col06#") {
                        "XS Flow BLE Feature (col06)"
                    } else {
                        "XS Flow BLE"
                    }
                }
                _ => "XS Flow",
            };
            let caps = unsafe { read_path_caps(path) };
            let collections = match caps {
                Some(c) => {
                    let mut in_reports = Vec::new();
                    if c.InputReportByteLength > 0 {
                        in_reports.push(ReportSummary {
                            report_id: if path.to_ascii_lowercase().contains("&col05#")
                                || path.to_ascii_lowercase().contains("mi_01&col04#")
                            {
                                4
                            } else {
                                0
                            },
                            byte_length: Some(c.InputReportByteLength.saturating_sub(1)),
                        });
                    }
                    let mut feat_reports = Vec::new();
                    if c.FeatureReportByteLength > 0 {
                        for rid in [5u8, 6u8, 188u8] {
                            feat_reports.push(ReportSummary {
                                report_id: rid,
                                byte_length: Some(match rid {
                                    188 => 7,
                                    _ => 31,
                                }),
                            });
                        }
                    }
                    vec![CollectionSummary {
                        usage_page: format!("0x{:04X}", c.UsagePage),
                        usage: format!("0x{:04X}", c.Usage),
                        input_reports: in_reports,
                        output_reports: Vec::new(),
                        feature_reports: feat_reports,
                    }]
                }
                None => Vec::new(),
            };
            DeviceSummary {
                vendor_id: format!("0x{VID:04X}"),
                product_id: format!("0x{pid:04X}"),
                product_name: label.to_string(),
                opened: status.connected,
                collections,
            }
        };

        let all_vendor_devices = vendor_paths
            .iter()
            .map(|(p, pid)| describe_path(p, *pid))
            .collect();

        let (feature_device, input_device, split_collections) = match topo {
            Some(t) => (
                t.feature_path.as_deref().map(|p| describe_path(p, t.pid)),
                t.input_path.as_deref().map(|p| describe_path(p, t.pid)),
                t.split,
            ),
            None => (None, None, false),
        };

        DiagnosticsSnapshot {
            connected: status.connected,
            mode: status.connection_mode,
            writable: status.writable,
            split_collections,
            last_poll_at: self.last_poll_at.lock().unwrap().clone(),
            last_report_at: self.last_report_at.lock().unwrap().clone(),
            feature_device,
            input_device,
            all_vendor_devices,
            logs: self.logs.lock().unwrap().clone(),
        }
    }

    pub fn refresh_status(&self) -> DeviceStatus {
        let Ok(_probe_guard) = self.probe_lock.try_lock() else {
            return self.status.lock().unwrap().clone();
        };

        let paths = hid_interface_paths();
        let topo = select_topology(&paths);
        let Some(topo) = topo else {
            let mut st = self.status.lock().unwrap();
            if st.connected {
                self.add_log("warn", "Mouse disconnected.", None);
                *st = DeviceStatus::default();
            }
            return st.clone();
        };

        let writable = topo.feature_path.is_some();
        {
            let mut st = self.status.lock().unwrap();
            let was_connected = st.connected;
            let prev_mode = st.connection_mode.clone();
            st.connected = true;
            st.connection_mode = topo.mode.to_string();
            st.writable = writable;
            if !was_connected || prev_mode != topo.mode {
                self.add_log(
                    "info",
                    format!(
                        "Connected ({}, split={}, writable={})",
                        topo.mode, topo.split, writable
                    ),
                    None,
                );
            }
        }

        // Skip telemetry poll while a write is queued or right after a BLE write.
        if self.write_waiting.load(Ordering::Acquire) {
            return self.status.lock().unwrap().clone();
        }
        if topo.mode == "BT" {
            if let Some(last_w) = *self.last_write_at.lock().unwrap() {
                if last_w.elapsed() < Duration::from_millis(1200) {
                    return self.status.lock().unwrap().clone();
                }
            }
        }

        let Ok(_io_guard) = self.io_lock.try_lock() else {
            return self.status.lock().unwrap().clone();
        };

        *self.last_poll_at.lock().unwrap() = Some(utc_timestamp());

        let report = match (topo.input_path.as_deref(), topo.feature_path.as_deref()) {
            (Some(reader_path), Some(trigger_path)) => {
                unsafe { read_report4_from_paths(reader_path, trigger_path, &self.write_waiting) }
            }
            _ => None,
        };

        let mut status = self.status.lock().unwrap().clone();
        if let Some(raw) = report {
            if let Some(parsed) = parse_status_report(&raw) {
                *self.last_report_at.lock().unwrap() = Some(utc_timestamp());
                self.add_log(
                    "rx",
                    format!(
                        "Report 4: lvl={} rate={}Hz bat={}% sensor={}",
                        parsed.dpi_level,
                        parsed.polling_rate,
                        parsed.battery_level,
                        parsed.sensor_name
                    ),
                    Some(format_hex(&raw)),
                );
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
        // Signal any in-flight telemetry poll to abort immediately so writes feel instant.
        self.write_waiting.store(true, Ordering::Release);
        let _io_guard = self.io_lock.lock().unwrap();
        struct ResetFlag<'a>(&'a AtomicBool);
        impl Drop for ResetFlag<'_> {
            fn drop(&mut self) {
                self.0.store(false, Ordering::Release);
            }
        }
        let _reset_flag = ResetFlag(&self.write_waiting);

        let paths = hid_interface_paths();
        let topo = select_topology(&paths).ok_or_else(|| "Mouse is not connected".to_string())?;
        let feature_path = topo.feature_path.ok_or_else(|| {
            "Active HID interface does not support configuration writes (report 6)".to_string()
        })?;
        let is_bt = topo.mode == "BT";

        let handle = unsafe { open_sync(&feature_path) }
            .map_err(|e| format!("Failed to open HID feature interface: {e}"))?;
        let _guard = HandleGuard(handle);

        let max_retries = 3;
        let mut last_error: Option<String> = None;

        for attempt in 0..max_retries {
            let pre_delay = if is_bt {
                Duration::from_millis(80 + (attempt as u64) * 40)
            } else {
                Duration::from_millis(20 + (attempt as u64) * 25)
            };
            thread::sleep(pre_delay);

            let packet = {
                let mut counter = self.seq_counter.lock().unwrap();
                create_command_packet(&mut counter, cmd_id, action_id, data, 255)
            };
            let seq = packet[1];

            let mut buffer = [0u8; 32];
            buffer[0] = CONFIG_REPORT_ID;
            buffer[1..32].copy_from_slice(&packet);

            *self.last_write_at.lock().unwrap() = Some(Instant::now());
            self.add_log(
                "tx",
                format!(
                    "cmd={cmd_id} action={action_id} seq={seq} attempt={}/{max_retries}",
                    attempt + 1
                ),
                Some(format_hex(&packet)),
            );

            let set_ok = unsafe { HidD_SetFeature(handle, buffer.as_ptr() as _, buffer.len() as _) };

            let ack_delay = if is_bt {
                Duration::from_millis(90 + (attempt as u64) * 40)
            } else {
                Duration::from_millis(60)
            };
            thread::sleep(ack_delay);

            if !set_ok {
                // On Windows BLE (hidbthle.sys), HidD_SetFeature for report 6 often returns
                // ERROR_INVALID_HANDLE (6) even after the mouse firmware receives, executes,
                // and echoes the command in feature report 188 (0xBC) with ACK=1 in report 6.
                let os_err = std::io::Error::last_os_error();
                self.add_log(
                    "warn",
                    format!(
                        "HidD_SetFeature attempt {}/{max_retries} returned false ({os_err}); verifying echo #188",
                        attempt + 1
                    ),
                    None,
                );

                let mut echo = [0u8; 8];
                echo[0] = ECHO_REPORT_ID;
                let echo_ok =
                    unsafe { HidD_GetFeature(handle, echo.as_mut_ptr() as _, echo.len() as _) };

                if echo_ok && matches_echo_report(&echo, &packet) {
                    let mut ack = [0u8; 32];
                    ack[0] = CONFIG_REPORT_ID;
                    let ack_ok =
                        unsafe { HidD_GetFeature(handle, ack.as_mut_ptr() as _, ack.len() as _) };
                    if ack_ok {
                        let status = ack[1];
                        self.add_log(
                            "ack",
                            format!("BLE verified {cmd_id}/{action_id} seq={seq} via echo #188 (ack={status})"),
                            Some(format_hex(&echo)),
                        );
                        if status == 1 {
                            return Ok(true);
                        }
                        last_error = Some(format!(
                            "Device rejected command {cmd_id}/{action_id} (ACK status {status})"
                        ));
                        continue;
                    }
                    self.add_log(
                        "ack",
                        format!("BLE verified {cmd_id}/{action_id} seq={seq} via echo #188"),
                        Some(format_hex(&echo)),
                    );
                    return Ok(true);
                }

                last_error = Some(format!("HID write failed: {os_err}"));
                continue;
            }

            // Standard success path (USB / 2.4G / non-buggy driver): verify ACK report 6.
            let mut ack = [0u8; 32];
            ack[0] = CONFIG_REPORT_ID;
            let ack_ok = unsafe { HidD_GetFeature(handle, ack.as_mut_ptr() as _, ack.len() as _) };
            if ack_ok {
                let status = ack[1];
                self.add_log(
                    "ack",
                    format!("cmd={cmd_id}/{action_id} seq={seq} ackStatus={status}"),
                    Some(format_hex(&ack[..8])),
                );
                if status == 1 {
                    return Ok(true);
                }
                last_error = Some(format!(
                    "Device rejected command {cmd_id}/{action_id} (ACK status {status})"
                ));
                continue;
            }

            // Do not duplicate an already-accepted write if GET_FEATURE(6) is unsupported.
            self.add_log(
                "warn",
                format!("ACK read unsupported for {cmd_id}/{action_id}; assuming accepted"),
                None,
            );
            return Ok(true);
        }

        Err(last_error.unwrap_or_else(|| {
            format!("Failed to apply setting ({cmd_id}/{action_id}).")
        }))
    }
}

fn select_topology(paths: &[(String, u16)]) -> Option<SelectedTopology> {
    // Priority: USB > 2.4G > BLE
    for (pid, mode) in [(PID_USB, "USB"), (PID_WIRELESS, "2.4G")] {
        if let Some((path, _)) = paths
            .iter()
            .find(|(p, p_id)| *p_id == pid && should_probe_interface(p, *p_id))
        {
            return Some(SelectedTopology {
                mode,
                pid,
                split: false,
                feature_path: Some(path.clone()),
                input_path: Some(path.clone()),
            });
        }
    }

    let (ble_reader, ble_feature) = ble_vendor_paths(paths);
    if ble_reader.is_some() || ble_feature.is_some() {
        return Some(SelectedTopology {
            mode: "BT",
            pid: PID_BLE,
            split: ble_reader.is_some() && ble_feature.is_some(),
            feature_path: ble_feature,
            input_path: ble_reader,
        });
    }

    None
}

fn hid_interface_paths() -> Vec<(String, u16)> {
    unsafe {
        let guid = HidD_GetHidGuid();
        let Ok(dev_info) =
            SetupDiGetClassDevsW(Some(&guid), None, None, DIGCF_PRESENT | DIGCF_DEVICEINTERFACE)
        else {
            return Vec::new();
        };
        let mut paths = Vec::new();
        for index in 0..256u32 {
            let mut interface_data = SP_DEVICE_INTERFACE_DATA::default();
            interface_data.cbSize = std::mem::size_of::<SP_DEVICE_INTERFACE_DATA>() as u32;
            if SetupDiEnumDeviceInterfaces(dev_info, None, &guid, index, &mut interface_data)
                .is_err()
            {
                break;
            }
            let mut required = 0u32;
            let _ = SetupDiGetDeviceInterfaceDetailW(
                dev_info,
                &interface_data,
                None,
                0,
                Some(&mut required),
                None,
            );
            if required == 0 {
                continue;
            }
            let words = (required as usize + 7) / 8;
            let mut buffer = vec![0u64; words];
            let detail = buffer.as_mut_ptr() as *mut SP_DEVICE_INTERFACE_DETAIL_DATA_W;
            (*detail).cbSize = std::mem::size_of::<SP_DEVICE_INTERFACE_DETAIL_DATA_W>() as u32;
            if SetupDiGetDeviceInterfaceDetailW(
                dev_info,
                &interface_data,
                Some(detail),
                required,
                None,
                None,
            )
            .is_err()
            {
                continue;
            }
            let wide = (*detail).DevicePath.as_ptr();
            let length = (0..).take_while(|&i| *wide.add(i) != 0).count();
            let path = String::from_utf16_lossy(std::slice::from_raw_parts(wide, length));
            let lower = path.to_ascii_lowercase();
            let pid = ["pid_", "pid&"]
                .iter()
                .find_map(|key| {
                    lower.find(key).and_then(|idx| {
                        let slice = lower.get(idx + 4..idx + 8)?;
                        u16::from_str_radix(slice, 16).ok()
                    })
                })
                .unwrap_or(0);
            paths.push((path, pid));
        }
        let _ = SetupDiDestroyDeviceInfoList(dev_info);
        paths
    }
}

unsafe fn open_sync(path: &str) -> Result<windows::Win32::Foundation::HANDLE, String> {
    let wide: Vec<u16> = path.encode_utf16().chain(std::iter::once(0)).collect();
    CreateFileW(
        PCWSTR(wide.as_ptr()),
        (GENERIC_READ | GENERIC_WRITE).0,
        FILE_SHARE_READ | FILE_SHARE_WRITE,
        None,
        OPEN_EXISTING,
        windows::Win32::Storage::FileSystem::FILE_FLAGS_AND_ATTRIBUTES(0),
        Some(windows::Win32::Foundation::HANDLE::default()),
    )
    .map_err(|e| e.to_string())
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
    .map_err(|e| e.to_string())
}

unsafe fn read_path_caps(path: &str) -> Option<HIDP_CAPS> {
    let wide: Vec<u16> = path.encode_utf16().chain(std::iter::once(0)).collect();
    let handle = CreateFileW(
        PCWSTR(wide.as_ptr()),
        0,
        FILE_SHARE_READ | FILE_SHARE_WRITE,
        None,
        OPEN_EXISTING,
        windows::Win32::Storage::FileSystem::FILE_FLAGS_AND_ATTRIBUTES(0),
        Some(windows::Win32::Foundation::HANDLE::default()),
    )
    .ok()?;
    let _guard = HandleGuard(handle);
    let mut preparsed = PHIDP_PREPARSED_DATA(0);
    if !HidD_GetPreparsedData(handle, &mut preparsed) {
        return None;
    }
    let _pp = PreparsedGuard(preparsed);
    let mut caps = HIDP_CAPS::default();
    if HidP_GetCaps(preparsed, &mut caps).is_err() {
        return None;
    }
    Some(caps)
}

struct PreparsedGuard(PHIDP_PREPARSED_DATA);
impl Drop for PreparsedGuard {
    fn drop(&mut self) {
        unsafe {
            let _ = HidD_FreePreparsedData(self.0);
        }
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

unsafe fn read_report4_from_paths(
    reader_path: &str,
    trigger_path: &str,
    cancel_flag: &AtomicBool,
) -> Option<Vec<u8>> {
    let reader = open_overlapped(reader_path).ok()?;
    let _rg = HandleGuard(reader);
    if reader_path == trigger_path {
        read_report4_with_trigger(reader, reader, cancel_flag)
    } else {
        let trigger = open_sync(trigger_path).ok()?;
        let _tg = HandleGuard(trigger);
        read_report4_with_trigger(reader, trigger, cancel_flag)
    }
}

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

unsafe fn read_report4_with_trigger(
    reader: windows::Win32::Foundation::HANDLE,
    trigger: windows::Win32::Foundation::HANDLE,
    cancel_flag: &AtomicBool,
) -> Option<Vec<u8>> {
    let Ok(event) = CreateEventW(None, true, false, PCWSTR::null()) else {
        return None;
    };
    let _event_guard = HandleGuard(event);

    let overall = Instant::now() + Duration::from_secs(6);
    let mut report = [0u8; 32];
    let mut overlapped = OVERLAPPED::default();
    overlapped.hEvent = event;

    unsafe fn queue_read(
        reader: windows::Win32::Foundation::HANDLE,
        report: &mut [u8; 32],
        overlapped: *mut OVERLAPPED,
    ) -> Result<(), windows::core::Error> {
        windows::Win32::Storage::FileSystem::ReadFile(
            reader,
            Some(report),
            None,
            Some(&mut *overlapped),
        )
    }
    let _ = queue_read(reader, &mut report, &mut overlapped);

    let mut feature = [0u8; 32];
    feature[0] = STATUS_TRIGGER_REPORT_ID;
    let mut next_poke = Instant::now();
    loop {
        if cancel_flag.load(Ordering::Acquire) {
            break;
        }
        let now = Instant::now();
        if now >= overall {
            break;
        }
        if now >= next_poke {
            let _ = HidD_GetFeature(trigger, feature.as_mut_ptr() as _, feature.len() as _);
            next_poke = now + Duration::from_millis(2000);
        }

        // Wait in short 100ms slices so a queued user write preempts polling almost immediately.
        let slice_end = now + Duration::from_millis(100).min(overall - now);
        if WaitForSingleObject(event, remaining_ms(slice_end)) == WAIT_OBJECT_0 {
            let mut bytes = 0u32;
            if GetOverlappedResult(reader, &overlapped, &mut bytes, false).is_ok()
                && bytes >= 9
                && report[0] == 4
                && !report[1..bytes as usize].iter().all(|&b| b == 0)
            {
                let _ = CancelIo(reader);
                return Some(report[..bytes as usize].to_vec());
            }
            // Rearm only when the read actually completed with an unusable report.
            let _ = CancelIo(reader);
            let mut drained = 0u32;
            let _ = GetOverlappedResult(reader, &overlapped, &mut drained, true);
            let _ = windows::Win32::System::Threading::ResetEvent(event);
            let _ = queue_read(reader, &mut report, &mut overlapped);
        }
    }
    let _ = CancelIo(reader);
    let mut drained = 0u32;
    let _ = GetOverlappedResult(reader, &overlapped, &mut drained, true);
    None
}

fn should_probe_interface(path: &str, product_id: u16) -> bool {
    matches!(product_id, PID_BLE | PID_USB | PID_WIRELESS)
        && path.to_ascii_lowercase().contains("mi_01&col04#")
}

fn remaining_ms(deadline: Instant) -> u32 {
    deadline
        .saturating_duration_since(Instant::now())
        .as_millis()
        .min(u32::MAX as u128) as u32
}

fn format_hex(bytes: &[u8]) -> String {
    bytes
        .iter()
        .map(|b| format!("{b:02X}"))
        .collect::<Vec<_>>()
        .join(" ")
}

fn utc_timestamp() -> String {
    let dur = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default();
    let total_secs = dur.as_secs();
    let millis = dur.subsec_millis();
    let secs = total_secs % 60;
    let mins = (total_secs / 60) % 60;
    let hours = (total_secs / 3600) % 24;
    format!("1970-01-01T{hours:02}:{mins:02}:{secs:02}.{millis:03}Z")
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
    if status.len() < 8 {
        return None;
    }
    let sensor_index = if status.len() >= 9 { 8 } else { 7 };
    if status.iter().all(|&byte| byte == 0) {
        return None;
    }
    Some(ParsedStatus {
        dpi_level: status[1],
        polling_rate: match status[2] {
            1 => 1000,
            2 => 500,
            4 => 250,
            8 => 125,
            _ => return None,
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
        let topo = select_topology(&paths).unwrap();
        assert_eq!(topo.mode, "BT");
        assert!(topo.split);
        assert!(topo.feature_path.is_some());
        assert!(topo.input_path.is_some());
    }

    #[test]
    fn multi_transport_prefers_usb_over_dongle_over_ble() {
        let paths = vec![
            (r"\\?\hid#vid&0204f3_pid&026d&col05#{g}".to_string(), PID_BLE),
            (r"\\?\hid#vid&0204f3_pid&026d&col06#{g}".to_string(), PID_BLE),
            (r"\\?\hid#vid_04f3&pid_026f&mi_01&col04#{g}".to_string(), PID_WIRELESS),
            (r"\\?\hid#vid_04f3&pid_026e&mi_01&col04#{g}".to_string(), PID_USB),
        ];
        assert_eq!(select_topology(&paths).unwrap().mode, "USB");
        assert_eq!(select_topology(&paths[..3]).unwrap().mode, "2.4G");
        assert_eq!(select_topology(&paths[..2]).unwrap().mode, "BT");
    }

    #[test]
    fn verified_protocol_packet_and_status_parse() {
        let mut counter = SeqCounter::new();
        let packet = create_command_packet(&mut counter, 4, 1, &[2], 0);
        assert_eq!(packet.len(), 31);
        assert_eq!(packet[3], 14);
        let parsed = parse_status_report(&[4, 1, 2, 2, 40, 0, 0, 0, 3]).unwrap();
        assert_eq!(parsed.sensor_name, "PAW3220");
        assert!(parse_status_report(&[4, 1, 9, 3, 80, 0, 0, 0, 32]).is_none());
    }

    /// Live hardware write verification: run with `XS_FLOW_LIVE=1 cargo test live_ble_write -- --nocapture`
    #[test]
    fn live_ble_write() {
        if std::env::var("XS_FLOW_LIVE").map(|v| v != "1").unwrap_or(true) {
            return;
        }
        let manager = HidManager::new();
        let ok = manager
            .send_command(4, 1, &[4]) // 250 Hz (BLE-safe idempotent write)
            .expect("BLE/HID write should succeed via echo #188 + ACK #6");
        assert!(ok);
        for log in manager.get_diagnostics().logs {
            println!("  [{}] {}", log.level, log.message);
        }
    }

    /// Live hardware test: run with `XS_FLOW_LIVE=1 cargo test live_device_status -- --nocapture`
    #[test]
    fn live_device_status() {
        if std::env::var("XS_FLOW_LIVE").map(|v| v != "1").unwrap_or(true) {
            return;
        }
        let manager = HidManager::new();
        let status = manager.refresh_status();
        println!("live status: {status:?}");
        assert!(status.connected, "expected a connected mouse");
        assert!(status.writable, "mouse should be writable (including BLE via col06)");
        assert!(status.has_battery, "expected battery telemetry");

        // Verify a harmless idempotent polling-rate write succeeds (via echo #188 + ACK #6 on BLE).
        let rate_code = match status.polling_rate {
            1000 => 1,
            500 => 2,
            250 => 4,
            125 => 8,
            _ => 4,
        };
        let write_ok = manager.send_command(4, 1, &[rate_code]).expect("BLE/HID write should succeed");
        assert!(write_ok);
        for log in manager.get_diagnostics().logs {
            println!("  [{}] {}", log.level, log.message);
        }
    }
}
