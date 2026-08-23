//! Standalone HID communication probe for live testing.
//! Run with: cargo run --example hid_probe

use hidapi::HidApi;

const VID: u16 = 0x04F3;

fn mode(pid: u16) -> &'static str {
    match pid {
        0x026D => "BLE",
        0x026E => "USB",
        0x026F => "2.4G",
        _ => "?",
    }
}

fn main() {
    let mut api = HidApi::new().expect("hidapi init");
    api.refresh_devices().unwrap();

    let mut found = false;
    for dev in api.device_list() {
        if dev.vendor_id() == VID {
            println!(
                "device: pid=0x{:04X} ({}) usage_page=0x{:04X} usage=0x{:04X} path={}",
                dev.product_id(),
                mode(dev.product_id()),
                dev.usage_page(),
                dev.usage(),
                dev.path().to_string_lossy()
            );
            found = true;
        }
    }
    if !found {
        println!("NO matching devices found (VID 0x04F3)");
        return;
    }

    // Try opening each matching device and querying status.
    let matching_paths: Vec<(u16, std::ffi::CString)> = api
        .device_list()
        .filter(|d| d.vendor_id() == VID)
        .map(|d| (d.product_id(), d.path().to_owned()))
        .collect();

    for (pid, path) in matching_paths {
        let device = match api.open_path(&path) {
            Ok(d) => d,
            Err(e) => {
                eprintln!("Failed to open device at {:?}: {e}", path);
                continue;
            }
        };

        println!("\n=== probing pid=0x{:04X} ({}) ===", pid, mode(pid));
        println!("manufacturer: {:?}, product: {:?}", device.get_manufacturer_string().ok(), device.get_product_string().ok());

        // Vendor: receiveFeatureReport(5) triggers a fresh status collection,
        // response arrives as report 4 on the input pipe.
        let mut buf = [0u8; 32];
        buf[0] = 5;
        match device.get_feature_report(&mut buf) {
            Ok(n) => println!("get_feature_report(5) ok, {} bytes: {:02X?}", n, &buf[..n]),
            Err(e) => println!("get_feature_report(5) FAILED: {e}"),
        }

        match device.read_timeout(&mut buf, 2000) {
            Ok(0) => println!("read_timeout: no input report within 2s"),
            Ok(n) => {
                println!("input report ({} bytes): {:02X?}", n, &buf[..n]);
                if buf[0] == 4 && n >= 9 {
                    println!(
                        "  parsed: linkStatus={} level={} rateCode={} battery={}% batStatus={} light={} maxRate=? sensor=0x{:02X}",
                        buf[1], buf[2], buf[3], buf[4], buf[5], buf[6], buf[9.min(n) - 1]
                    );
                }
            }
            Err(e) => println!("read_timeout FAILED: {e}"),
        }

        // Ack check: vendor does receiveFeatureReport(6) after sending a
        // command. Read-only probe: just try reading it.
        let mut ack = [0u8; 32];
        ack[0] = 6;
        match device.get_feature_report(&mut ack) {
            Ok(n) => println!("get_feature_report(6) ok, {} bytes: {:02X?}", n, &ack[..n]),
            Err(e) => println!("get_feature_report(6) FAILED: {e}"),
        }
    }
}
