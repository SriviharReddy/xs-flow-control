#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod protocol;
mod hid_manager;
mod config;

use hid_manager::HidManager;
use protocol::DeviceStatus;
use config::{AppConfig, load_config, save_config};
use std::sync::Arc;
use tauri::{
    Manager,
    menu::{MenuBuilder, MenuItemBuilder},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
};

#[tauri::command]
fn get_device_status(state: tauri::State<'_, Arc<HidManager>>) -> DeviceStatus {
    let _ = state.scan_and_connect();
    let status_guard = state.status.lock().unwrap();
    status_guard.clone()
}

#[tauri::command]
fn send_mouse_command(
    state: tauri::State<'_, Arc<HidManager>>,
    cmd_id: u8,
    payload: Vec<u8>,
) -> Result<bool, String> {
    state.send_command(cmd_id, &payload)
}

#[tauri::command]
fn get_app_config() -> AppConfig {
    load_config()
}

#[tauri::command]
fn update_app_config(cfg: AppConfig) -> Result<bool, String> {
    save_config(&cfg)?;
    Ok(true)
}

fn main() {
    let hid_manager = Arc::new(HidManager::new());

    tauri::Builder::default()
        .manage(hid_manager)
        .invoke_handler(tauri::generate_handler![
            get_device_status,
            send_mouse_command,
            get_app_config,
            update_app_config
        ])
        .setup(|app| {
            let show_item = MenuItemBuilder::with_id("show", "Show").build(app)?;
            let quit_item = MenuItemBuilder::with_id("quit", "Quit").build(app)?;
            let menu = MenuBuilder::new(app)
                .items(&[&show_item, &quit_item])
                .build()?;

            TrayIconBuilder::new()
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
                        let app = tray.app_handle();
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.unminimize();
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                })
                .on_menu_event(|app, event| match event.id().as_ref() {
                    "show" => {
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.unminimize();
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                    "quit" => {
                        app.exit(0);
                    }
                    _ => {}
                })
                .build(app)?;

            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                let cfg = load_config();
                if cfg.close_to_tray {
                    let _ = window.hide();
                    api.prevent_close();
                }
                // if close_to_tray is false, let the default close/exit proceed
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
