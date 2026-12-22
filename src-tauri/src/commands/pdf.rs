#[tauri::command]
pub async fn supports_native_pdf_export(window: tauri::WebviewWindow) -> Result<bool, String> {
    #[cfg(target_os = "macos")]
    {
        let (sender, mut receiver) = tauri::async_runtime::channel(1);
        window
            .with_webview(move |platform| {
                // Tauri supplies the live WKWebView on the main thread.
                let webview = unsafe { &*platform.inner().cast::<objc2_web_kit::WKWebView>() };
                let _ = sender.try_send(crate::native_pdf::is_supported(webview));
            })
            .map_err(|error| error.to_string())?;
        receiver
            .recv()
            .await
            .ok_or("WebView closed during PDF export".into())
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = window;
        Ok(false)
    }
}

#[tauri::command]
pub async fn export_preview_pdf(
    app: tauri::AppHandle,
    window: tauri::WebviewWindow,
    default_name: Option<String>,
) -> Result<Option<String>, String> {
    #[cfg(target_os = "macos")]
    {
        let Some(path) = super::file_io::pick_pdf_path(&app, default_name) else {
            return Ok(None);
        };
        let output = std::path::PathBuf::from(&path);
        if let Some(parent) = output.parent() {
            std::fs::create_dir_all(parent).map_err(|error| error.to_string())?;
        }
        let (sender, mut receiver) = tauri::async_runtime::channel(1);
        window
            .with_webview(move |platform| {
                // The pointer and its UI-thread lifetime are provided by Tauri.
                let webview = unsafe { &*platform.inner().cast::<objc2_web_kit::WKWebView>() };
                let completion = sender.clone();
                let result = crate::native_pdf::save_pdf(webview, &output, move |result| {
                    let _ = completion.try_send(result);
                });
                if let Err(error) = result {
                    let _ = sender.try_send(Err(error));
                }
            })
            .map_err(|error| error.to_string())?;
        receiver
            .recv()
            .await
            .ok_or("WebView closed during PDF export")??;
        Ok(Some(path))
    }
    #[cfg(not(target_os = "macos"))]
    {
        let _ = (app, window, default_name);
        Err("Native PDF export is not available on this platform".into())
    }
}
