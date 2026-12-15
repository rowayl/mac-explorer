use crate::models::{ConflictInfo, DriveInfo, FileEntry, RecursiveStat, TransferFinished, TransferProgress};
use crate::state::{AppState, TransferControl, WatcherState};
use base64::engine::general_purpose::STANDARD as BASE64;
use base64::Engine;
use chrono::{DateTime, Local};
use notify::{Event, RecommendedWatcher, RecursiveMode, Watcher};
use std::collections::{HashMap, HashSet};
use std::ffi::CString;
use std::fs::{self, File};
use std::io::{Cursor, Read, Write};
use std::os::unix::ffi::OsStrExt;
use std::os::unix::fs::MetadataExt;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, WebviewUrl, WebviewWindowBuilder};
use uuid::Uuid;
use walkdir::WalkDir;

static SEARCH_GENERATION: AtomicU64 = AtomicU64::new(0);

pub fn format_size(bytes: u64) -> String {
    if bytes < 1024 {
        return format!("{} 字节", bytes);
    }
    if bytes < 1024 * 1024 {
        return format!("{} KB", comma(bytes / 1024));
    }
    if bytes < 1024 * 1024 * 1024 {
        return format!("{:.1} MB", bytes as f64 / (1024.0 * 1024.0));
    }
    format!("{:.2} GB", bytes as f64 / (1024.0 * 1024.0 * 1024.0))
}

fn comma(n: u64) -> String {
    let s = n.to_string();
    let mut out = String::new();
    for (i, c) in s.chars().enumerate() {
        if i > 0 && (s.len() - i) % 3 == 0 {
            out.push(',');
        }
        out.push(c);
    }
    out
}

fn format_system_time(t: SystemTime) -> String {
    DateTime::<Local>::from(t).format("%Y/%m/%d %H:%M").to_string()
}

fn format_time(t: std::io::Result<SystemTime>) -> String {
    match t {
        Ok(t) => format_system_time(t),
        Err(_) => String::new(),
    }
}

fn permissions_string(mode: u32) -> String {
    let mut s = String::with_capacity(9);
    for shift in [6, 3, 0] {
        let triad = (mode >> shift) & 7;
        s.push(if triad & 4 != 0 { 'r' } else { '-' });
        s.push(if triad & 2 != 0 { 'w' } else { '-' });
        s.push(if triad & 1 != 0 { 'x' } else { '-' });
    }
    s
}

fn path_hidden(path: &Path, name: &str) -> bool {
    if name.starts_with('.') {
        return true;
    }
    if let Ok(c) = CString::new(path.as_os_str().as_bytes()) {
        unsafe {
            let mut stat: libc::stat = std::mem::zeroed();
            if libc::stat(c.as_ptr(), &mut stat) == 0 {
                return stat.st_flags & libc::UF_HIDDEN != 0;
            }
        }
    }
    false
}

pub fn describe_kind(name: &str, is_dir: bool) -> String {
    if is_dir {
        return "文件夹".to_string();
    }
    let lower = name.to_ascii_lowercase();
    let ext = lower.rsplit_once('.').map(|(_, e)| e).unwrap_or("");
    match ext {
        "png" => "PNG 图像".to_string(),
        "jpg" | "jpeg" => "JPEG 图像".to_string(),
        "gif" => "GIF 图像".to_string(),
        "bmp" => "位图图像".to_string(),
        "webp" => "WebP 图像".to_string(),
        "heic" => "HEIC 图像".to_string(),
        "ico" => "图标文件".to_string(),
        "svg" => "SVG 图像".to_string(),
        "txt" | "log" => "文本文档".to_string(),
        "md" | "markdown" => "Markdown 文件".to_string(),
        "pdf" => "PDF 文件".to_string(),
        "zip" => "压缩(zipped)文件夹".to_string(),
        "tar" => "TAR 压缩文件".to_string(),
        "gz" | "tgz" => "GZIP 压缩文件".to_string(),
        "7z" => "7-Zip 压缩文件".to_string(),
        "rar" => "RAR 压缩文件".to_string(),
        "py" => "Python 文件".to_string(),
        "rs" => "Rust 文件".to_string(),
        "js" | "mjs" | "cjs" => "JavaScript 文件".to_string(),
        "jsx" => "JavaScript JSX 文件".to_string(),
        "ts" => "TypeScript 文件".to_string(),
        "tsx" => "TypeScript JSX 文件".to_string(),
        "json" => "JSON 文件".to_string(),
        "html" | "htm" => "HTML 文档".to_string(),
        "css" | "scss" => "样式表".to_string(),
        "xml" | "plist" => "XML 文档".to_string(),
        "yml" | "yaml" => "YAML 文件".to_string(),
        "sh" => "Shell 脚本".to_string(),
        "command" => "终端命令文件".to_string(),
        "app" | "exe" | "dmg" | "pkg" => "应用程序".to_string(),
        "webloc" | "url" => "互联网快捷方式".to_string(),
        "mp3" | "wav" | "m4a" | "flac" | "aac" | "aiff" => "音频文件".to_string(),
        "mp4" | "mov" | "avi" | "mkv" | "m4v" => "视频文件".to_string(),
        "doc" | "docx" => "Word 文档".to_string(),
        "xls" | "xlsx" | "csv" => "电子表格".to_string(),
        "ppt" | "pptx" => "演示文稿".to_string(),
        "pcap" | "pcapng" => "网络数据包捕获文件".to_string(),
        _ => {
            if ext.is_empty() {
                "文件".to_string()
            } else {
                format!("{} 文件", ext.to_uppercase())
            }
        }
    }
}

fn entry_from(path: &Path) -> Option<FileEntry> {
    let name = path.file_name()?.to_string_lossy().into_owned();
    let parent = path.parent().unwrap_or(Path::new("/")).to_string_lossy().into_owned();
    let symlink_meta = fs::symlink_metadata(path).ok()?;
    let is_symlink = symlink_meta.file_type().is_symlink();
    let meta = fs::metadata(path).unwrap_or(symlink_meta);
    let is_dir = meta.is_dir();
    let extension = name
        .rsplit_once('.')
        .filter(|(stem, _)| !stem.is_empty())
        .map(|(_, ext)| ext.to_ascii_lowercase())
        .unwrap_or_default();
    Some(FileEntry {
        path: path.to_string_lossy().into_owned(),
        name: name.clone(),
        parent,
        is_dir,
        is_hidden: path_hidden(path, &name),
        is_symlink,
        size: if is_dir { 0 } else { meta.len() },
        size_text: if is_dir {
            String::new()
        } else {
            format_size(meta.len())
        },
        created: format_time(meta.created()),
        modified: format_time(meta.modified()),
        accessed: format_time(meta.accessed()),
        kind: describe_kind(&name, is_dir),
        extension,
        permissions: permissions_string(meta.mode()),
    })
}

fn compute_recursive_stat(path: &Path) -> RecursiveStat {
    if path.is_file() {
        let size = fs::metadata(path).map(|m| m.len()).unwrap_or(0);
        return RecursiveStat::new(size, 1, 0);
    }
    let mut size = 0u64;
    let mut files = 0usize;
    let mut folders = 0usize;
    for item in WalkDir::new(path).follow_links(false).into_iter().flatten() {
        if item.path() == path {
            continue;
        }
        match item.metadata() {
            Ok(m) if m.is_file() => {
                size += m.len();
                files += 1;
            }
            Ok(m) if m.is_dir() => folders += 1,
            _ => {}
        }
    }
    RecursiveStat::new(size, files, folders)
}

fn df_info(path: &str) -> (u64, u64, u64, String) {
    let out = Command::new("df")
        .arg("-k")
        .arg(path)
        .output()
        .ok()
        .map(|o| String::from_utf8_lossy(&o.stdout).into_owned())
        .unwrap_or_default();
    let lines: Vec<&str> = out.lines().collect();
    if lines.len() < 2 {
        return (0, 0, 0, String::new());
    }
    let parts: Vec<&str> = lines[1].split_whitespace().collect();
    if parts.len() < 5 {
        return (0, 0, 0, String::new());
    }
    let k = parts[1].parse::<u64>().unwrap_or(0);
    let used = parts[2].parse::<u64>().unwrap_or(0);
    let free = parts[3].parse::<u64>().unwrap_or(0);
    (k * 1024, used * 1024, free * 1024, parts[0].to_string())
}

fn drive_from(name: String, mount: String, fs_name: String, removable: bool) -> DriveInfo {
    let (total, used, free, detected_fs) = df_info(&mount);
    let total = if total == 0 { used + free } else { total };
    let percent = if total == 0 { 0.0 } else { used as f64 / total as f64 * 100.0 };
    DriveInfo {
        name,
        path: mount,
        total,
        used,
        free,
        percent,
        warning: percent > 90.0,
        removable,
        file_system: if fs_name.is_empty() { detected_fs } else { fs_name },
    }
}

fn unique_path(path: &Path) -> PathBuf {
    if !path.exists() {
        return path.to_path_buf();
    }
    let stem = path.file_stem().unwrap_or_default().to_string_lossy().into_owned();
    let ext = path.extension().map(|e| e.to_string_lossy().into_owned()).unwrap_or_default();
    let parent = path.parent().unwrap_or(Path::new("/"));
    for i in 2..10000 {
        let name = if ext.is_empty() {
            format!("{} ({})", stem, i)
        } else {
            format!("{} ({}).{}", stem, i, ext)
        };
        let candidate = parent.join(name);
        if !candidate.exists() {
            return candidate;
        }
    }
    path.to_path_buf()
}

fn emit_progress(
    app: &AppHandle,
    id: &str,
    operation: &str,
    phase: &str,
    current_file: &str,
    files_done: usize,
    files_total: usize,
    bytes_done: u64,
    bytes_total: u64,
    speed: f64,
    elapsed: f64,
    history: &[f64],
) {
    let percent = if bytes_total == 0 {
        if files_total == 0 { 100.0 } else { files_done as f64 / files_total as f64 * 100.0 }
    } else {
        bytes_done as f64 / bytes_total as f64 * 100.0
    };
    let eta = if speed <= 0.0 || bytes_total <= bytes_done {
        0.0
    } else {
        (bytes_total - bytes_done) as f64 / speed
    };
    let _ = app.emit(
        "transfer-progress",
        TransferProgress {
            id: id.to_string(),
            operation: operation.to_string(),
            phase: phase.to_string(),
            current_file: current_file.to_string(),
            files_done,
            files_total,
            bytes_done,
            bytes_total,
            percent: percent.min(100.0),
            speed,
            eta,
            elapsed,
            history: history.to_vec(),
        },
    );
}

fn wait_if_paused(control: &TransferControl) -> Result<(), String> {
    while control.is_paused() {
        if control.is_canceled() {
            return Err("已取消".to_string());
        }
        std::thread::sleep(Duration::from_millis(50));
    }
    if control.is_canceled() {
        return Err("已取消".to_string());
    }
    Ok(())
}

fn copy_stream(
    src: &Path,
    dst: &Path,
    control: &TransferControl,
    on_chunk: &mut dyn FnMut(u64),
) -> Result<(), String> {
    wait_if_paused(control)?;
    if let Some(parent) = dst.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    let mut input = File::open(src).map_err(|e| e.to_string())?;
    let mut output = File::create(dst).map_err(|e| e.to_string())?;
    let mut buffer = vec![0u8; 256 * 1024];
    loop {
        wait_if_paused(control)?;
        let n = input.read(&mut buffer).map_err(|e| e.to_string())?;
        if n == 0 {
            break;
        }
        output.write_all(&buffer[..n]).map_err(|e| e.to_string())?;
        on_chunk(n as u64);
    }
    Ok(())
}

fn copy_tree(
    src: &Path,
    dst: &Path,
    control: &TransferControl,
    on_chunk: &mut dyn FnMut(u64),
) -> Result<(), String> {
    if src.is_dir() {
        fs::create_dir_all(dst).map_err(|e| e.to_string())?;
        for item in WalkDir::new(src).min_depth(1).follow_links(false).into_iter().flatten() {
            wait_if_paused(control)?;
            let rel = item.path().strip_prefix(src).map_err(|e| e.to_string())?;
            let target = dst.join(rel);
            if item.file_type().is_dir() {
                fs::create_dir_all(&target).map_err(|e| e.to_string())?;
            } else if item.file_type().is_file() {
                copy_stream(item.path(), &target, control, on_chunk)?;
            }
        }
        Ok(())
    } else {
        copy_stream(src, dst, control, on_chunk)
    }
}

fn remove_path(path: &Path) -> Result<(), String> {
    if path.is_dir() {
        fs::remove_dir_all(path).map_err(|e| e.to_string())
    } else {
        fs::remove_file(path).map_err(|e| e.to_string())
    }
}

#[tauri::command]
pub fn list_directory(path: String, show_hidden: bool) -> Result<Vec<FileEntry>, String> {
    let dir = PathBuf::from(&path);
    let mut result = Vec::new();
    for item in fs::read_dir(&dir).map_err(|e| e.to_string())? {
        let item = item.map_err(|e| e.to_string())?;
        let name = item.file_name().to_string_lossy().into_owned();
        let hidden = path_hidden(&item.path(), &name);
        if hidden && !show_hidden {
            continue;
        }
        if let Some(entry) = entry_from(&item.path()) {
            result.push(entry);
        }
    }
    Ok(result)
}

#[tauri::command]
pub fn get_file_info(path: String) -> Result<FileEntry, String> {
    entry_from(Path::new(&path)).ok_or_else(|| "无法读取文件信息".to_string())
}

#[tauri::command]
pub fn get_home_dir() -> String {
    dirs::home_dir().unwrap_or_else(|| PathBuf::from("/")).to_string_lossy().into_owned()
}

#[tauri::command]
pub fn path_exists(path: String) -> bool {
    Path::new(&path).exists()
}

#[tauri::command]
pub fn recursive_stat(path: String) -> Result<RecursiveStat, String> {
    Ok(compute_recursive_stat(Path::new(&path)))
}

#[tauri::command]
pub fn get_drives() -> Result<Vec<DriveInfo>, String> {
    let mut result = Vec::new();
    let mut seen = HashSet::new();
    let mut disks = sysinfo::Disks::new_with_refreshed_list();
    disks.refresh(false);
    for disk in disks.list() {
        let mount = disk.mount_point().to_string_lossy().into_owned();
        if seen.contains(&mount) || mount.starts_with("/System") || mount.starts_with("/dev") {
            continue;
        }
        seen.insert(mount.clone());
        let name = if mount == "/" {
            "Macintosh HD".to_string()
        } else if let Some(base) = mount.strip_prefix("/Volumes/") {
            base.to_string()
        } else {
            let n = disk.name().to_string_lossy().into_owned();
            if n.is_empty() { mount.clone() } else { n }
        };
        let fs_name = disk.file_system().to_string_lossy().into_owned();
        let removable = mount.starts_with("/Volumes/");
        result.push(drive_from(name, mount, fs_name, removable));
    }
    if !seen.contains("/") {
        result.insert(0, drive_from("Macintosh HD".into(), "/".into(), String::new(), false));
    }
    Ok(result)
}

#[tauri::command]
pub fn search_files(root: String, query: String, show_hidden: bool) -> Result<Vec<FileEntry>, String> {
    let generation = SEARCH_GENERATION.fetch_add(1, Ordering::SeqCst) + 1;
    let needle = query.trim().to_lowercase();
    if needle.is_empty() { return Ok(Vec::new()); }
    let root_path = PathBuf::from(&root);
    let max_results = 500;
    let mut paths: Vec<PathBuf> = Vec::new();

    // Spotlight is dramatically faster than walking a large home directory.
    if !show_hidden {
        if let Ok(output) = Command::new("mdfind")
            .arg("-onlyin").arg(&root)
            .arg("-name").arg(query.trim())
            .output()
        {
            for line in String::from_utf8_lossy(&output.stdout).lines() {
                if generation != SEARCH_GENERATION.load(Ordering::SeqCst) { return Ok(Vec::new()); }
                let path = PathBuf::from(line);
                let name = path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
                if name.is_empty() || !name.to_lowercase().contains(&needle) { continue; }
                paths.push(path);
                if paths.len() >= max_results { break; }
            }
        }
    }

    // Fall back for hidden files or volumes that Spotlight may not index.
    if paths.is_empty() && (show_hidden || root.starts_with("/Volumes/")) {
        let walker = WalkDir::new(&root_path).follow_links(false).into_iter().filter_entry(|entry| {
            show_hidden || !entry.file_name().to_string_lossy().starts_with('.')
        });
        for (index, item) in walker.flatten().enumerate() {
            if index % 128 == 0 && generation != SEARCH_GENERATION.load(Ordering::SeqCst) {
                return Ok(Vec::new());
            }
            let path = item.path();
            if path == root_path { continue; }
            let name = path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
            if name.is_empty() || !name.to_lowercase().contains(&needle) { continue; }
            paths.push(path.to_path_buf());
            if paths.len() >= max_results { break; }
        }
    }

    let mut out = Vec::with_capacity(paths.len());
    for path in paths {
        if let Some(entry) = entry_from(&path) { out.push(entry); }
    }
    out.sort_by(|a, b| a.path.cmp(&b.path));
    Ok(out)
}

#[tauri::command]
pub fn get_volumes() -> Result<Vec<FileEntry>, String> {
    let mut out = Vec::new();
    if let Ok(entries) = fs::read_dir("/Volumes") {
        for item in entries.flatten() {
            let name = item.file_name().to_string_lossy().into_owned();
            if name.starts_with('.') || name == "Macintosh HD" {
                continue;
            }
            let path = item.path();
            if fs::canonicalize(&path).map(|p| p == Path::new("/")).unwrap_or(false) {
                continue;
            }
            if let Some(mut entry) = entry_from(&path) {
                entry.name = name;
                out.push(entry);
            }
        }
    }
    out.sort_by(|a, b| a.name.cmp(&b.name));
    Ok(out)
}

#[tauri::command]
pub fn check_conflicts(sources: Vec<String>, target_dir: String) -> Result<Vec<ConflictInfo>, String> {
    let mut out = Vec::new();
    for src in sources {
        let source = PathBuf::from(&src);
        let Some(name) = source.file_name().map(|n| n.to_string_lossy().into_owned()) else { continue };
        let target = PathBuf::from(&target_dir).join(&name);
        if target.exists() {
            let sm = fs::metadata(&source).ok();
            let tm = fs::metadata(&target).ok();
            out.push(ConflictInfo {
                source: source.to_string_lossy().into_owned(),
                target: target.to_string_lossy().into_owned(),
                name,
                source_size: sm.as_ref().map(|m| m.len()).unwrap_or(0),
                target_size: tm.as_ref().map(|m| m.len()).unwrap_or(0),
                source_modified: sm.and_then(|m| m.modified().ok()).map(format_system_time).unwrap_or_default(),
                target_modified: tm.and_then(|m| m.modified().ok()).map(format_system_time).unwrap_or_default(),
            });
        }
    }
    Ok(out)
}

#[tauri::command]
pub fn transfer_items(
    app: tauri::AppHandle,
    state: tauri::State<'_, AppState>,
    id: String,
    sources: Vec<String>,
    target_dir: String,
    operation: String,
    strategy: String,
    decisions: HashMap<String, String>,
) -> Result<String, String> {
    let control = Arc::new(TransferControl::default());
    state.transfers.lock().map_err(|e| e.to_string())?.insert(id.clone(), control.clone());
    let transfers = Arc::clone(&state.transfers);
    let transfer_id = id.clone();
    std::thread::spawn(move || {
        let started = Instant::now();
        let mut history: Vec<f64> = Vec::new();
        let mut plan: Vec<(PathBuf, PathBuf)> = Vec::new();
        let mut bytes_total = 0u64;
        let deleting = operation == "trash" || operation == "delete";

        for src in &sources {
            let source = PathBuf::from(src);
            if !source.exists() {
                continue;
            }
            bytes_total += compute_recursive_stat(&source).size;
            if deleting {
                plan.push((source.clone(), source.clone()));
                continue;
            }
            let Some(name) = source.file_name().map(|n| n.to_string_lossy().into_owned()) else { continue };
            let mut target = PathBuf::from(&target_dir).join(&name);
            if target.exists() {
                let choice = decisions
                    .get(src)
                    .cloned()
                    .unwrap_or_else(|| strategy.clone());
                if choice == "skip" {
                    continue;
                }
                if choice == "replace" {
                    let _ = remove_path(&target);
                } else {
                    target = unique_path(&target);
                }
            }
            plan.push((source, target));
        }

        let files_total = plan.len();
        let mut bytes_done = 0u64;
        let mut files_done = 0usize;
        let mut last_emit = Instant::now();
        let mut last_bytes = 0u64;
        let mut last_time = started;
        let mut speed = 0.0f64;

        let mut progress = |app: &tauri::AppHandle, current_file: &str, done: u64, files_done: usize| {
            let now = Instant::now();
            let dt = now.duration_since(last_time).as_secs_f64();
            if dt >= 0.2 {
                speed = (done.saturating_sub(last_bytes)) as f64 / dt;
                last_bytes = done;
                last_time = now;
                history.push(speed);
                if history.len() > 48 {
                    history.remove(0);
                }
            }
            if now.duration_since(last_emit).as_millis() >= 100 || done == bytes_total {
                emit_progress(
                    app, &transfer_id, &operation, "运行中", current_file,
                    files_done, files_total, done, bytes_total, speed,
                    started.elapsed().as_secs_f64(), &history,
                );
                last_emit = now;
            }
        };

        let mut failure: Option<String> = None;
        for (source, target) in &plan {
            if let Err(e) = wait_if_paused(&control) {
                failure = Some(e);
                break;
            }
            let name = source.file_name().unwrap_or_default().to_string_lossy().into_owned();
            let current_files_done = files_done;
            match operation.as_str() {
                "trash" => {
                    if let Err(e) = trash::delete(source) {
                        failure = Some(e.to_string());
                        break;
                    }
                }
                "delete" => {
                    if let Err(e) = remove_path(source) {
                        failure = Some(e.to_string());
                        break;
                    }
                }
                "move" => {
                    let result = if fs::rename(source, target).is_ok() {
                        Ok(())
                    } else {
                        let mut local_bytes = 0u64;
                        let r = copy_tree(source, target, &control, &mut |n| {
                            local_bytes += n;
                            bytes_done += n;
                            progress(&app, &name, bytes_done, current_files_done);
                        });
                        if r.is_ok() {
                            let _ = remove_path(source);
                        }
                        r
                    };
                    if let Err(e) = result {
                        failure = Some(e);
                        break;
                    }
                }
                _ => {
                    let result = copy_tree(source, target, &control, &mut |n| {
                        bytes_done += n;
                        progress(&app, &name, bytes_done, current_files_done);
                    });
                    if let Err(e) = result {
                        failure = Some(e);
                        break;
                    }
                }
            }
            files_done += 1;
            if deleting {
                bytes_done = bytes_total.min(bytes_done + compute_recursive_stat(source).size.max(0));
            }
            progress(&app, &name, bytes_done, current_files_done);
        }

        let ok = failure.is_none();
        let message = match failure {
            Some(e) if e == "已取消" => "操作已取消".to_string(),
            Some(e) => e,
            None => format!("已完成 {} 个项目", files_done),
        };
        emit_progress(
            &app, &transfer_id, &operation, "完成", "", files_done, files_total,
            bytes_total, bytes_total, speed, started.elapsed().as_secs_f64(), &history,
        );
        let _ = app.emit("transfer-finished", TransferFinished {
            id: transfer_id.clone(),
            ok,
            message,
            operation,
        });
        transfers.lock().ok().and_then(|mut m| m.remove(&transfer_id));
    });
    Ok(id)
}

#[tauri::command]
pub fn pause_transfer(state: tauri::State<'_, AppState>, id: String, paused: bool) -> Result<(), String> {
    let map = state.transfers.lock().map_err(|e| e.to_string())?;
    if let Some(control) = map.get(&id) {
        control.paused.store(paused, Ordering::SeqCst);
    }
    Ok(())
}

#[tauri::command]
pub fn cancel_transfer(state: tauri::State<'_, AppState>, id: String) -> Result<(), String> {
    let map = state.transfers.lock().map_err(|e| e.to_string())?;
    if let Some(control) = map.get(&id) {
        control.canceled.store(true, Ordering::SeqCst);
    }
    Ok(())
}

#[tauri::command]
pub fn trash_paths(paths: Vec<String>) -> Result<usize, String> {
    let mut done = 0usize;
    for path in &paths {
        let target = PathBuf::from(path);
        if target.exists() {
            trash::delete(&target).map_err(|e| e.to_string())?;
            done += 1;
        }
    }
    Ok(done)
}

#[tauri::command]
pub fn restore_from_trash(name: String, original_parent: String) -> Result<String, String> {
    let home = dirs::home_dir().ok_or_else(|| "无法定位主目录".to_string())?;
    let trash_dir = home.join(".Trash");
    let mut source = trash_dir.join(&name);
    if !source.exists() {
        let stem = Path::new(&name).file_stem().unwrap_or_default().to_string_lossy().into_owned();
        if let Ok(entries) = fs::read_dir(&trash_dir) {
            for item in entries.flatten() {
                let candidate = item.file_name().to_string_lossy().into_owned();
                if candidate == stem || candidate.starts_with(&format!("{} ", stem)) {
                    source = item.path();
                    break;
                }
            }
        }
    }
    if !source.exists() {
        return Err(format!("废纸篓中找不到“{}”", name));
    }
    let parent = PathBuf::from(&original_parent);
    fs::create_dir_all(&parent).map_err(|e| e.to_string())?;
    let target = unique_path(&parent.join(&name));
    fs::rename(&source, &target).map_err(|e| e.to_string())?;
    Ok(target.to_string_lossy().into_owned())
}

#[tauri::command]
pub fn duplicate_item(path: String) -> Result<FileEntry, String> {
    let source = PathBuf::from(&path);
    let parent = source.parent().ok_or_else(|| "无效路径".to_string())?;
    let name = source.file_name().and_then(|n| n.to_str()).ok_or_else(|| "无效文件名".to_string())?;
    let (stem, ext) = match name.rsplit_once('.') {
        Some((s, e)) if !s.is_empty() => (s.to_string(), format!(".{}", e)),
        _ => (name.to_string(), String::new()),
    };
    let target = unique_path(&parent.join(format!("{} - 副本{}", stem, ext)));
    let control = TransferControl::default();
    copy_tree(&source, &target, &control, &mut |_| {}).map_err(|e| e.to_string())?;
    entry_from(&target).ok_or_else(|| "复制后无法读取文件信息".to_string())
}

#[tauri::command]
pub fn create_item(path: String, kind: String, target: Option<String>) -> Result<FileEntry, String> {
    let requested = PathBuf::from(&path);
    let final_path = unique_path(&requested);
    match kind.as_str() {
        "folder" => fs::create_dir(&final_path).map_err(|e| e.to_string())?,
        "text" => {
            File::create(&final_path).map_err(|e| e.to_string())?;
        }
        "markdown" => {
            let mut f = File::create(&final_path).map_err(|e| e.to_string())?;
            f.write_all(b"# ").map_err(|e| e.to_string())?;
        }
        "zip" => {
            let f = File::create(&final_path).map_err(|e| e.to_string())?;
            let zip = zip::ZipWriter::new(f);
            let _ = zip.finish();
        }
        "shortcut" => {
            let url = target.unwrap_or_else(|| final_path.to_string_lossy().into_owned());
            let url = format!("file://{}", url.replace(' ', "%20"));
            let plist = format!(
                "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<!DOCTYPE plist PUBLIC \"-//Apple//DTD PLIST 1.0//EN\" \"http://www.apple.com/DTDs/PropertyList-1.0.dtd\">\n<plist version=\"1.0\"><dict><key>URLString</key><string>{}</string></dict></plist>\n",
                url
            );
            fs::write(&final_path, plist).map_err(|e| e.to_string())?;
        }
        _ => return Err("未知的新建类型".to_string()),
    }
    entry_from(&final_path).ok_or_else(|| "创建后无法读取文件信息".to_string())
}

#[tauri::command]
pub fn rename_item(old_path: String, new_name: String) -> Result<FileEntry, String> {
    let name = new_name.trim();
    if name.is_empty() || name == "." || name == ".." || name.contains('/') {
        return Err("名称无效".to_string());
    }
    let old = PathBuf::from(&old_path);
    let parent = old.parent().ok_or_else(|| "无效路径".to_string())?;
    let new_path = parent.join(name);
    if new_path == old {
        return entry_from(&old).ok_or_else(|| "无法读取文件信息".to_string());
    }
    if new_path.exists() {
        let old_name = old.file_name().and_then(|n| n.to_str()).unwrap_or("");
        if !old_name.eq_ignore_ascii_case(name) {
            return Err("该项目已存在".to_string());
        }
        // APFS/HFS+ 默认大小写不敏感：仅改变大小写需要两步重命名。
        let temp = parent.join(format!(".explorer-rename-{}", Uuid::new_v4()));
        fs::rename(&old, &temp).map_err(|e| e.to_string())?;
        fs::rename(&temp, &new_path).map_err(|e| {
            let _ = fs::rename(&temp, &old);
            e.to_string()
        })?;
    } else {
        fs::rename(&old, &new_path).map_err(|e| e.to_string())?;
    }
    entry_from(&new_path).ok_or_else(|| "重命名后无法读取文件信息".to_string())
}

#[tauri::command]
pub fn set_hidden(path: String, hidden: bool) -> Result<(), String> {
    let flag = if hidden { "hidden" } else { "nohidden" };
    let status = Command::new("chflags")
        .arg(flag)
        .arg(&path)
        .status()
        .map_err(|e| e.to_string())?;
    if status.success() {
        Ok(())
    } else {
        Err("无法修改隐藏属性".to_string())
    }
}

#[tauri::command]
pub fn set_readonly(path: String, readonly: bool) -> Result<(), String> {
    let meta = fs::metadata(&path).map_err(|e| e.to_string())?;
    let mut perms = meta.permissions();
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        let mode = perms.mode();
        let new_mode = if readonly { mode & !0o222 } else { mode | 0o644 };
        perms.set_mode(new_mode);
    }
    fs::set_permissions(&path, perms).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn open_path(path: String) -> Result<(), String> {
    let status = Command::new("open").arg(&path).status().map_err(|e| e.to_string())?;
    if status.success() { Ok(()) } else { Err("无法打开该项目".to_string()) }
}

#[tauri::command]
pub fn reveal_in_finder(path: String) -> Result<(), String> {
    let status = Command::new("open").arg("-R").arg(&path).status().map_err(|e| e.to_string())?;
    if status.success() { Ok(()) } else { Err("无法在访达中显示".to_string()) }
}

#[tauri::command]
pub fn open_terminal(path: String) -> Result<(), String> {
    let status = Command::new("open").arg("-a").arg("Terminal").arg(&path).status().map_err(|e| e.to_string())?;
    if status.success() { Ok(()) } else { Err("无法打开终端".to_string()) }
}

#[tauri::command]
pub fn open_with_app(path: String, app: String) -> Result<(), String> {
    let status = Command::new("open").arg("-a").arg(&app).arg(&path).status().map_err(|e| e.to_string())?;
    if status.success() { Ok(()) } else { Err(format!("无法使用 {} 打开", app)) }
}

#[tauri::command]
pub fn share_files(paths: Vec<String>) -> Result<(), String> {
    if paths.is_empty() {
        return Err("没有可分享的项目".to_string());
    }
    let mut files = String::new();
    for (i, p) in paths.iter().enumerate() {
        if i > 0 { files.push(','); }
        files.push_str(&format!("POSIX file \"{}\"", p.replace('\\', "\\\\").replace('"', "\\\"")));
    }
    let script = format!(
        "tell application \"Finder\"\nactivate\nselect {{{}}}\nend tell\ntell application \"System Events\" to keystroke \"s\" using {{command down, shift down}}\n",
        files
    );
    let status = Command::new("osascript").arg("-e").arg(script).status().map_err(|e| e.to_string())?;
    if status.success() { Ok(()) } else { Err("无法调用系统分享面板".to_string()) }
}

#[tauri::command]
pub fn empty_trash() -> Result<(), String> {
    let status = Command::new("osascript")
        .arg("-e")
        .arg("tell application \"Finder\" to empty trash")
        .status()
        .map_err(|e| e.to_string())?;
    if status.success() { Ok(()) } else { Err("无法清空废纸篓".to_string()) }
}

#[tauri::command]
pub fn eject_volume(path: String) -> Result<(), String> {
    let output = Command::new("diskutil").arg("eject").arg(&path).output().map_err(|e| e.to_string())?;
    if output.status.success() { Ok(()) } else { Err(String::from_utf8_lossy(&output.stderr).into_owned()) }
}

#[tauri::command]
pub fn read_text_preview(path: String, max_lines: usize) -> Result<String, String> {
    let mut file = File::open(&path).map_err(|e| e.to_string())?;
    let mut buffer = [0u8; 131072];
    let n = file.read(&mut buffer).map_err(|e| e.to_string())?;
    let text = String::from_utf8_lossy(&buffer[..n]);
    Ok(text.lines().take(max_lines).collect::<Vec<_>>().join("\n"))
}

#[tauri::command]
pub fn get_thumbnail(path: String, size: u32, state: tauri::State<'_, AppState>) -> Result<String, String> {
    let key = format!("{}@{}", path, size);
    if let Some(cached) = state.thumbnails.lock().map_err(|e| e.to_string())?.get(&key) {
        return Ok(cached.clone());
    }
    let p = Path::new(&path);
    let mut png: Option<Vec<u8>> = None;
    if let Ok(bytes) = fs::read(p) {
        if let Ok(img) = image::load_from_memory(&bytes) {
            let resized = img.resize(size, size, image::imageops::FilterType::Lanczos3);
            let mut buf = Vec::new();
            if resized.write_to(&mut Cursor::new(&mut buf), image::ImageFormat::Png).is_ok() {
                png = Some(buf);
            }
        }
    }
    if png.is_none() {
        let ext = p.extension().and_then(|e| e.to_str()).unwrap_or("").to_ascii_lowercase();
        if matches!(ext.as_str(), "pdf" | "mov" | "mp4" | "m4v" | "avi" | "mkv") {
            let out_dir = std::env::temp_dir().join(format!("explorer-thumb-{}", Uuid::new_v4()));
            let _ = fs::create_dir_all(&out_dir);
            let output = Command::new("qlmanage")
                .args(["-t", "-s", &size.to_string(), "-o"])
                .arg(&out_dir)
                .arg(p)
                .output();
            if let Ok(output) = output {
                if output.status.success() || output.stderr.is_empty() {
                    if let Ok(entries) = fs::read_dir(&out_dir) {
                        for item in entries.flatten() {
                            if item.path().extension().and_then(|e| e.to_str()) == Some("png") {
                                png = fs::read(item.path()).ok();
                                break;
                            }
                        }
                    }
                }
            }
            let _ = fs::remove_dir_all(&out_dir);
        }
    }
    let data = match png {
        Some(bytes) => format!("data:image/png;base64,{}", BASE64.encode(bytes)),
        None => String::new(),
    };
    state.thumbnails.lock().map_err(|e| e.to_string())?.insert(key, data.clone());
    Ok(data)
}

#[tauri::command]
pub fn compress_zip(app: tauri::AppHandle, paths: Vec<String>, output: String) -> Result<String, String> {
    let file = File::create(&output).map_err(|e| e.to_string())?;
    let mut zip = zip::ZipWriter::new(file);
    let options = zip::write::SimpleFileOptions::default().compression_method(zip::CompressionMethod::Deflated);
    let mut total = 0u64;
    for p in &paths {
        total += compute_recursive_stat(Path::new(p)).size;
    }
    let mut done = 0u64;
    let mut count = 0usize;
    for p in &paths {
        let source = Path::new(p);
        if source.is_dir() {
            let root_name = source.file_name().unwrap_or_default().to_string_lossy().into_owned();
            for item in WalkDir::new(source).follow_links(false).into_iter().flatten() {
                let path = item.path();
                let name = path.to_string_lossy();
                if name.contains("__MACOSX") || name.contains(".DS_Store") || path == source {
                    continue;
                }
                let rel = path.strip_prefix(source).map_err(|e| e.to_string())?;
                let entry_name = format!("{}/{}", root_name, rel.to_string_lossy().replace('\\', "/"));
                if item.file_type().is_dir() {
                    zip.add_directory(format!("{}/", entry_name), options).map_err(|e| e.to_string())?;
                } else if item.file_type().is_file() {
                    zip.start_file(entry_name, options).map_err(|e| e.to_string())?;
                    let mut f = File::open(path).map_err(|e| e.to_string())?;
                    let mut buf = [0u8; 65536];
                    loop {
                        let n = f.read(&mut buf).map_err(|e| e.to_string())?;
                        if n == 0 { break; }
                        zip.write_all(&buf[..n]).map_err(|e| e.to_string())?;
                        done += n as u64;
                        count += 1;
                        if count % 64 == 0 {
                            emit_progress(&app, "zip", "压缩", "正在压缩", &name, count, 0, done, total, 0.0, 0.0, &[]);
                        }
                    }
                }
            }
        } else if source.is_file() {
            let name = source.file_name().unwrap_or_default().to_string_lossy().into_owned();
            if name == ".DS_Store" { continue; }
            zip.start_file(name, options).map_err(|e| e.to_string())?;
            let mut f = File::open(source).map_err(|e| e.to_string())?;
            let mut buf = [0u8; 65536];
            loop {
                let n = f.read(&mut buf).map_err(|e| e.to_string())?;
                if n == 0 { break; }
                zip.write_all(&buf[..n]).map_err(|e| e.to_string())?;
                done += n as u64;
            }
        }
    }
    zip.finish().map_err(|e| e.to_string())?;
    emit_progress(&app, "zip", "压缩", "完成", "", count, count, total, total, 0.0, 0.0, &[]);
    let _ = app.emit("transfer-finished", TransferFinished {
        id: "zip".to_string(),
        ok: true,
        message: "压缩完成".to_string(),
        operation: "压缩".to_string(),
    });
    Ok(output)
}

#[tauri::command]
pub fn watch_directory(app: tauri::AppHandle, state: tauri::State<'_, AppState>, path: String) -> Result<(), String> {
    let _ = state.watchers.lock().map_err(|e| e.to_string())?.remove(&path);
    let emitted = PathBuf::from(&path);
    let last_emit = Arc::new(AtomicU64::new(0));
    let mut watcher: RecommendedWatcher = notify::recommended_watcher(move |res: notify::Result<Event>| {
        if res.is_err() { return; }
        let now = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_millis() as u64;
        let previous = last_emit.load(Ordering::SeqCst);
        if now.saturating_sub(previous) < 350 { return; }
        last_emit.store(now, Ordering::SeqCst);
        let _ = app.emit("fs-changed", emitted.to_string_lossy().into_owned());
    })
    .map_err(|e| e.to_string())?;
    watcher.watch(Path::new(&path), RecursiveMode::NonRecursive).map_err(|e| e.to_string())?;
    let watcher_state = WatcherState { watcher: Some(watcher), last_emit: AtomicU64::new(0) };
    state.watchers.lock().map_err(|e| e.to_string())?.insert(path, watcher_state);
    Ok(())
}

#[tauri::command]
pub fn unwatch_directory(state: tauri::State<'_, AppState>, path: String) -> Result<(), String> {
    state.watchers.lock().map_err(|e| e.to_string())?.remove(&path);
    Ok(())
}

#[tauri::command]
pub fn create_new_window(app: tauri::AppHandle) -> Result<(), String> {
    let label = format!("explorer-{}", Uuid::new_v4());
    WebviewWindowBuilder::new(
        &app,
        label,
        WebviewUrl::App("index.html".into()),
    )
    .title("文件资源管理器")
    .inner_size(1200.0, 760.0)
    .min_inner_size(820.0, 520.0)
    .center()
    .resizable(true)
    .decorations(false)
    .transparent(true)
    .shadow(true)
    .build()
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn list_open_with_apps(path: String) -> Result<Vec<String>, String> {
    let out = Command::new("mdls")
        .arg("-name").arg("kMDItemContentType")
        .arg(&path)
        .output()
        .map_err(|e| e.to_string())?;
    let raw = String::from_utf8_lossy(&out.stdout);
    let mut result = vec!["Finder".to_string(), "Terminal".to_string(), "TextEdit".to_string(), "Visual Studio Code".to_string()];
    if raw.contains("public.image") {
        result.push("Preview".to_string());
    }
    Ok(result)
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct PersistedSettings {
    pub theme: Option<String>,
    pub locale: Option<String>,
    pub show_hidden: Option<bool>,
}

fn settings_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_config_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("settings.json"))
}

#[tauri::command]
pub fn load_settings(app: AppHandle) -> Result<PersistedSettings, String> {
    let path = settings_path(&app)?;
    if !path.exists() {
        return Ok(PersistedSettings::default());
    }
    let raw = fs::read_to_string(path).map_err(|e| e.to_string())?;
    serde_json::from_str(&raw).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_settings(app: AppHandle, settings: PersistedSettings) -> Result<(), String> {
    let path = settings_path(&app)?;
    let raw = serde_json::to_string_pretty(&settings).map_err(|e| e.to_string())?;
    fs::write(path, raw).map_err(|e| e.to_string())
}
