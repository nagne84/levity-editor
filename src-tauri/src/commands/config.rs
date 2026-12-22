use tauri::AppHandle;
use crate::models::config::AppConfig;
use std::path::PathBuf;
use tauri::Manager;

fn get_config_path(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_config_dir()
        .map(|mut p| {
            p.push("config.json");
            p
        })
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub fn load_config(app: AppHandle) -> AppConfig {
    get_config_path(&app)
        .map(|path| AppConfig::load(&path))
        .unwrap_or_default()
}

#[tauri::command]
pub fn save_config(app: AppHandle, config: AppConfig) -> Result<(), String> {
    let path = get_config_path(&app)?;
    config.save(&path).map_err(|e| e.to_string())
}
