use std::path::Path;
use serde::{Serialize, Deserialize};

#[derive(Serialize, Deserialize, Debug, Clone, PartialEq)]
pub struct AppConfig {
    pub theme_style: String,
    pub theme_mode: String,
}

impl Default for AppConfig {
    fn default() -> Self {
        AppConfig {
            theme_style: "Minimalism".to_string(),
            theme_mode: "Light".to_string(),
        }
    }
}

impl AppConfig {
    pub fn load(path: &Path) -> Self {
        std::fs::read_to_string(path)
            .ok()
            .and_then(|content| serde_json::from_str::<AppConfig>(&content).ok())
            .unwrap_or_default()
    }

    pub fn save(&self, path: &Path) -> Result<(), std::io::Error> {
        if let Some(parent) = path.parent()
            && !parent.as_os_str().is_empty()
        {
            std::fs::create_dir_all(parent)?;
        }

        let content = serde_json::to_string_pretty(self)
            .map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidData, e))?;

        std::fs::write(path, content)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::env;
    use std::fs;

    fn get_temp_file_path(filename: &str) -> std::path::PathBuf {
        env::temp_dir().join(filename)
    }

    #[test]
    fn test_load_non_existent_file_returns_default() {
        let path = get_temp_file_path("non_existent_config.json");
        let _ = fs::remove_file(&path);

        assert_eq!(AppConfig::load(&path), AppConfig::default());
    }

    #[test]
    fn test_save_and_load_config_matches() {
        let path = get_temp_file_path("test_config_save.json");
        let _ = fs::remove_file(&path);

        let original_config = AppConfig {
            theme_style: "NeoBrutalism".to_string(),
            theme_mode: "Dark".to_string(),
        };

        original_config.save(&path).unwrap();
        assert_eq!(AppConfig::load(&path), original_config);

        let _ = fs::remove_file(&path);
    }

    #[test]
    fn test_load_invalid_json_returns_default() {
        let path = get_temp_file_path("invalid_config.json");
        fs::write(&path, "{ invalid json }").unwrap();

        assert_eq!(AppConfig::load(&path), AppConfig::default());

        let _ = fs::remove_file(&path);
    }
}
