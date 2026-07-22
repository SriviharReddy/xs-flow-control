use serde::{Deserialize, Serialize};

pub const VID: u16 = 0x04F3;
pub const PID_USB: u16 = 0x026E;
pub const PID_WIRELESS: u16 = 0x026F;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DeviceStatus {
    pub connected: bool,
    pub connection_mode: String, // "USB", "2.4G", "BT"
    pub current_level: u8,       // 0..5 (DPI Stage)
    pub current_dpi: u32,        // e.g. 1600
    pub polling_rate: u16,       // 125, 250, 500, 1000 Hz
    pub lod: u8,                 // 1 = 1mm, 2 = 2mm
    pub battery_level: u8,       // 0..100%
    pub battery_status: u8,      // 0=discharging, 1=charging, 2=full
    pub light_effect_mode: u8,
    pub sensor_type: u8,         // 0x11=PAW3311, 0x95=PAW3395, 0x20=PAW3220
    pub sleep_timer: u8,         // 1..10 minutes
    pub angle_snap: bool,
    pub motion_sync: bool,
    pub ripple_control: bool,
}

impl Default for DeviceStatus {
    fn default() -> Self {
        Self {
            connected: false,
            connection_mode: "Disconnected".to_string(),
            current_level: 1,
            current_dpi: 1600,
            polling_rate: 1000,
            lod: 1,
            battery_level: 85,
            battery_status: 0,
            light_effect_mode: 0,
            sensor_type: 0x11,
            sleep_timer: 1,
            angle_snap: false,
            motion_sync: true,
            ripple_control: false,
        }
    }
}

pub fn apply_checksum(payload: &mut Vec<u8>) {
    let sum: u32 = 6 + payload.iter().map(|&b| b as u32).sum::<u32>();
    payload.insert(3, (sum & 0xFF) as u8);
    payload.resize(31, 0);
}

pub fn build_feature_report(seq: u8, cmd_id: u8, data: &[u8]) -> Vec<u8> {
    let mut pkt = vec![cmd_id, seq];
    pkt.extend_from_slice(data);
    apply_checksum(&mut pkt);
    pkt
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_apply_checksum() {
        let mut data = vec![15, 1, 1, 255];
        apply_checksum(&mut data);
        assert_eq!(data.len(), 31);
        // sum = 6 + 15 + 1 + 1 + 255 = 278 -> 278 & 0xFF = 22 (0x16)
        assert_eq!(data[3], 22);
    }

    #[test]
    fn test_build_feature_report() {
        let report = build_feature_report(1, 0x01, &[0x05, 0x10]);
        assert_eq!(report.len(), 31);
        assert_eq!(report[0], 0x01); // cmd_id
        assert_eq!(report[1], 1);    // seq
    }

    #[test]
    fn test_default_device_status_connection() {
        let status = DeviceStatus::default();
        assert_eq!(status.connected, false);
        assert_eq!(status.connection_mode, "Disconnected");
    }
}


