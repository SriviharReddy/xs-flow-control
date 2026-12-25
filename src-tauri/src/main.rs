#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod config;
mod hid_manager;
mod protocol;

use config::{load_config, save_config, AppConfig};
use hid_manager::{DiagnosticsSnapshot, HidManager};
use protocol::DeviceStatus;
use std::sync::{Arc, Mutex};
use tauri::{
    menu::{MenuBuilder, MenuItemBuilder},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager,
};

const TRAY_ID: &str = "xs-flow-tray";

struct TrayState {
    last_signature: Mutex<String>,
}

#[tauri::command]
async fn get_device_status(state: tauri::State<'_, Arc<HidManager>>) -> Result<DeviceStatus, String> {
    let mgr = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || mgr.refresh_status())
        .await
        .map_err(|e| format!("Status task failed: {e}"))
}

#[tauri::command]
async fn send_mouse_command(
    state: tauri::State<'_, Arc<HidManager>>,
    cmd_id: u8,
    action_id: Option<u8>,
    data: Option<Vec<u8>>,
) -> Result<bool, String> {
    let mgr = state.inner().clone();
    let action = action_id.unwrap_or(1);
    let payload = data.unwrap_or_default();
    tauri::async_runtime::spawn_blocking(move || mgr.send_command(cmd_id, action, &payload))
        .await
        .map_err(|e| format!("Command task failed: {e}"))?
}

#[tauri::command]
async fn get_hid_diagnostics(state: tauri::State<'_, Arc<HidManager>>) -> Result<DiagnosticsSnapshot, String> {
    let mgr = state.inner().clone();
    tauri::async_runtime::spawn_blocking(move || mgr.get_diagnostics())
        .await
        .map_err(|e| format!("Diagnostics task failed: {e}"))
}

#[tauri::command]
fn clear_hid_diagnostics(state: tauri::State<'_, Arc<HidManager>>) {
    state.clear_diagnostics();
}

#[tauri::command]
fn get_app_config(app: tauri::AppHandle) -> AppConfig {
    load_config(&app)
}

#[tauri::command]
async fn update_app_config(app: tauri::AppHandle, cfg: AppConfig) -> Result<AppConfig, String> {
    tauri::async_runtime::spawn_blocking(move || {
        save_config(&app, &cfg)?;
        Ok(cfg)
    })
    .await
    .map_err(|e| format!("Config task failed: {e}"))?
}

#[tauri::command]
fn window_minimize(window: tauri::WebviewWindow) {
    let _ = window.minimize();
}

#[tauri::command]
fn window_maximize(window: tauri::WebviewWindow) {
    if window.is_maximized().unwrap_or(false) {
        let _ = window.unmaximize();
    } else {
        let _ = window.maximize();
    }
}

#[tauri::command]
fn window_close(app: tauri::AppHandle, window: tauri::WebviewWindow) {
    let cfg = load_config(&app);
    if cfg.close_to_tray {
        let _ = window.hide();
    } else {
        app.exit(0);
    }
}

#[tauri::command]
fn open_external_url(url: String) {
    if !(url.starts_with("https://") || url.starts_with("http://")) {
        return;
    }
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        let _ = std::process::Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", &url])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn();
    }
}

#[tauri::command]
fn update_tray_status(
    app: tauri::AppHandle,
    tray_state: tauri::State<'_, TrayState>,
    status: DeviceStatus,
) {
    let tooltip = if status.connected {
        let mode = match status.connection_mode.as_str() {
            "BT" => "Bluetooth LE",
            "2.4G" => "2.4G Wireless",
            "USB" => "USB Wired",
            other => other,
        };
        let battery = if status.has_battery {
            let charging = if status.battery_status == 1 {
                " (Charging)"
            } else {
                ""
            };
            format!("{}%{charging}", status.battery_level)
        } else {
            "--".to_string()
        };
        let dpi = if status.current_dpi > 0 {
            format!("{} DPI", status.current_dpi)
        } else {
            format!("Stage {}", status.current_level + 1)
        };
        format!("XS Flow Control\nConnection: {mode}\nBattery: {battery}\nDPI: {dpi}")
    } else {
        "XS Flow Control\nStatus: Disconnected".to_string()
    };

    {
        let mut last = tray_state.last_signature.lock().unwrap();
        if *last == tooltip {
            return;
        }
        *last = tooltip.clone();
    }

    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        let _ = tray.set_tooltip(Some(&tooltip));
    }
}

fn show_main_window(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

fn main() {
    let hid_manager = Arc::new(HidManager::new());

    tauri::Builder::default()
        .manage(hid_manager)
        .manage(TrayState {
            last_signature: Mutex::new(String::new()),
        })
        .invoke_handler(tauri::generate_handler![
            get_device_status,
            send_mouse_command,
            get_hid_diagnostics,
            clear_hid_diagnostics,
            get_app_config,
            update_app_config,
            window_minimize,
            window_maximize,
            window_close,
            open_external_url,
            update_tray_status,
        ])
        .setup(|app| {
            let show_item = MenuItemBuilder::with_id("show", "Open XS Flow Control").build(app)?;
            let quit_item = MenuItemBuilder::with_id("quit", "Quit").build(app)?;
            let menu = MenuBuilder::new(app)
                .items(&[&show_item, &quit_item])
                .build()?;

            TrayIconBuilder::with_id(TRAY_ID)
                .icon(app.default_window_icon().unwrap().clone())
                .tooltip("XS Flow Control")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main_window(tray.app_handle());
                    }
                })
                .on_menu_event(|app, event| match event.id().as_ref() {
                    "show" => show_main_window(app),
                    "quit" => app.exit(0),
                    _ => {}
                })
                .build(app)?;

            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                let cfg = load_config(window.app_handle());
                if cfg.close_to_tray {
                    let _ = window.hide();
                    api.prevent_close();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
