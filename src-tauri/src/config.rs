use serde::{Deserialize, Serialize};
use std::fs;
use tauri::Manager;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct AppConfig {
    #[serde(default = "default_true")]
    pub close_to_tray: bool,
    #[serde(default)]
    pub start_on_boot: bool,
}

fn default_true() -> bool {
    true
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            close_to_tray: true,
            start_on_boot: false,
        }
    }
}

/// Store the config under the OS per-user application-data directory so it
/// works even when the app is installed in a read-only location.
pub fn get_config_path(app: &tauri::AppHandle) -> Result<std::path::PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("failed to resolve app data dir: {e}"))?;
    Ok(dir.join("xs_flow_config.json"))
}

pub fn load_config(app: &tauri::AppHandle) -> AppConfig {
    match get_config_path(app) {
        Ok(path) if path.exists() => fs::read_to_string(path)
            .ok()
            .and_then(|content| serde_json::from_str(&content).ok())
            .unwrap_or_default(),
        _ => AppConfig::default(),
    }
}

pub fn save_config(app: &tauri::AppHandle, config: &AppConfig) -> Result<(), String> {
    let path = get_config_path(app)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let json = serde_json::to_string_pretty(config).map_err(|e| e.to_string())?;
    fs::write(path, json).map_err(|e| e.to_string())?;
    apply_autostart(config.start_on_boot);
    Ok(())
}

#[cfg(target_os = "windows")]
fn apply_autostart(enabled: bool) {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    const RUN_KEY: &str = r"HKCU\Software\Microsoft\Windows\CurrentVersion\Run";
    const APP_NAME: &str = "XS Flow Control";

    if enabled {
        if let Ok(exe) = std::env::current_exe() {
            let value = format!("\"{}\"", exe.display());
            let _ = std::process::Command::new("reg")
                .args(["add", RUN_KEY, "/v", APP_NAME, "/t", "REG_SZ", "/d", &value, "/f"])
                .creation_flags(CREATE_NO_WINDOW)
                .status();
        }
    } else {
        let _ = std::process::Command::new("reg")
            .args(["delete", RUN_KEY, "/v", APP_NAME, "/f"])
            .creation_flags(CREATE_NO_WINDOW)
            .status();
    }
}

#[cfg(not(target_os = "windows"))]
fn apply_autostart(_enabled: bool) {}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_default_config() {
        let cfg = AppConfig::default();
        assert!(cfg.close_to_tray);
        assert!(!cfg.start_on_boot);
    }

    #[test]
    fn test_config_serialization_roundtrip() {
        let cfg = AppConfig {
            close_to_tray: false,
            start_on_boot: true,
        };
        let json = serde_json::to_string(&cfg).unwrap();
        let deserialized: AppConfig = serde_json::from_str(&json).unwrap();
        assert_eq!(cfg, deserialized);
    }

    #[test]
    fn test_legacy_config_defaults_start_on_boot() {
        let parsed: AppConfig = serde_json::from_str(r#"{"close_to_tray":false}"#).unwrap();
        assert!(!parsed.close_to_tray);
        assert!(!parsed.start_on_boot);
    }

    #[test]
    fn test_corrupt_config_falls_back_to_default() {
        let parsed: Option<AppConfig> = serde_json::from_str("not json{").ok();
        assert_eq!(parsed.unwrap_or_default(), AppConfig::default());
    }
}
