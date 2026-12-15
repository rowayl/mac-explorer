import type * as React from "react";

export interface FileEntry {
  path: string;
  name: string;
  parent: string;
  isDir: boolean;
  isHidden: boolean;
  isSymlink: boolean;
  size: number;
  sizeText: string;
  created: string;
  modified: string;
  accessed: string;
  kind: string;
  extension: string;
  permissions: string;
}

export interface DriveInfo {
  name: string;
  path: string;
  total: number;
  used: number;
  free: number;
  percent: number;
  warning: boolean;
  removable: boolean;
  fileSystem: string;
}

export interface TransferProgress {
  id: string;
  operation: string;
  phase: string;
  currentFile: string;
  filesDone: number;
  filesTotal: number;
  bytesDone: number;
  bytesTotal: number;
  percent: number;
  speed: number;
  eta: number;
  elapsed: number;
  history: number[];
}

export interface TransferFinished {
  id: string;
  ok: boolean;
  message: string;
  operation: string;
}

export interface ConflictInfo {
  source: string;
  target: string;
  name: string;
  sourceSize: number;
  targetSize: number;
  sourceModified: string;
  targetModified: string;
}

export interface RecursiveStat {
  size: number;
  sizeText: string;
  files: number;
  folders: number;
}

export type ViewMode =
  | "extraLarge"
  | "large"
  | "medium"
  | "small"
  | "list"
  | "details"
  | "tiles"
  | "content";

export type SortKey = "name" | "modified" | "kind" | "size" | "created";
export type SortDirection = "asc" | "desc";
export type ThemeMode = "system" | "light" | "dark";
export type Locale = "zh" | "en";

export interface AppSettings {
  theme: ThemeMode;
  showHidden: boolean;
  locale: Locale;
}

export type UndoKind = "rename" | "create" | "copy" | "move" | "trash";

export interface UndoEntry {
  id: string;
  kind: UndoKind;
  label: string;
  oldPath?: string;
  newPath?: string;
  sources?: string[];
  targets?: string[];
  targetDir?: string;
  createKind?: string;
}

export interface Tab {
  id: string;
  path: string;
  title: string;
  history: string[];
  historyIndex: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MenuItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  shortcut?: string;
  disabled?: boolean;
  checked?: boolean;
  radio?: boolean;
  divider?: boolean;
  submenu?: MenuItem[];
  danger?: boolean;
  onClick?: () => void;
}

export interface ContextMenuState {
  x: number;
  y: number;
  items: MenuItem[];
  quick?: MenuItem[];
}
