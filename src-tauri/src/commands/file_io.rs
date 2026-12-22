use std::fs;
use std::path::Path;
use serde::Serialize;
use tauri::AppHandle;
use tauri_plugin_dialog::DialogExt;
use std::collections::HashMap;
use std::sync::Mutex;
use std::sync::OnceLock;
use tauri::{WebviewUrl, WebviewWindowBuilder};

#[derive(Serialize)]
pub struct FileDialogResult {
    pub path: String,
    pub content: String,
}

#[tauri::command]
pub fn read_file(path: String) -> Result<String, String> {
    let path_ref = Path::new(&path);
    if !path_ref.exists() {
        return Err(format!("File not found: {}", path));
    }

    let bytes = fs::read(path_ref)
        .map_err(|e| format!("Failed to read file: {}", e))?;

    String::from_utf8(bytes)
        .map_err(|_| "Failed to decode file: invalid UTF-8 sequence".to_string())
}

#[tauri::command]
pub fn write_file(path: String, content: String) -> Result<(), String> {
    let path_ref = Path::new(&path);

    if let Some(parent) = path_ref.parent()
        && !parent.as_os_str().is_empty()
    {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create directory: {}", e))?;
    }

    fs::write(path_ref, content)
        .map_err(|e| format!("Failed to write file: {}", e))
}

#[tauri::command]
pub async fn open_file_dialog(app: AppHandle) -> Result<Option<FileDialogResult>, String> {
    let Some(file_path) = app
        .dialog()
        .file()
        .add_filter("Supported Files", &["txt", "md", "json", "jsonc", "html", "htm"])
        .blocking_pick_file()
    else {
        return Ok(None);
    };

    let path_str = file_path.to_string();
    let content = read_file(path_str.clone())?;
    Ok(Some(FileDialogResult {
        path: path_str,
        content,
    }))
}

#[tauri::command]
pub async fn save_file_dialog(
    app: AppHandle,
    content: String,
    default_name: Option<String>,
) -> Result<Option<String>, String> {
    let mut builder = app
        .dialog()
        .file()
        .add_filter("Supported Files", &["txt", "md", "json", "jsonc", "html", "htm"]);

    if let Some(name) = default_name {
        builder = builder.set_file_name(name);
    }

    let Some(file_path) = builder.blocking_save_file() else {
        return Ok(None);
    };

    let path_str = file_path.to_string();
    write_file(path_str.clone(), content)?;
    Ok(Some(path_str))
}

#[tauri::command]
pub async fn save_file_dialog_pdf(
    app: AppHandle,
    pdf_bytes: Vec<u8>,
    default_name: Option<String>,
) -> Result<Option<String>, String> {
    let Some(path_str) = pick_pdf_path(&app, default_name) else {
        return Ok(None);
    };
    let path_ref = Path::new(&path_str);
    if let Some(parent) = path_ref.parent()
        && !parent.as_os_str().is_empty()
    {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create directory: {}", e))?;
    }
    fs::write(path_ref, pdf_bytes)
        .map_err(|e| format!("Failed to write PDF file: {}", e))?;
    Ok(Some(path_str))
}

pub fn pick_pdf_path(app: &AppHandle, default_name: Option<String>) -> Option<String> {
    let mut builder = app
        .dialog()
        .file()
        .add_filter("PDF Document", &["pdf"]);

    let file_name = match default_name {
        Some(name) => {
            if let Some(stem) = name.strip_suffix(".md").or_else(|| name.strip_suffix(".txt")) {
                format!("{stem}.pdf")
            } else if name.ends_with(".pdf") {
                name
            } else {
                format!("{name}.pdf")
            }
        }
        None => "untitled.pdf".to_string(),
    };

    builder = builder.set_file_name(file_name);
    builder.blocking_save_file().map(|file| file.to_string())
}

#[tauri::command]
pub fn save_file_as_new(
    old_path: String,
    new_name: String,
    content: String,
) -> Result<String, String> {
    let old_path_ref = Path::new(&old_path);
    let parent = old_path_ref
        .parent()
        .ok_or_else(|| "Failed to get parent directory of the file".to_string())?;

    let new_path = parent.join(new_name);
    let new_path_str = new_path.to_string_lossy().to_string();

    write_file(new_path_str.clone(), content)?;
    Ok(new_path_str)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::env;
    use std::io::Write;

    fn get_temp_file_path(filename: &str) -> std::path::PathBuf {
        env::temp_dir().join(filename)
    }

    #[test]
    fn test_read_non_existent_file_returns_error() {
        let path = get_temp_file_path("non_existent_file.txt");
        let _ = fs::remove_file(&path);

        let result = read_file(path.to_string_lossy().to_string());
        assert!(result.is_err());
        assert!(result.unwrap_err().contains("File not found"));
    }

    #[test]
    fn test_read_invalid_utf8_file_returns_error() {
        let path = get_temp_file_path("invalid_utf8.txt");
        let mut file = fs::File::create(&path).unwrap();
        file.write_all(&[0xff, 0xfe, 0xfd]).unwrap();

        let result = read_file(path.to_string_lossy().to_string());
        assert!(result.is_err());
        assert!(result.unwrap_err().contains("invalid UTF-8 sequence"));

        let _ = fs::remove_file(&path);
    }

    #[test]
    fn test_write_and_read_file_success() {
        let path = get_temp_file_path("test_write_read.txt");
        let _ = fs::remove_file(&path);

        let path_str = path.to_string_lossy().to_string();
        let test_content = "Hello, Tauri World!\nThis is a TDD test.".to_string();

        write_file(path_str.clone(), test_content.clone()).unwrap();
        assert_eq!(read_file(path_str).unwrap(), test_content);

        let _ = fs::remove_file(&path);
    }

    #[test]
    fn test_save_file_as_new_success() {
        let old_path = get_temp_file_path("old_file.txt");
        let new_name = "new_file_copied.txt".to_string();
        let test_content = "This is copied content for new file.".to_string();

        let new_path_str =
            save_file_as_new(old_path.to_string_lossy().to_string(), new_name, test_content.clone())
                .unwrap();
        let expected_path = get_temp_file_path("new_file_copied.txt");
        assert_eq!(new_path_str, expected_path.to_string_lossy().to_string());
        assert_eq!(read_file(new_path_str).unwrap(), test_content);

        let _ = fs::remove_file(&expected_path);
    }
}

static PENDING_FILES: OnceLock<Mutex<HashMap<String, String>>> = OnceLock::new();

pub fn get_pending_files() -> &'static Mutex<HashMap<String, String>> {
    PENDING_FILES.get_or_init(|| Mutex::new(HashMap::new()))
}

#[tauri::command]
pub async fn open_new_window(app: AppHandle, file_path: String) -> Result<(), String> {
    let label = format!(
        "editor_{}",
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_millis()
    );

    {
        let mut map = get_pending_files().lock().map_err(|e| e.to_string())?;
        map.insert(label.clone(), file_path);
    }

    WebviewWindowBuilder::new(&app, &label, WebviewUrl::App("index.html".into()))
        .title("Levity Editor")
        .inner_size(1000.0, 700.0)
        .min_inner_size(800.0, 600.0)
        .build()
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn get_pending_file(window: tauri::Window) -> Option<String> {
    get_pending_files().lock().ok()?.remove(window.label())
}

#[tauri::command]
pub async fn open_local_file_in_new_window(
    app: AppHandle,
    current_path: Option<String>,
    target_path: String,
) -> Result<(), String> {
    let mut resolved_path = std::path::PathBuf::from(&target_path);

    if !resolved_path.is_absolute()
        && let Some(curr) = current_path
        && let Some(parent) = std::path::Path::new(&curr).parent()
    {
        resolved_path = parent.join(target_path);
    }

    let final_path = if resolved_path.exists() {
        resolved_path
            .canonicalize()
            .map_err(|e| format!("Failed to resolve absolute path: {}", e))?
    } else {
        resolved_path
    };

    open_new_window(app, final_path.to_string_lossy().to_string()).await
}
