use std::sync::{Arc, Mutex};
use hidapi::{HidApi, HidDevice};
use crate::protocol::{build_feature_report, DeviceStatus, VID, PID_USB, PID_WIRELESS};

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

    pub fn send_command(&self, cmd_id: u8, payload: &[u8]) -> Result<bool, String> {
        if let Some(device) = self.scan_and_connect() {
            let seq = 1u8;
            let pkt = build_feature_report(seq, cmd_id, payload);
            // Report ID 6 feature report
            let mut feature_buf = vec![0x06];
            feature_buf.extend_from_slice(&pkt);
            match device.send_feature_report(&feature_buf) {
                Ok(_) => Ok(true),
                Err(e) => Err(format!("HID Write Error: {}", e)),
            }
        } else {
            Err("Mouse not connected".to_string())
        }
    }
}
