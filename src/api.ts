import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type {
  ConflictInfo,
  DriveInfo,
  FileEntry,
  RecursiveStat,
  TransferFinished,
  TransferProgress,
} from "./types";

export interface PersistedSettings {
  theme?: string;
  locale?: string;
  showHidden?: boolean;
}

export const api = {
  listDirectory: (path: string, showHidden: boolean) =>
    invoke<FileEntry[]>("list_directory", { path, showHidden }),
  getFileInfo: (path: string) => invoke<FileEntry>("get_file_info", { path }),
  getHomeDir: () => invoke<string>("get_home_dir"),
  pathExists: (path: string) => invoke<boolean>("path_exists", { path }),
  recursiveStat: (path: string) => invoke<RecursiveStat>("recursive_stat", { path }),
  getDrives: () => invoke<DriveInfo[]>("get_drives"),
  getVolumes: () => invoke<FileEntry[]>("get_volumes"),
  searchFiles: (root: string, query: string, showHidden: boolean) =>
    invoke<FileEntry[]>("search_files", { root, query, showHidden }),
  checkConflicts: (sources: string[], targetDir: string) =>
    invoke<ConflictInfo[]>("check_conflicts", { sources, targetDir }),
  transfer: (
    id: string,
    sources: string[],
    targetDir: string,
    operation: string,
    strategy: string,
    decisions: Record<string, string>
  ) =>
    invoke<string>("transfer_items", {
      id,
      sources,
      targetDir,
      operation,
      strategy,
      decisions,
    }),
  pauseTransfer: (id: string, paused: boolean) =>
    invoke<void>("pause_transfer", { id, paused }),
  cancelTransfer: (id: string) => invoke<void>("cancel_transfer", { id }),
  createItem: (path: string, kind: string, target?: string) =>
    invoke<FileEntry>("create_item", { path, kind, target: target ?? null }),
  renameItem: (oldPath: string, newName: string) =>
    invoke<FileEntry>("rename_item", { oldPath, newName }),
  setHidden: (path: string, hidden: boolean) =>
    invoke<void>("set_hidden", { path, hidden }),
  setReadonly: (path: string, readonly: boolean) =>
    invoke<void>("set_readonly", { path, readonly }),
  openPath: (path: string) => invoke<void>("open_path", { path }),
  revealInFinder: (path: string) => invoke<void>("reveal_in_finder", { path }),
  openTerminal: (path: string) => invoke<void>("open_terminal", { path }),
  openWithApp: (path: string, app: string) =>
    invoke<void>("open_with_app", { path, app }),
  shareFiles: (paths: string[]) => invoke<void>("share_files", { paths }),
  emptyTrash: () => invoke<void>("empty_trash"),
  ejectVolume: (path: string) => invoke<void>("eject_volume", { path }),
  readTextPreview: (path: string, maxLines = 30) =>
    invoke<string>("read_text_preview", { path, maxLines }),
  getThumbnail: (path: string, size: number) =>
    invoke<string>("get_thumbnail", { path, size }),
  compressZip: (paths: string[], output: string) =>
    invoke<string>("compress_zip", { paths, output }),
  watchDirectory: (path: string) => invoke<void>("watch_directory", { path }),
  unwatchDirectory: (path: string) => invoke<void>("unwatch_directory", { path }),
  createNewWindow: () => invoke<void>("create_new_window"),
  listOpenWithApps: (path: string) => invoke<string[]>("list_open_with_apps", { path }),
  trashPaths: (paths: string[]) => invoke<number>("trash_paths", { paths }),
  restoreFromTrash: (name: string, originalParent: string) =>
    invoke<string>("restore_from_trash", { name, originalParent }),
  duplicateItem: (path: string) => invoke<FileEntry>("duplicate_item", { path }),
  beginNativeDrag: (label: string, paths: string[]) =>
    invoke<void>("begin_native_drag", { label, paths }),
  loadSettings: () => invoke<PersistedSettings>("load_settings"),
  saveSettings: (settings: PersistedSettings) => invoke<void>("save_settings", { settings }),
};

export function onNativeDragError(cb: (message: string) => void): Promise<UnlistenFn> {
  return listen<string>("native-drag-error", (event) => cb(event.payload));
}

export function onTransferProgress(cb: (p: TransferProgress) => void): Promise<UnlistenFn> {
  return listen<TransferProgress>("transfer-progress", (event) => cb(event.payload));
}

export function onTransferFinished(cb: (p: TransferFinished) => void): Promise<UnlistenFn> {
  return listen<TransferFinished>("transfer-finished", (event) => cb(event.payload));
}

export function onFsChanged(cb: (path: string) => void): Promise<UnlistenFn> {
  return listen<string>("fs-changed", (event) => cb(event.payload));
}
