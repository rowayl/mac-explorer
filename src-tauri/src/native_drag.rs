use objc2::rc::Retained;
use objc2::runtime::{NSObjectProtocol, ProtocolObject};
use objc2::{define_class, msg_send, AnyThread, MainThreadMarker, MainThreadOnly};
use objc2_app_kit::{
    NSApplication, NSDragOperation, NSDraggingContext, NSDraggingItem, NSDraggingSession,
    NSDraggingSource, NSEvent, NSPasteboardWriting, NSWindow,
};
use objc2_foundation::{NSArray, NSMutableArray, NSObject, NSPoint, NSRect, NSSize, NSString, NSURL};
use tauri::{AppHandle, Emitter, Manager};

define_class!(
    #[unsafe(super(NSObject))]
    #[thread_kind = MainThreadOnly]
    #[name = "ExplorerNativeDragSource"]
    pub struct ExplorerNativeDragSource;

    unsafe impl NSObjectProtocol for ExplorerNativeDragSource {}

    unsafe impl NSDraggingSource for ExplorerNativeDragSource {
        #[allow(non_snake_case)]
        #[unsafe(method(draggingSession:sourceOperationMaskForDraggingContext:))]
        fn draggingSession_sourceOperationMaskForDraggingContext(
            &self,
            _session: &NSDraggingSession,
            _context: NSDraggingContext,
        ) -> NSDragOperation {
            NSDragOperation::Copy
        }
    }
);

impl ExplorerNativeDragSource {
    fn new(mtm: MainThreadMarker) -> Retained<Self> {
        let this = Self::alloc(mtm);
        unsafe { msg_send![this, init] }
    }
}

#[tauri::command]
pub fn begin_native_drag(app: AppHandle, label: String, paths: Vec<String>) -> Result<(), String> {
    if paths.is_empty() {
        return Ok(());
    }
    let handle = app.clone();
    app.run_on_main_thread(move || {
        let result = unsafe { start_drag(&handle, &label, &paths) };
        if let Err(message) = result {
            let _ = handle.emit("native-drag-error", message);
        }
    })
    .map_err(|e| e.to_string())
}

unsafe fn start_drag(app: &AppHandle, label: &str, paths: &[String]) -> Result<(), String> {
    let mtm = MainThreadMarker::new().ok_or_else(|| "无法获取主线程".to_string())?;
    let window = app
        .get_webview_window(label)
        .ok_or_else(|| "找不到当前窗口".to_string())?
        .ns_window()
        .map_err(|e| e.to_string())?;
    let window_ref = (window as *mut NSWindow).as_ref();
    let window: &NSWindow = window_ref.ok_or_else(|| "无法读取原生窗口".to_string())?;
    let view = window.contentView().ok_or_else(|| "无法读取窗口内容视图".to_string())?;

    let app = NSApplication::sharedApplication(mtm);
    let event = app
        .currentEvent()
        .ok_or_else(|| "没有可用的鼠标事件，请按住文件后再拖出".to_string())?;
    let mouse = NSEvent::mouseLocation();

    let array = NSMutableArray::<NSDraggingItem>::array();
    for (index, path) in paths.iter().enumerate() {
        let url = NSURL::fileURLWithPath(&NSString::from_str(path));
        let writer: Retained<ProtocolObject<dyn NSPasteboardWriting>> = ProtocolObject::from_retained(url);
        let item = NSDraggingItem::initWithPasteboardWriter(NSDraggingItem::alloc(), &writer);
        let origin = NSPoint::new(mouse.x - 16.0 + index as f64 * 3.0, mouse.y - 16.0);
        item.setDraggingFrame(NSRect::new(origin, NSSize::new(32.0, 32.0)));
        array.addObject(&item);
    }
    let items = NSArray::<NSDraggingItem>::arrayWithArray(&array);

    let source = ExplorerNativeDragSource::new(mtm);
    let source_obj: Retained<ProtocolObject<dyn NSDraggingSource>> = ProtocolObject::from_retained(source);
    let session = view.beginDraggingSessionWithItems_event_source(&items, &event, &source_obj);
    // AppKit only retains these during the session; keep them alive for the app lifetime.
    std::mem::forget(source_obj);
    std::mem::forget(session);
    Ok(())
}
