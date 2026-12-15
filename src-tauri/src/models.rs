use serde::Serialize;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FileEntry {
    pub path: String,
    pub name: String,
    pub parent: String,
    pub is_dir: bool,
    pub is_hidden: bool,
    pub is_symlink: bool,
    pub size: u64,
    pub size_text: String,
    pub created: String,
    pub modified: String,
    pub accessed: String,
    pub kind: String,
    pub extension: String,
    pub permissions: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DriveInfo {
    pub name: String,
    pub path: String,
    pub total: u64,
    pub used: u64,
    pub free: u64,
    pub percent: f64,
    pub warning: bool,
    pub removable: bool,
    pub file_system: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TransferProgress {
    pub id: String,
    pub operation: String,
    pub phase: String,
    pub current_file: String,
    pub files_done: usize,
    pub files_total: usize,
    pub bytes_done: u64,
    pub bytes_total: u64,
    pub percent: f64,
    pub speed: f64,
    pub eta: f64,
    pub elapsed: f64,
    pub history: Vec<f64>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TransferFinished {
    pub id: String,
    pub ok: bool,
    pub message: String,
    pub operation: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ConflictInfo {
    pub source: String,
    pub target: String,
    pub name: String,
    pub source_size: u64,
    pub target_size: u64,
    pub source_modified: String,
    pub target_modified: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RecursiveStat {
    pub size: u64,
    pub size_text: String,
    pub files: usize,
    pub folders: usize,
}

impl RecursiveStat {
    pub fn new(size: u64, files: usize, folders: usize) -> Self {
        Self {
            size,
            size_text: crate::commands::format_size(size),
            files,
            folders,
        }
    }
}
