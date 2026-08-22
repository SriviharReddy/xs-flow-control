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
    state.refresh_status()
}

#[tauri::command]
fn get_app_config(app: tauri::AppHandle) -> AppConfig {
    load_config(&app)
}

#[tauri::command]
fn send_mouse_command(
    state: tauri::State<'_, Arc<HidManager>>,
    cmd_id: u8,
    action_id: Option<u8>,
    data: Option<Vec<u8>>,
) -> Result<bool, String> {
    if !state.refresh_status().writable {
        return Err("Bluetooth configuration is blocked by Windows; connect the mouse with USB or its 2.4G dongle.".to_string());
    }
    state.send_command(cmd_id, action_id.unwrap_or(1), data.as_deref().unwrap_or(&[]))
}

#[tauri::command]
fn update_app_config(app: tauri::AppHandle, cfg: AppConfig) -> Result<bool, String> {
    save_config(&app, &cfg)?;
    Ok(true)
}

fn main() {
    let hid_manager = Arc::new(HidManager::new());

    tauri::Builder::default()
        .manage(hid_manager)
        .invoke_handler(tauri::generate_handler![
            get_device_status,
            send_mouse_command,
            update_app_config,
            get_app_config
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
                let cfg = load_config(window.app_handle());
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
