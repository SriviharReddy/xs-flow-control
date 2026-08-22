//! Packet protocol for the XS Flow 2 Speed mouse.
//!
//! This mirrors the original WebHID `app.js` implementation so the existing
//! packet format stays byte-for-byte compatible:
//!
//! ```text
//! [commandId, seq, actionId, checksum, data..., padding]
//! ```
//!
//! The checksum is `6 + sum(all payload bytes)` masked to a single byte and
//! inserted at index 3, shifting the data bytes one position to the right.

pub const VID: u16 = 0x04F3;
pub const PID_BLE: u16 = 0x026D;
pub const PID_USB: u16 = 0x026E;
pub const PID_WIRELESS: u16 = 0x026F;

#[derive(Debug, Clone, serde::Serialize)]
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

    /// Returns the next sequence number.
    ///
    /// Wraps in the range `1..=255` (never `0`), matching the original app.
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
///
/// Returns a 31-byte vector: `[payload..3, checksum, payload[3..]]`.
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
///
/// * `command_id`  -> byte 0
/// * `action_id`   -> byte 2
/// * `data_bytes`  -> appended starting at byte 4 (after checksum)
/// * `pad_value`   -> fill value for unused trailing bytes (default 0xFF)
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

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn checksum_inserts_at_index_3() {
        let mut payload = vec![0u8; 30];
        payload[0] = 4; // command id
        payload[1] = 1; // seq
        payload[2] = 1; // action id
        payload[3] = 2; // data (500 Hz polling rate)
        let result = set_checksum(payload);
        assert_eq!(result.len(), 31, "final payload must be 31 bytes");
        // 6 + 4 + 1 + 1 + 2 = 14
        assert_eq!(result[3], 14, "checksum must be 14");
        assert_eq!(result[4], 2, "data value must shift to index 4");
    }

    #[test]
    fn polling_rate_packet_matches_js() {
        let mut counter = SeqCounter::new();
        let packet = create_command_packet(&mut counter, 4, 1, &[2], 0);
        assert_eq!(packet[0], 4, "command id must be 4");
        assert_eq!(packet[1], 1, "seq must be 1");
        assert_eq!(packet[2], 1, "action id must be 1");
        assert_eq!(packet[3], 14, "checksum must be 14");
        assert_eq!(packet[4], 2, "value must be 2 (500 Hz)");
        assert_eq!(packet[30], 0, "trailing byte must be padding 0");
    }

    #[test]
    fn seq_wraps_and_skips_zero() {
        let mut counter = SeqCounter::new();
        for _ in 0..255 {
            let _ = counter.next();
        }
        // After 255 increments we wrapped back to 1 (never 0).
        assert_eq!(counter.next(), 1);
    }
}
