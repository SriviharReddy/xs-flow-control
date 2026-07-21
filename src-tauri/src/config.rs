use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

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

pub fn get_config_path() -> PathBuf {
    let mut p = std::env::current_exe().unwrap_or_default();
    p.pop();
    let new_path = p.join("xs_flow_config.json");
    if new_path.exists() {
        return new_path;
    }
    let old_path = p.join("amkette_app_config.json");
    if old_path.exists() {
        return old_path;
    }
    new_path
}

pub fn load_config() -> AppConfig {
    let path = get_config_path();
    if path.exists() {
        if let Ok(content) = fs::read_to_string(path) {
            if let Ok(cfg) = serde_json::from_str(&content) {
                return cfg;
            }
        }
    }
    AppConfig::default()
}

pub fn save_config(config: &AppConfig) -> Result<(), String> {
    let path = get_config_path();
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
    fn test_config_serialization() {
        let cfg = AppConfig { close_to_tray: true };
        let json = serde_json::to_string(&cfg).unwrap();
        assert_eq!(json, r#"{"close_to_tray":true}"#);

        let deserialized: AppConfig = serde_json::from_str(&json).unwrap();
        assert_eq!(cfg, deserialized);
    }
}

