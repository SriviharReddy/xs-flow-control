//! Packet protocol for the XS Flow series wireless mice.
//!
//! Frame layout (31 bytes, sent under HID Report ID 0x06):
//! ```text
//! [commandId, seq, actionId, checksum, data..., padding]
//! ```
//! The checksum is `(6 + sum(all 30 payload bytes)) & 0xFF` inserted at index 3.

pub const VID: u16 = 0x04F3;
pub const PID_BLE: u16 = 0x026D;
pub const PID_USB: u16 = 0x026E;
pub const PID_WIRELESS: u16 = 0x026F;

pub const CONFIG_REPORT_ID: u8 = 0x06;
pub const STATUS_TRIGGER_REPORT_ID: u8 = 0x05;
pub const ECHO_REPORT_ID: u8 = 0xBC; // 188

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
#[serde(default)]
pub struct DeviceStatus {
    pub connected: bool,
    pub connection_mode: String,
    pub writable: bool,
    pub has_battery: bool,
    pub current_level: u8,
    pub current_dpi: u32,
    pub polling_rate: u16,
    pub lod: u8,
    pub battery_level: u8,
    pub battery_status: u8,
    pub light_effect_mode: u8,
    pub sensor_type: u8,
    pub sensor_name: String,
    pub sleep_timer: u8,
    pub angle_snap: bool,
    pub motion_sync: bool,
    pub ripple_control: bool,
}

impl Default for DeviceStatus {
    fn default() -> Self {
        Self {
            connected: false,
            connection_mode: "Disconnected".to_string(),
            writable: false,
            has_battery: false,
            current_level: 1,
            current_dpi: 1600,
            polling_rate: 1000,
            lod: 1,
            battery_level: 0,
            battery_status: 0,
            light_effect_mode: 0,
            sensor_type: 0,
            sensor_name: "Unknown".to_string(),
            sleep_timer: 1,
            angle_snap: false,
            motion_sync: true,
            ripple_control: false,
        }
    }
}

/// Tracks the rolling sequence number used in every packet.
pub struct SeqCounter {
    seq: u8,
}

impl SeqCounter {
    pub fn new() -> Self {
        Self { seq: 1 }
    }

    /// Returns the next sequence number in `1..=255` (never `0`).
    pub fn next(&mut self) -> u8 {
        let current = self.seq;
        self.seq = self.seq.wrapping_add(1);
        if self.seq == 0 {
            self.seq = 1;
        }
        current
    }
}

impl Default for SeqCounter {
    fn default() -> Self {
        Self::new()
    }
}

/// Inserts the checksum byte at index 3 of a 30-byte payload.
pub fn set_checksum(mut payload: Vec<u8>) -> Vec<u8> {
    let mut sum: u32 = 6;
    for &b in &payload {
        sum += b as u32;
    }
    let checksum = (sum & 0xFF) as u8;
    payload.insert(3, checksum);
    payload
}

/// Builds a 31-byte command packet.
pub fn create_command_packet(
    counter: &mut SeqCounter,
    command_id: u8,
    action_id: u8,
    data_bytes: &[u8],
    pad_value: u8,
) -> Vec<u8> {
    let mut payload = vec![pad_value; 30];
    payload[0] = command_id;
    payload[1] = counter.next();
    payload[2] = action_id;
    for (i, &b) in data_bytes.iter().enumerate() {
        let idx = 3 + i;
        if idx < 30 {
            payload[idx] = b;
        }
    }
    set_checksum(payload)
}

/// Verifies whether a Feature Report 188 (`0xBC`) echo buffer matches the
/// command packet just written on Report ID 6.
/// Layout: `[0xBC, 0x06, cmdId, seq, actionId, checksum, data0, data1]`
pub fn matches_echo_report(echo: &[u8], packet: &[u8]) -> bool {
    echo.len() >= 6
        && packet.len() >= 4
        && echo[0] == ECHO_REPORT_ID
        && echo[1] == CONFIG_REPORT_ID
        && echo[2] == packet[0]
        && echo[3] == packet[1]
        && echo[4] == packet[2]
        && echo[5] == packet[3]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn checksum_inserts_at_index_3() {
        let mut payload = vec![0u8; 30];
        payload[0] = 4;
        payload[1] = 1;
        payload[2] = 1;
        payload[3] = 2;
        let result = set_checksum(payload);
        assert_eq!(result.len(), 31);
        assert_eq!(result[3], 14);
        assert_eq!(result[4], 2);
    }

    #[test]
    fn polling_rate_packet_matches_js() {
        let mut counter = SeqCounter::new();
        let packet = create_command_packet(&mut counter, 4, 1, &[2], 0);
        assert_eq!(packet[0], 4);
        assert_eq!(packet[1], 1);
        assert_eq!(packet[2], 1);
        assert_eq!(packet[3], 14);
        assert_eq!(packet[4], 2);
        assert_eq!(packet[30], 0);
    }

    #[test]
    fn seq_wraps_and_skips_zero() {
        let mut counter = SeqCounter::new();
        for _ in 0..255 {
            let _ = counter.next();
        }
        assert_eq!(counter.next(), 1);
    }

    #[test]
    fn echo_report_validation() {
        let mut counter = SeqCounter::new();
        let pkt = create_command_packet(&mut counter, 2, 2, &[1, 0x1F], 255);
        let good = [0xBC, 0x06, pkt[0], pkt[1], pkt[2], pkt[3], 1, 0x1F];
        assert!(matches_echo_report(&good, &pkt));

        let wrong_seq = [0xBC, 0x06, pkt[0], pkt[1].wrapping_add(1), pkt[2], pkt[3], 1, 0x1F];
        assert!(!matches_echo_report(&wrong_seq, &pkt));

        let wrong_rid = [0xBD, 0x06, pkt[0], pkt[1], pkt[2], pkt[3], 1, 0x1F];
        assert!(!matches_echo_report(&wrong_rid, &pkt));

        assert!(!matches_echo_report(&good[..4], &pkt));
    }
}
