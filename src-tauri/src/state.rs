use notify::RecommendedWatcher;
use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Mutex};

#[derive(Debug, Default)]
pub struct TransferControl {
    pub paused: AtomicBool,
    pub canceled: AtomicBool,
}

impl TransferControl {
    pub fn is_paused(&self) -> bool {
        self.paused.load(Ordering::SeqCst)
    }
    pub fn is_canceled(&self) -> bool {
        self.canceled.load(Ordering::SeqCst)
    }
}

#[derive(Debug, Default)]
pub struct WatcherState {
    pub watcher: Option<RecommendedWatcher>,
    pub last_emit: AtomicU64,
}

#[derive(Default)]
pub struct AppState {
    pub transfers: Arc<Mutex<HashMap<String, Arc<TransferControl>>>>,
    pub thumbnails: Mutex<HashMap<String, String>>,
    pub watchers: Mutex<HashMap<String, WatcherState>>,
}
