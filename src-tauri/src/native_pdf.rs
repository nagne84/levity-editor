use std::ffi::c_void;
use std::path::Path;

use objc2::rc::Retained;
use objc2::runtime::{Bool, ProtocolObject};
use objc2::{MainThreadOnly, define_class, msg_send, sel};
use objc2_app_kit::{
    NSPrintInfo, NSPrintJobSavingURL, NSPrintOperation, NSPrintSaveJob, NSPrintingPaginationMode,
};
use objc2_foundation::{NSObject, NSObjectProtocol, NSSize, NSString, NSURL};
use objc2_web_kit::WKWebView;

pub fn is_supported(webview: &WKWebView) -> bool {
    webview.respondsToSelector(sel!(printOperationWithPrintInfo:))
}

struct PrintContext {
    _delegate: Retained<PdfPrintDelegate>,
    _operation: Retained<NSPrintOperation>,
    on_complete: Box<dyn FnOnce(Result<(), String>)>,
}

define_class!(
    #[unsafe(super(NSObject))]
    #[thread_kind = MainThreadOnly]
    struct PdfPrintDelegate;

    unsafe impl NSObjectProtocol for PdfPrintDelegate {}

    impl PdfPrintDelegate {
        #[unsafe(method(printOperationDidRun:success:contextInfo:))]
        fn completed(&self, _operation: &NSPrintOperation, success: Bool, context: *mut c_void) {
            // AppKit invokes this once with the context owned by the print job below.
            let context = unsafe { Box::from_raw(context.cast::<PrintContext>()) };
            (context.on_complete)(if success.as_bool() {
                Ok(())
            } else {
                Err("Native PDF export failed".into())
            });
        }
    }
);

pub fn save_pdf(
    webview: &WKWebView,
    path: &Path,
    on_complete: impl FnOnce(Result<(), String>) + 'static,
) -> Result<(), String> {
    if !is_supported(webview) {
        return Err("Native PDF export requires macOS 11 or later".into());
    }
    let path = path.to_str().ok_or("Invalid PDF output path")?;
    let url = NSURL::fileURLWithPath(&NSString::from_str(path));
    let info = NSPrintInfo::new();
    let points_per_mm = 72.0 / 25.4;
    info.setPaperSize(NSSize::new(210.0 * points_per_mm, 297.0 * points_per_mm));
    info.setTopMargin(15.0 * points_per_mm);
    info.setBottomMargin(15.0 * points_per_mm);
    info.setLeftMargin(15.0 * points_per_mm);
    info.setRightMargin(15.0 * points_per_mm);
    info.setHorizontalPagination(NSPrintingPaginationMode::Fit);
    info.setVerticalPagination(NSPrintingPaginationMode::Automatic);
    info.setHorizontallyCentered(false);
    info.setVerticallyCentered(false);

    // The dictionary key requires an NSURL; the WKWebView is used on its owning UI thread.
    let operation = unsafe {
        info.setJobDisposition(NSPrintSaveJob);
        info.dictionary()
            .setObject_forKey(&url, ProtocolObject::from_ref(NSPrintJobSavingURL));
        webview.printOperationWithPrintInfo(&info)
    };
    let view = operation
        .view()
        .ok_or("WebKit did not create a printing view")?;
    view.setFrame(webview.bounds());
    // WebKit waits for pagination on a printing thread; the main thread must process its replies.
    operation.setCanSpawnSeparateThread(true);
    let window = webview
        .window()
        .ok_or("PDF export requires an attached WebView")?;
    operation.setShowsPrintPanel(false);
    operation.setShowsProgressPanel(false);
    let delegate: Retained<PdfPrintDelegate> =
        unsafe { msg_send![PdfPrintDelegate::alloc(webview.mtm()), init] };
    let context = Box::new(PrintContext {
        _delegate: delegate.clone(),
        _operation: operation.clone(),
        on_complete: Box::new(on_complete),
    });
    unsafe {
        operation.runOperationModalForWindow_delegate_didRunSelector_contextInfo(
            &window,
            Some(&delegate),
            Some(sel!(printOperationDidRun:success:contextInfo:)),
            Box::into_raw(context).cast(),
        );
    }
    Ok(())
}
