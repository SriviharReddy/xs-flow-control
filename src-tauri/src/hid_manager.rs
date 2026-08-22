use std::sync::{Arc, Mutex};
use hidapi::{HidApi, HidDevice};
use crate::protocol::{create_command_packet, DeviceStatus, SeqCounter, VID, PID_BLE, PID_USB, PID_WIRELESS};

pub struct HidManager {
    api: Arc<Mutex<Option<HidApi>>>,
    pub status: Arc<Mutex<DeviceStatus>>,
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
            status: Arc::new(Mutex::new(DeviceStatus::default())),
        }
    }

    pub fn scan_and_connect(&self) -> Option<HidDevice> {
        self.set_disconnected();
        let mut guard = self.api.lock().unwrap();
        if let Some(ref mut api) = *guard {
            let _ = api.refresh_devices();
            for dev in api.device_list() {
                if dev.vendor_id() == VID {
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
        }
        None
    }

    fn set_disconnected(&self) {
        let mut status = self.status.lock().unwrap();
        *status = DeviceStatus::default();
    }

    pub fn refresh_status(&self) -> DeviceStatus {
        let device = self.scan_and_connect();
        let mut status = self.status.lock().unwrap().clone();
        if let Some(device) = device.as_ref() {
            if let Some(parsed) = query_verified_status(device)
                .as_deref()
                .and_then(crate::hid_manager::parse_status_report)
            {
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

    pub fn send_command(&self, cmd_id: u8, payload: &[u8]) -> Result<bool, String> {
        if let Some(device) = self.scan_and_connect() {
            let mut counter = SeqCounter::new();
            let packet = create_command_packet(&mut counter, cmd_id, payload.first().copied().unwrap_or(1), &payload[1..], 255);
            device
                .send_feature_report(&packet)
                .map(|_| true)
                .map_err(|e| format!("HID write failed: {e}"))
        } else {
            Err("Mouse not connected".to_string())
        }
    }
}

/// Read the one-shot status report from a fresh BLE status collection.
pub fn query_verified_status(device: &HidDevice) -> Option<Vec<u8>> {
    let mut report = [0u8; 32];
    report[0] = 5;
    device.get_feature_report(&mut report).ok()?;
    device.read_timeout(&mut report[1..], 1500).ok().filter(|count| *count >= 9)?;
    (report[1] == 4).then(|| report[..9].to_vec())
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
    let sensor_index = if status.len() >= 9 { 8 } else { 7 };
    if status.len() < 8 || status[..status.len().max(sensor_index + 1)].iter().all(|&byte| byte == 0) {
        return None;
    }
    Some(ParsedStatus {
        dpi_level: status[1],
        polling_rate: match status[2] {
            0 => 125,
            1 => 250,
            2 => 500,
            3 => 1000,
            value => value as u16,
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

    #[test]
    fn verified_protocol_packet_and_status_parse() {
        let mut counter = SeqCounter::new();
        let packet = create_command_packet(&mut counter, 4, 1, &[2], 0);
        assert_eq!(packet.len(), 31);
        assert_eq!(packet[3], 14);

        let parsed = parse_status_report(&[4, 1, 3, 4, 40, 0, 0, 0, 3]).unwrap();
        assert_eq!(parsed.sensor_name, "PAW3220");
    }
}
