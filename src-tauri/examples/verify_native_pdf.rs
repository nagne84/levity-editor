#[cfg(target_os = "macos")]
fn main() -> Result<(), Box<dyn std::error::Error>> {
    use std::time::{Duration, Instant};

    use objc2::{MainThreadMarker, MainThreadOnly};
    use objc2_app_kit::{NSApplication, NSBackingStoreType, NSWindow, NSWindowStyleMask};
    use objc2_foundation::{NSDate, NSPoint, NSRect, NSRunLoop, NSSize, NSString};
    use objc2_web_kit::WKWebView;

    let args: Vec<String> = std::env::args().collect();
    if args.len() != 3 {
        return Err("Usage: cargo run --example verify_native_pdf -- input.html output.pdf".into());
    }
    let html = std::fs::read_to_string(&args[1])?;
    std::thread::spawn(|| {
        std::thread::sleep(Duration::from_secs(30));
        eprintln!("Native PDF verification timed out");
        std::process::exit(2);
    });
    let mtm = MainThreadMarker::new().ok_or("Native PDF check must run on the main thread")?;
    let _app = NSApplication::sharedApplication(mtm);
    let rect = NSRect::new(NSPoint::new(0.0, 0.0), NSSize::new(1200.0, 900.0));
    let window = unsafe {
        NSWindow::initWithContentRect_styleMask_backing_defer(
            NSWindow::alloc(mtm),
            rect,
            NSWindowStyleMask::Borderless,
            NSBackingStoreType::Buffered,
            false,
        )
    };
    let webview = unsafe { WKWebView::initWithFrame(WKWebView::alloc(mtm), rect) };
    window.setContentView(Some(&webview));
    unsafe {
        webview.loadHTMLString_baseURL(&NSString::from_str(&html), None);
    }
    let deadline = Instant::now() + Duration::from_secs(30);
    loop {
        NSRunLoop::currentRunLoop().runUntilDate(&NSDate::dateWithTimeIntervalSinceNow(0.01));
        if !unsafe { webview.isLoading() } {
            break;
        }
        if Instant::now() > deadline {
            return Err("Native document load timed out".into());
        }
    }
    let (sender, receiver) = std::sync::mpsc::channel();
    levity_editor_lib::native_pdf::save_pdf(
        &webview,
        std::path::Path::new(&args[2]),
        move |result| {
            let _ = sender.send(result);
        },
    )?;
    loop {
        NSRunLoop::currentRunLoop().runUntilDate(&NSDate::dateWithTimeIntervalSinceNow(0.01));
        if let Ok(result) = receiver.try_recv() {
            result?;
            break;
        }
        if Instant::now() > deadline {
            return Err("Native PDF output timed out".into());
        }
    }
    println!("Native PDF saved: {}", args[2]);
    Ok(())
}

#[cfg(not(target_os = "macos"))]
fn main() {
    eprintln!("The native PDF verification example requires macOS.");
    std::process::exit(1);
}
