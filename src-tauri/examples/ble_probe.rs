//! Exploratory BLE probe: hold col05 (input) and col06 (feature) open at the
//! same time, queue a read on col05, then trigger status via feature(5)/feature(6)
//! on col06. Run with: cargo run --example ble_probe

use std::time::{Duration, Instant};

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
use windows::Win32::Foundation::{GENERIC_READ, GENERIC_WRITE, WAIT_OBJECT_0};
use windows::Win32::Storage::FileSystem::{
    CreateFileW, FILE_FLAG_OVERLAPPED, FILE_SHARE_READ, FILE_SHARE_WRITE, OPEN_EXISTING,
};
use windows::Win32::System::IO::{CancelIo, GetOverlappedResult, OVERLAPPED};
use windows::Win32::System::Threading::{CreateEventW, WaitForSingleObject};

const PIDS: [u16; 3] = [0x026D, 0x026E, 0x026F];

struct HandleGuard(windows::Win32::Foundation::HANDLE);

impl Drop for HandleGuard {
    fn drop(&mut self) {
        if !self.0.is_invalid() {
            unsafe {
                let _ = windows::Win32::Foundation::CloseHandle(self.0);
            }
        }
    }
}

struct PreparsedGuard(PHIDP_PREPARSED_DATA);

impl Drop for PreparsedGuard {
    fn drop(&mut self) {
        unsafe {
            let _ = HidD_FreePreparsedData(self.0);
        }
    }
}

fn main() {
    let paths = hid_interface_paths();
    println!("{} interfaces total", paths.len());
    let mut col05_handle = None;
    let mut col06_handle = None;

    for (path, pid) in paths {
        let lower = path.to_ascii_lowercase();
        if !PIDS.contains(&pid) {
            continue;
        }
        let col = ["col01", "col02", "col03", "col04", "col05", "col06"]
            .iter()
            .find(|c| lower.contains(**c))
            .copied()
            .unwrap_or("col??");

        let Ok(handle) = open_overlapped(&path) else {
            println!("{col}: open FAILED");
            continue;
        };
        let guard = HandleGuard(handle);

        unsafe {
            let mut preparsed = PHIDP_PREPARSED_DATA(0);
            if HidD_GetPreparsedData(handle, &mut preparsed) {
                let _pp = PreparsedGuard(preparsed);
                let mut caps = HIDP_CAPS::default();
                if HidP_GetCaps(preparsed, &mut caps).is_ok() {
                    println!(
                        "{col}: inputLen={} outputLen={} featureLen={}",
                        caps.InputReportByteLength,
                        caps.OutputReportByteLength,
                        caps.FeatureReportByteLength
                    );
                }
            }
        }

        match col {
            "col05" => {
                std::mem::forget(guard);
                col05_handle = Some(handle);
            }
            "col06" => {
                std::mem::forget(guard);
                col06_handle = Some(handle);
            }
            _ => {}
        }
    }

    let Some(read_handle) = col05_handle else {
        println!("no col05 handle; aborting");
        return;
    };

    // Queue an overlapped read on col05 BEFORE triggering anything.
    let Ok(event) = (unsafe { CreateEventW(None, true, false, PCWSTR::null()) }) else {
        return;
    };
    let _eg = HandleGuard(event);
    let mut report = [0u8; 64];
    let mut overlapped = OVERLAPPED::default();
    overlapped.hEvent = event;
    unsafe {
        let ok = windows::Win32::Storage::FileSystem::ReadFile(
            read_handle,
            Some(&mut report),
            None,
            Some(&mut overlapped),
        );
        println!("col05 ReadFile queued (immediate_ok={})", ok.is_ok());

        // Poke-and-wait, several cycles: the device may only emit report 4
        // when its state changed since the previous status request.
        let Some(h6) = col06_handle else {
            println!("no col06 handle");
            return;
        };

        // Phase A: drain any stale buffered reports (no poking).
        for i in 1..=4 {
            let deadline = Instant::now() + Duration::from_millis(400);
            if WaitForSingleObject(event, remaining_ms(deadline)) == WAIT_OBJECT_0 {
                let mut bytes = 0u32;
                if GetOverlappedResult(read_handle, &overlapped, &mut bytes, false).is_ok() {
                    println!("drain {i}: got {} bytes {:02X?}", bytes, &report[..bytes as usize]);
                }
                let _ = windows::Win32::Storage::FileSystem::ReadFile(
                    read_handle,
                    Some(&mut report),
                    None,
                    Some(&mut overlapped),
                );
            } else {
                println!("drain {i}: empty");
            }
        }

        // Phase B: single poke after a fully drained buffer.
        let mut f5 = [0u8; 33];
        f5[0] = 5;
        let ok5 = HidD_GetFeature(h6, f5.as_mut_ptr() as _, f5.len() as _);
        println!(
            "poke: feature(5) ok={} data={:02X?}",
            ok5,
            &f5[..7]
        );
        let deadline = Instant::now() + Duration::from_secs(3);
        if WaitForSingleObject(event, remaining_ms(deadline)) == WAIT_OBJECT_0 {
            let mut bytes = 0u32;
            if GetOverlappedResult(read_handle, &overlapped, &mut bytes, false).is_ok() {
                println!("post-poke: LIVE report ({} bytes): {:02X?}", bytes, &report[..bytes as usize]);
                return;
            }
        } else {
            println!("post-poke: nothing within 3s");
        }

        // Re-queue and listen for spontaneous reports while user interacts.
        let _ = CancelIo(read_handle);
        let _ = windows::Win32::Storage::FileSystem::ReadFile(
            read_handle,
            Some(&mut report),
            None,
            Some(&mut overlapped),
        );
        println!("listening 10s for spontaneous reports — press mouse buttons now...");
        let deadline = Instant::now() + Duration::from_secs(10);
        loop {
            if WaitForSingleObject(event, remaining_ms(deadline)) != WAIT_OBJECT_0 {
                println!("listening: timed out");
                break;
            }
            let mut bytes = 0u32;
            if GetOverlappedResult(read_handle, &overlapped, &mut bytes, false).is_ok() {
                println!("spontaneous ({} bytes): {:02X?}", bytes, &report[..bytes as usize]);
                let _ = windows::Win32::Storage::FileSystem::ReadFile(
                    read_handle,
                    Some(&mut report),
                    None,
                    Some(&mut overlapped),
                );
            }
            if Instant::now() >= deadline {
                break;
            }
        }
    }

    for h in [col05_handle, col06_handle].into_iter().flatten() {
        unsafe {
            let _ = windows::Win32::Foundation::CloseHandle(h);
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
            if SetupDiEnumDeviceInterfaces(dev_info, None, &guid, index, &mut interface_data).is_err()
            {
                break;
            }
            let mut required = 0u32;
            let _ = SetupDiGetDeviceInterfaceDetailW(dev_info, &interface_data, None, 0, Some(&mut required), None);
            if required == 0 { continue; }
            let words = (required as usize + 7) / 8;
            let mut buffer = vec![0u64; words];
            let detail = buffer.as_mut_ptr() as *mut SP_DEVICE_INTERFACE_DETAIL_DATA_W;
            (*detail).cbSize = std::mem::size_of::<SP_DEVICE_INTERFACE_DETAIL_DATA_W>() as u32;
            if SetupDiGetDeviceInterfaceDetailW(dev_info, &interface_data, Some(detail), required, None, None).is_err() { continue; }
            let wide = (*detail).DevicePath.as_ptr();
            let length = (0..).take_while(|&index| *wide.add(index) != 0).count();
            let path = String::from_utf16_lossy(std::slice::from_raw_parts(wide, length));
            let lower = path.to_ascii_lowercase();
            let pid = ["pid_", "pid&"].iter().find_map(|key| {
                lower.find(key).and_then(|i| u16::from_str_radix(&lower[i + 4..i + 8], 16).ok())
            }).unwrap_or(0);
            paths.push((path, pid));
        }
        let _ = SetupDiDestroyDeviceInfoList(dev_info);
        paths
    }
}

fn open_overlapped(path: &str) -> Result<windows::Win32::Foundation::HANDLE, String> {
    let wide: Vec<u16> = path.encode_utf16().chain(std::iter::once(0)).collect();
    unsafe {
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
}

fn remaining_ms(deadline: Instant) -> u32 {
    deadline.saturating_duration_since(Instant::now()).as_millis().min(u32::MAX as u128) as u32
}
