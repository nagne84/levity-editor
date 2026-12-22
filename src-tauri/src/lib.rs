pub mod models;
pub mod commands;
#[cfg(target_os = "macos")]
pub mod native_pdf;

use std::sync::atomic::{AtomicBool, Ordering};
static IS_COLD_START: AtomicBool = AtomicBool::new(true);

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            commands::config::load_config,
            commands::config::save_config,
            commands::file_io::read_file,
            commands::file_io::write_file,
            commands::file_io::open_file_dialog,
            commands::file_io::save_file_dialog,
            commands::file_io::save_file_dialog_pdf,
            commands::pdf::supports_native_pdf_export,
            commands::pdf::export_preview_pdf,
            commands::file_io::save_file_as_new,
            commands::file_io::open_new_window,
            commands::file_io::get_pending_file,
            commands::file_io::open_local_file_in_new_window
        ])
        .setup(|app| {
            if let Some(potential_path) = std::env::args().skip(1).find(|arg| !arg.starts_with('-')) {
                let path = std::path::Path::new(&potential_path);
                let abs_path = if path.is_absolute() {
                    path.to_path_buf()
                } else {
                    std::env::current_dir()
                        .map(|cwd| cwd.join(path))
                        .unwrap_or_else(|_| path.to_path_buf())
                };
                let path_str = abs_path
                    .canonicalize()
                    .unwrap_or(abs_path)
                    .to_string_lossy()
                    .to_string();

                IS_COLD_START.store(false, Ordering::SeqCst);
                if let Ok(mut map) = commands::file_io::get_pending_files().lock() {
                    map.insert("main".to_string(), path_str);
                }
            }

            #[cfg(target_os = "macos")]
            {
                use tauri::menu::{AboutMetadata, Menu, SubmenuBuilder, PredefinedMenuItem};

                let about_metadata = AboutMetadata {
                    name: Some("Levity Editor".to_string()),
                    version: Some("0.1.0".to_string()),
                    authors: Some(vec!["nagne".to_string()]),
                    comments: Some("필요해서 만들어서 쓰는 간단한 텍스트 에디터".to_string()),
                    copyright: Some("nagne".to_string()),
                    credits: Some("필요해서 만들어서 쓰는 간단한 텍스트 에디터".to_string()),
                    ..Default::default()
                };

                let app_menu = SubmenuBuilder::new(app, "Levity Editor")
                    .about(Some(about_metadata))
                    .separator()
                    .services()
                    .separator()
                    .hide()
                    .hide_others()
                    .show_all()
                    .separator()
                    .quit()
                    .build()?;

                let file_menu = SubmenuBuilder::new(app, "File")
                    .item(&PredefinedMenuItem::close_window(app, None)?)
                    .build()?;

                let edit_menu = SubmenuBuilder::new(app, "Edit")
                    .undo()
                    .redo()
                    .separator()
                    .cut()
                    .copy()
                    .paste()
                    .select_all()
                    .build()?;

                let view_menu = SubmenuBuilder::new(app, "View")
                    .item(&PredefinedMenuItem::fullscreen(app, None)?)
                    .build()?;

                let window_menu = SubmenuBuilder::new(app, "Window")
                    .item(&PredefinedMenuItem::minimize(app, None)?)
                    .item(&PredefinedMenuItem::maximize(app, None)?)
                    .separator()
                    .item(&PredefinedMenuItem::bring_all_to_front(app, None)?)
                    .build()?;

                let menu = Menu::new(app)?;
                menu.append(&app_menu)?;
                menu.append(&file_menu)?;
                menu.append(&edit_menu)?;
                menu.append(&view_menu)?;
                menu.append(&window_menu)?;

                app.set_menu(menu)?;
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application");

    app.run(|app_handle, event| {
        #[cfg(target_os = "macos")]
        if let tauri::RunEvent::Opened { urls } = event {
            for url in urls {
                if url.scheme() == "file"
                    && let Ok(path) = url.to_file_path()
                {
                    let path_str = path.to_string_lossy().to_string();
                    if IS_COLD_START.swap(false, Ordering::SeqCst) {
                        if let Ok(mut map) = commands::file_io::get_pending_files().lock() {
                            map.insert("main".to_string(), path_str);
                        }
                    } else {
                        let app_handle_clone = app_handle.clone();
                        tauri::async_runtime::spawn(async move {
                            if let Err(e) = commands::file_io::open_new_window(app_handle_clone, path_str).await {
                                eprintln!("Failed to open file in new window: {}", e);
                            }
                        });
                    }
                }
            }
        }
    });
}
