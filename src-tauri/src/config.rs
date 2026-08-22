use serde::{Deserialize, Serialize};
use std::fs;
use tauri::Manager;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct AppConfig {
    pub close_to_tray: bool,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            close_to_tray: true,
        }
    }
}

/// Store the config under the OS per-user application-data directory so it
/// works even when the app is installed in a read-only location like
/// `C:\Program Files`.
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
    fs::write(path, json).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_default_config() {
        let cfg = AppConfig::default();
        assert!(cfg.close_to_tray);
    }

    #[test]
    fn test_config_serialization_roundtrip() {
        let cfg = AppConfig { close_to_tray: false };
        let json = serde_json::to_string(&cfg).unwrap();
        assert_eq!(json, r#"{"close_to_tray":false}"#);

        let deserialized: AppConfig = serde_json::from_str(&json).unwrap();
        assert_eq!(cfg, deserialized);
    }

    #[test]
    fn test_corrupt_config_falls_back_to_default() {
        let parsed: Option<AppConfig> = serde_json::from_str("not json{").ok();
        assert_eq!(parsed.unwrap_or_default(), AppConfig::default());
    }
}
