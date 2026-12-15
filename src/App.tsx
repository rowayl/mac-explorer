import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type * as React from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  Archive, ChevronDown, ChevronRight, ClipboardPaste, Copy, CopyPlus, ExternalLink, FilePlus2,
  FolderInput, FolderOutput, FolderPlus, Info, Link2, ListFilter, PanelRight,
  PenLine, Pin, PinOff, Redo2, RefreshCw, Scissors, Settings, Terminal, Trash2,
  Undo2,
} from "lucide-react";
import { api, onFsChanged, onNativeDragError, onTransferFinished, onTransferProgress } from "./api";
import type {
  AppSettings, ConflictInfo, ContextMenuState, DriveInfo, FileEntry, MenuItem, SortDirection,
  SortKey, Tab, ThemeMode, TransferFinished, TransferProgress, UndoEntry, ViewMode,
} from "./types";
import {
  basename, displayName, joinPath, makeId, matchesQuery, parentPath,
  resolvePath, sortEntries, THIS_PC, TRASH,
} from "./utils";
import { TabBar } from "./components/TabBar";
import { AddressBar } from "./components/AddressBar";
import { CommandBar } from "./components/CommandBar";
import { NavPane, type QuickItem } from "./components/NavPane";
import { FileView } from "./components/FileView";
import { DetailsPane } from "./components/DetailsPane";
import { StatusBar } from "./components/StatusBar";
import { ContextMenu } from "./components/Menus";
import { ShareMenu, type ShareAction } from "./components/ShareMenu";
import { getLocale, I18nObserver, setLocale, type Locale } from "./i18n";
import {
  ChooseTargetDialog, ConfirmDialog, ConflictDialog, ErrorDialog, OpenWithDialog,
  PreviewOverlay, ProgressDialog, PropertiesDialog, SettingsDialog, ShortcutDialog,
} from "./components/Dialogs";
import { FileIcon } from "./icons";

type Dialog =
  | { type: "error"; title: string; message: string }
  | { type: "properties"; entry: FileEntry }
  | { type: "confirmDelete"; paths: string[]; permanent: boolean }
  | { type: "conflict"; conflicts: ConflictInfo[]; operation: string; paths: string[]; target: string }
  | { type: "preview"; entry: FileEntry }
  | { type: "settings" }
  | { type: "openWith"; path: string; apps: string[] }
  | { type: "shortcut"; path: string; target: string }
  | { type: "chooseTarget"; operation: "copy" | "move"; paths: string[] }
  | null;

const stemOf = (name: string): string => {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(0, dot) : name;
};

const readStore = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

export default function App() {
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [locale, setLocaleState] = useState<Locale>(() => getLocale());
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => readStore("win11exp:theme", "system"));
  const [systemDark, setSystemDark] = useState(() => window.matchMedia("(prefers-color-scheme: dark)").matches);
  const [home, setHome] = useState("/Users/luowei");
  const [tabs, setTabs] = useState<Tab[]>([]);
  const [activeId, setActiveId] = useState("");
  const [showHidden, setShowHidden] = useState(() => readStore("win11exp:hidden", false));
  const [viewMode, setViewMode] = useState<ViewMode>(() => readStore("win11exp:view", "details"));
  const [sortKey, setSortKey] = useState<SortKey>("name");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [drives, setDrives] = useState<DriveInfo[]>([]);
  const [volumes, setVolumes] = useState<FileEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<FileEntry[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [anchorPath, setAnchorPath] = useState<string | null>(null);
  const [clipboard, setClipboard] = useState<{ op: "copy" | "cut"; paths: string[] }>({ op: "copy", paths: [] });
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [shareMenu, setShareMenu] = useState<{ x: number; y: number; paths: string[] } | null>(null);
  const [navWidth, setNavWidth] = useState(220);
  const [detailsVisible, setDetailsVisible] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [transfers, setTransfers] = useState<TransferProgress[]>([]);
  const [activeTransferId, setActiveTransferId] = useState("");
  const [progressCollapsed, setProgressCollapsed] = useState(false);
  const [editSignal, setEditSignal] = useState(0);
  const [searchSignal, setSearchSignal] = useState(0);
  const [recent, setRecent] = useState<string[]>(() => readStore("win11exp:recent", []));
  const [pinOverrides, setPinOverrides] = useState<Record<string, boolean>>(() => readStore("win11exp:pins", {}));
  const [quickNameOverrides, setQuickNameOverrides] = useState<Record<string, string>>({});
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [redoStack, setRedoStack] = useState<UndoEntry[]>([]);
  const errorRef = useRef<(title: string, message: string) => void>(() => undefined);

  const theme = themeMode === "system" ? (systemDark ? "dark" : "light") : themeMode;
  const activeTab = tabs.find((t) => t.id === activeId) ?? tabs[0];
  const currentPath = activeTab?.path ?? THIS_PC;
  const realPath = resolvePath(currentPath, home);

  useEffect(() => {
    const query = search.trim();
    if (!query) { setSearchResults(null); return; }
    let cancelled = false;
    setSearchResults([]);
    const timer = window.setTimeout(() => {
      const root = realPath === "~" ? home : realPath;
      api.searchFiles(root, query, showHidden)
        .then((results) => { if (!cancelled) setSearchResults(results); })
        .catch(() => { if (!cancelled) setSearchResults([]); });
    }, 300);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [search, realPath, home, showHidden]);

  const showError = useCallback((title: string, message: string) => setDialog({ type: "error", title, message }), []);
  errorRef.current = showError;

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => {
    let disposed = false;
    api.loadSettings().then((settings) => {
      if (disposed) return;
      if (settings.theme === "system" || settings.theme === "light" || settings.theme === "dark") setThemeMode(settings.theme);
      if (typeof settings.showHidden === "boolean") setShowHidden(settings.showHidden);
      const nextLocale: Locale = settings.locale === "en" ? "en" : "zh";
      setLocaleState(nextLocale);
      setLocale(nextLocale);
      setSettingsLoaded(true);
    }).catch(() => setSettingsLoaded(true));
    return () => { disposed = true; };
  }, []);

  useEffect(() => {
    if (!settingsLoaded) return;
    const settings: AppSettings = { theme: themeMode, showHidden, locale };
    void api.saveSettings(settings).catch(() => undefined);
  }, [settingsLoaded, themeMode, showHidden, locale]);
  useEffect(() => { localStorage.setItem("win11exp:view", JSON.stringify(viewMode)); }, [viewMode]);
  useEffect(() => { localStorage.setItem("win11exp:recent", JSON.stringify(recent)); }, [recent]);
  useEffect(() => { localStorage.setItem("win11exp:pins", JSON.stringify(pinOverrides)); }, [pinOverrides]);

  useEffect(() => {
    api.getHomeDir().then((h) => {
      setHome(h);
      const start = h;
      const tab: Tab = { id: makeId("tab"), path: start, title: displayName(start, h), history: [start], historyIndex: 0 };
      setTabs([tab]);
      setActiveId(tab.id);
    }).catch(() => {
      const tab: Tab = { id: makeId("tab"), path: THIS_PC, title: "此电脑", history: [THIS_PC], historyIndex: 0 };
      setTabs([tab]);
      setActiveId(tab.id);
    });
  }, []);

  const loadEntries = useCallback(async () => {
    if (currentPath === THIS_PC || tabs.length === 0) {
      setEntries([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const items = await api.listDirectory(realPath, showHidden);
      setEntries(items);
    } catch (e) {
      setEntries([]);
      showError("文件资源管理器", `无法访问“${realPath}”：${String(e)}`);
    } finally {
      setLoading(false);
    }
  }, [currentPath, realPath, showHidden, tabs.length, showError]);

  useEffect(() => { void loadEntries(); }, [loadEntries]);

  const pushUndo = useCallback((entry: Omit<UndoEntry, "id">) => {
    setUndoStack((prev) => [...prev, { ...entry, id: makeId("undo") }].slice(-60));
    setRedoStack([]);
  }, []);

  const applyRenamedPath = useCallback((oldPath: string, newPath: string) => {
    const mapPath = (path: string) =>
      path === oldPath ? newPath : path.startsWith(`${oldPath}/`) ? `${newPath}${path.slice(oldPath.length)}` : path;
    const mapEntry = (item: UndoEntry): UndoEntry => ({
      ...item,
      oldPath: item.oldPath ? mapPath(item.oldPath) : undefined,
      newPath: item.newPath ? mapPath(item.newPath) : undefined,
      sources: item.sources?.map(mapPath),
      targets: item.targets?.map(mapPath),
      targetDir: item.targetDir ? mapPath(item.targetDir) : undefined,
    });
    setEntries((prev) => prev.map((item) => {
      const path = mapPath(item.path);
      return { ...item, path, parent: mapPath(item.parent), name: path === newPath ? basename(newPath) : item.name };
    }));
    setSelected((prev) => new Set([...prev].map(mapPath)));
    setClipboard((prev) => ({ ...prev, paths: prev.paths.map(mapPath) }));
    setAnchorPath((prev) => prev && mapPath(prev));
    setRenamingPath((prev) => prev && mapPath(prev));
    setRecent((prev) => prev.map(mapPath));
    setPinOverrides((prev) => Object.fromEntries(Object.entries(prev).map(([key, value]) => [mapPath(key), value])));
    setQuickNameOverrides((prev) => {
      const next = Object.fromEntries(Object.entries(prev).map(([key, value]) => [mapPath(key), value])) as Record<string, string>;
      next[newPath] = basename(newPath);
      return next;
    });
    setTabs((prev) => prev.map((tab) => {
      const path = mapPath(tab.path);
      const history = tab.history.map(mapPath);
      return { ...tab, path, history, title: displayName(path, home) };
    }));
    setVolumes((prev) => prev.map((item) => {
      const path = mapPath(item.path);
      return { ...item, path, parent: mapPath(item.parent), name: path === newPath ? basename(newPath) : item.name };
    }));
    setUndoStack((prev) => prev.map(mapEntry));
    setRedoStack((prev) => prev.map(mapEntry));
    setContextMenu(null);
  }, [home]);

  const applyUndoEntry = useCallback(async (entry: UndoEntry, reverse: boolean) => {
    switch (entry.kind) {
      case "rename": {
        const from = reverse ? entry.newPath : entry.oldPath;
        const to = reverse ? entry.oldPath : entry.newPath;
        const toName = basename(to ?? "");
        if (from && toName) {
          const updated = await api.renameItem(from, toName);
          applyRenamedPath(from, updated.path);
        }
        break;
      }
      case "create": {
        if (reverse) {
          if (entry.targets?.length) await api.trashPaths(entry.targets);
        } else if (entry.targets?.[0]) {
          if (entry.createKind === "zip" && entry.sources?.length) {
            await api.compressZip(entry.sources, entry.targets[0]);
          } else {
            await api.createItem(entry.targets[0], entry.createKind ?? "folder", entry.sources?.[0]);
          }
        }
        break;
      }
      case "copy": {
        if (reverse) {
          if (entry.targets?.length) await api.trashPaths(entry.targets);
        } else if (entry.sources?.length && entry.targetDir) {
          await api.transfer(makeId("transfer"), entry.sources, entry.targetDir, "copy", "rename", {});
        }
        break;
      }
      case "move": {
        if (reverse) {
          for (let i = 0; i < (entry.sources?.length ?? 0); i += 1) {
            const from = entry.targets?.[i];
            const original = entry.sources?.[i];
            if (!from || !original) continue;
            await api.transfer(makeId("transfer"), [from], parentPath(original, home), "move", "rename", {});
          }
        } else if (entry.sources?.length && entry.targetDir) {
          await api.transfer(makeId("transfer"), entry.sources, entry.targetDir, "move", "rename", {});
        }
        break;
      }
      case "trash": {
        if (reverse) {
          for (const original of entry.sources ?? []) {
            await api.restoreFromTrash(basename(original), parentPath(original, home));
          }
        } else if (entry.sources?.length) {
          await api.trashPaths(entry.sources);
        }
        break;
      }
    }
    await loadEntries();
  }, [home, loadEntries, applyRenamedPath]);

  const undo = useCallback(async () => {
    const entry = undoStack[undoStack.length - 1];
    if (!entry) return;
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, entry]);
    try { await applyUndoEntry(entry, true); } catch (e) { showError("撤销", String(e)); }
  }, [undoStack, applyUndoEntry, showError]);

  const redo = useCallback(async () => {
    const entry = redoStack[redoStack.length - 1];
    if (!entry) return;
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, entry]);
    try { await applyUndoEntry(entry, false); } catch (e) { showError("重做", String(e)); }
  }, [redoStack, applyUndoEntry, showError]);

  useEffect(() => {
    Promise.all([api.getDrives().then(setDrives).catch(() => undefined), api.getVolumes().then(setVolumes).catch(() => undefined)]);
  }, []);

  useEffect(() => {
    if (currentPath === THIS_PC || !tabs.length) return;
    void api.watchDirectory(realPath);
    return () => { void api.unwatchDirectory(realPath); };
  }, [currentPath, realPath, tabs.length]);

  useEffect(() => {
    let stop: (() => void) | undefined;
    onFsChanged((path) => { if (path === realPath) void loadEntries(); }).then((fn) => { stop = fn; });
    return () => stop?.();
  }, [realPath, loadEntries]);

  useEffect(() => {
    let stopProgress: (() => void) | undefined;
    let stopFinished: (() => void) | undefined;
    onTransferProgress((p) => {
      setTransfers((prev) => {
        const index = prev.findIndex((t) => t.id === p.id);
        if (index >= 0) {
          const next = [...prev];
          next[index] = p;
          return next;
        }
        return [...prev, p].slice(-6);
      });
    }).then((fn) => { stopProgress = fn; });
    onTransferFinished((f: TransferFinished) => {
      setTransfers((prev) => prev.map((t) => t.id === f.id ? { ...t, phase: f.ok ? "完成" : "失败" } : t));
      if (!f.ok) showError("文件操作", f.message);
      void loadEntries();
      setTimeout(() => setTransfers((prev) => prev.filter((t) => t.id !== f.id)), 3000);
    }).then((fn) => { stopFinished = fn; });
    return () => { stopProgress?.(); stopFinished?.(); };
  }, [loadEntries, showError]);

  useEffect(() => {
    let stop: (() => void) | undefined;
    onNativeDragError((message) => showError("拖出文件", message)).then((fn) => { stop = fn; });
    return () => stop?.();
  }, [showError]);

  useEffect(() => {
    const appWindow = getCurrentWindow();
    let stop: (() => void) | undefined;
    appWindow.onDragDropEvent((event) => {
      const payload = event.payload as { type: string; paths?: string[] };
      if (payload.type === "drop" && payload.paths?.length) {
        void startTransfer("copy", payload.paths, realPath);
      }
    }).then((fn) => { stop = fn; });
    return () => stop?.();
  }, [realPath]);

  const updateActiveTab = useCallback((updater: (tab: Tab) => Tab) => {
    setTabs((prev) => prev.map((t) => t.id === activeId ? updater(t) : t));
  }, [activeId]);

  const navigate = useCallback((path: string, newTab = false) => {
    if (newTab) {
      const tab: Tab = { id: makeId("tab"), path, title: displayName(path, home), history: [path], historyIndex: 0 };
      setTabs((prev) => [...prev, tab]);
      setActiveId(tab.id);
    } else {
      updateActiveTab((tab) => {
        if (tab.path === path) return tab;
        const history = [...tab.history.slice(0, tab.historyIndex + 1), path];
        return { ...tab, path, title: displayName(path, home), history, historyIndex: history.length - 1 };
      });
    }
    setSelected(new Set());
    setAnchorPath(null);
    setSearch("");
    setRenamingPath(null);
    setContextMenu(null);
    setRecent((prev) => [path, ...prev.filter((p) => p !== path)].slice(0, 20));
  }, [home, updateActiveTab]);

  const goBack = useCallback(() => updateActiveTab((tab) => tab.historyIndex > 0 ? { ...tab, historyIndex: tab.historyIndex - 1, path: tab.history[tab.historyIndex - 1], title: displayName(tab.history[tab.historyIndex - 1], home) } : tab), [home, updateActiveTab]);
  const goForward = useCallback(() => updateActiveTab((tab) => tab.historyIndex < tab.history.length - 1 ? { ...tab, historyIndex: tab.historyIndex + 1, path: tab.history[tab.historyIndex + 1], title: displayName(tab.history[tab.historyIndex + 1], home) } : tab), [home, updateActiveTab]);
  const goUp = useCallback(() => navigate(parentPath(currentPath, home)), [currentPath, home, navigate]);

  const closeTab = useCallback((id: string) => {
    setTabs((prev) => {
      if (prev.length === 1) return prev;
      const index = prev.findIndex((t) => t.id === id);
      const next = prev.filter((t) => t.id !== id);
      if (id === activeId) setActiveId(next[Math.max(0, index - 1)].id);
      return next;
    });
  }, [activeId]);

  const newTab = useCallback(() => navigate(currentPath, true), [currentPath, navigate]);

  const sourceEntries = search.trim() && searchResults ? searchResults : entries;
  const visibleEntries = useMemo(
    () => sortEntries(
      search.trim() ? sourceEntries : sourceEntries.filter((e) => matchesQuery(e, search)),
      sortKey,
      sortDirection,
      true
    ),
    [sourceEntries, search, sortKey, sortDirection]
  );
  const selectedEntries = useMemo(() => sourceEntries.filter((e) => selected.has(e.path)), [sourceEntries, selected]);

  const handleSelect = useCallback((entry: FileEntry, e: React.MouseEvent) => {
    if (e.shiftKey && anchorPath) {
      const a = visibleEntries.findIndex((x) => x.path === anchorPath);
      const b = visibleEntries.findIndex((x) => x.path === entry.path);
      if (a >= 0 && b >= 0) {
        const range = visibleEntries.slice(Math.min(a, b), Math.max(a, b) + 1);
        setSelected(new Set(range.map((x) => x.path)));
        return;
      }
    }
    if (e.metaKey || e.ctrlKey) {
      setSelected((prev) => {
        const next = new Set(prev);
        if (next.has(entry.path)) next.delete(entry.path); else next.add(entry.path);
        return next;
      });
    } else {
      setSelected(new Set([entry.path]));
    }
    setAnchorPath(entry.path);
  }, [anchorPath, visibleEntries]);

  const handleCheck = useCallback((path: string, checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(path); else next.delete(path);
      return next;
    });
    setAnchorPath(path);
  }, []);

  const clearSelection = useCallback(() => {
    setSelected(new Set());
    setAnchorPath(null);
  }, []);

  const openEntry = useCallback((entry: FileEntry) => {
    if (entry.isDir) navigate(entry.path);
    else api.openPath(entry.path).catch((e) => showError("打开失败", String(e)));
  }, [navigate, showError]);

  const refresh = useCallback(() => {
    void loadEntries();
    api.getDrives().then(setDrives).catch(() => undefined);
    api.getVolumes().then(setVolumes).catch(() => undefined);
  }, [loadEntries]);

  const startTransfer = useCallback(async (operation: string, paths: string[], target: string, strategy = "rename", decisions: Record<string, string> = {}) => {
    const id = makeId("transfer");
    setActiveTransferId(id);
    setProgressCollapsed(false);
    try {
      await api.transfer(id, paths, target, operation, strategy, decisions);
    } catch (e) {
      showError("文件操作", String(e));
    }
  }, [showError]);

  const paste = useCallback(async () => {
    if (!clipboard.paths.length) return;
    const conflicts = await api.checkConflicts(clipboard.paths, realPath).catch(() => []);
    if (conflicts.length) {
      setDialog({ type: "conflict", conflicts, operation: clipboard.op === "cut" ? "move" : "copy", paths: clipboard.paths, target: realPath });
      return;
    }
    const operation = clipboard.op === "cut" ? "move" : "copy";
    await startTransfer(operation, clipboard.paths, realPath);
    pushUndo({
      kind: operation,
      label: operation === "copy" ? `复制 ${clipboard.paths.length} 个项目` : `移动 ${clipboard.paths.length} 个项目`,
      sources: clipboard.paths,
      targets: clipboard.paths.map((path) => joinPath(realPath, basename(path))),
      targetDir: realPath,
    });
    setClipboard({ op: "copy", paths: [] });
  }, [clipboard, realPath, startTransfer, pushUndo]);

  const deletePaths = useCallback((paths: string[], permanent: boolean) => {
    if (!paths.length) return;
    if (permanent) {
      setDialog({ type: "confirmDelete", paths, permanent });
      return;
    }
    void startTransfer("trash", paths, "");
    pushUndo({ kind: "trash", label: `删除 ${paths.length} 个项目`, sources: paths });
    setSelected(new Set());
  }, [startTransfer, pushUndo]);

  const startRename = useCallback((path: string) => {
    const entry = entries.find((item) => item.path === path);
    if (!entry) return;
    setContextMenu(null);
    setSelected(new Set([path]));
    setAnchorPath(path);
    setRenameDraft(stemOf(entry.name));
    setRenamingPath(path);
  }, [entries]);

  const renameSelected = useCallback(() => {
    if (selectedEntries[0]) startRename(selectedEntries[0].path);
  }, [selectedEntries, startRename]);

  const cancelRename = useCallback(() => {
    setRenamingPath(null);
    setRenameDraft("");
  }, []);

  const commitRename = useCallback(async (oldPath: string, value: string) => {
    setRenamingPath(null);
    setRenameDraft("");
    const entry = entries.find((e) => e.path === oldPath);
    if (!entry) return;
    const ext = entry.extension;
    let final = value.trim();
    if (!final) {
      showError("重命名", "名称不能为空");
      return;
    }
    if (final === entry.name) return;
    if (ext && (final === stemOf(entry.name) || !final.includes("."))) final = `${final}.${ext}`;
    try {
      const updated = await api.renameItem(oldPath, final);
      applyRenamedPath(oldPath, updated.path);
      pushUndo({ kind: "rename", label: `重命名 ${entry.name}`, oldPath, newPath: updated.path });
      await loadEntries();
    } catch (e) {
      showError("重命名", String(e));
    }
  }, [entries, loadEntries, showError, pushUndo, applyRenamedPath]);

  const createNew = useCallback(async (kind: string) => {
    if (kind === "shortcut") {
      setDialog({ type: "shortcut", path: realPath, target: realPath });
      return;
    }
    const names: Record<string, string> = { folder: "新建文件夹", text: "新建文本文档.txt", markdown: "新建 Markdown.md", zip: "新建压缩文件夹.zip" };
    try {
      const entry = await api.createItem(joinPath(realPath, names[kind] ?? "新建项目"), kind);
      pushUndo({ kind: "create", label: `新建 ${entry.name}`, targets: [entry.path], createKind: kind });
      await loadEntries();
      setRenameDraft(stemOf(entry.name));
      setRenamingPath(entry.path);
      setSelected(new Set([entry.path]));
    } catch (e) {
      showError("新建项目", String(e));
    }
  }, [realPath, loadEntries, showError, pushUndo]);

  const createShortcut = useCallback(async (parent: string, target: string, name: string) => {
    try {
      const entry = await api.createItem(joinPath(parent, name), "shortcut", target);
      pushUndo({ kind: "create", label: `快捷方式 ${entry.name}`, targets: [entry.path], sources: [target], createKind: "shortcut" });
      await loadEntries();
    } catch (e) {
      showError("快捷方式", String(e));
    }
  }, [loadEntries, showError, pushUndo]);

  const compressSelection = useCallback(async () => {
    if (!selectedEntries.length) return;
    const base = selectedEntries[0].name.replace(/\.[^.]+$/, "");
    const output = joinPath(realPath, `${base}.zip`);
    await api.compressZip(selectedEntries.map((e) => e.path), output).catch((e) => showError("压缩", String(e)));
    pushUndo({ kind: "create", label: `压缩 ${output}`, targets: [output], sources: selectedEntries.map((e) => e.path), createKind: "zip" });
    await loadEntries();
  }, [selectedEntries, realPath, loadEntries, showError, pushUndo]);

  const copyAddress = useCallback(async (path: string) => {
    try { await navigator.clipboard.writeText(path); } catch { showError("复制地址", "无法写入剪贴板"); }
  }, [showError]);

  const openShareMenu = useCallback((source: { clientX: number; clientY: number }, paths: string[]) => {
    if (!paths.length) return;
    setContextMenu(null);
    setShareMenu({ x: source.clientX, y: source.clientY, paths });
  }, []);

  const handleShareAction = useCallback(async (action: ShareAction) => {
    const current = shareMenu;
    setShareMenu(null);
    if (!current) return;
    if (action === "copy") {
      try {
        await navigator.clipboard.writeText(current.paths.map((path) => `file://${path}`).join("\n"));
      } catch {
        showError("分享", "无法复制链接");
      }
      return;
    }
    try {
      await api.shareFiles(current.paths);
    } catch (e) {
      showError("分享", String(e));
    }
  }, [shareMenu, showError]);

  const menuIcon = (node: React.ReactNode) => <span className="menu-icon">{node}</span>;

  const buildContextMenu = useCallback((e: React.MouseEvent, entry?: FileEntry): ContextMenuState => {
    e.preventDefault();
    if (entry && !selected.has(entry.path)) {
      setSelected(new Set([entry.path]));
      setAnchorPath(entry.path);
    } else if (!entry) {
      setSelected(new Set());
      setAnchorPath(null);
    }
    const paths = entry ? (selected.has(entry.path) ? [...selected] : [entry.path]) : [...selected];
    const first = entry ?? selectedEntries[0];
    const single = paths.length === 1 ? first : undefined;
    const isPinned = (path: string) => pinOverrides[path] ?? ["Desktop", "Downloads", "Documents", "Pictures", "Music", "Movies"].some((name) => path.endsWith(`/${name}`));
    const quick: MenuItem[] = entry ? [
      { id: "cut", label: "剪切", icon: menuIcon(<Scissors size={16} />), shortcut: "Ctrl+X", onClick: () => setClipboard({ op: "cut", paths }) },
      { id: "copy", label: "复制", icon: menuIcon(<Copy size={16} />), shortcut: "Ctrl+C", onClick: () => setClipboard({ op: "copy", paths }) },
      { id: "rename", label: "重命名", icon: menuIcon(<PenLine size={16} />), shortcut: "F2", disabled: paths.length !== 1, onClick: () => first && startRename(first.path) },
      { id: "delete", label: "删除", icon: menuIcon(<Trash2 size={16} />), shortcut: "Delete", onClick: () => deletePaths(paths, false) },
    ] : [];
    const items: MenuItem[] = [];
    const historyItems: MenuItem[] = [
      { id: "undo", label: `撤销${undoStack.length ? ` ${undoStack[undoStack.length - 1].label}` : ""}`, icon: menuIcon(<Undo2 size={16} />), shortcut: "Ctrl+Z", disabled: undoStack.length === 0, onClick: () => void undo() },
      { id: "redo", label: `重做${redoStack.length ? ` ${redoStack[redoStack.length - 1].label}` : ""}`, icon: menuIcon(<Redo2 size={16} />), shortcut: "Ctrl+Y", disabled: redoStack.length === 0, onClick: () => void redo() },
    ];

    if (first) {
      items.push(
        { id: "open", label: "打开", shortcut: "Enter", icon: menuIcon(<ExternalLink size={16} />), onClick: () => openEntry(first) },
        ...(first.isDir ? [
          { id: "newtab", label: "在新标签页中打开", icon: menuIcon(<PanelRight size={16} />), onClick: () => navigate(first.path, true) },
          { id: "newwindow", label: "在新窗口中打开", icon: menuIcon(<PanelRight size={16} />), onClick: () => api.createNewWindow().catch((err) => showError("新窗口", String(err))) },
        ] : []),
        ...(!first.isDir ? [
          { id: "edit", label: "编辑", icon: menuIcon(<PenLine size={16} />), onClick: () => api.openWithApp(first.path, "TextEdit").catch((err) => showError("编辑", String(err))) },
        ] : []),
        { id: "with", label: "打开方式...", icon: menuIcon(<ListFilter size={16} />), disabled: !single, onClick: () => api.listOpenWithApps(first.path).then((apps) => setDialog({ type: "openWith", path: first.path, apps })).catch((err) => showError("打开方式", String(err))) },
        { id: "terminal", label: "在终端中打开", icon: menuIcon(<Terminal size={16} />), onClick: () => api.openTerminal(first.isDir ? first.path : first.parent).catch((err) => showError("终端", String(err))) },
        { id: "d1", label: "", divider: true },
        { id: "cut", label: "剪切", shortcut: "Ctrl+X", icon: menuIcon(<Scissors size={16} />), onClick: () => setClipboard({ op: "cut", paths }) },
        { id: "copy", label: "复制", shortcut: "Ctrl+C", icon: menuIcon(<Copy size={16} />), onClick: () => setClipboard({ op: "copy", paths }) },
        { id: "paste", label: "粘贴", shortcut: "Ctrl+V", icon: menuIcon(<ClipboardPaste size={16} />), disabled: !clipboard.paths.length, onClick: () => void paste() },
        { id: "d2", label: "", divider: true },
        { id: "rename", label: "重命名", shortcut: "F2", icon: menuIcon(<PenLine size={16} />), disabled: paths.length !== 1, onClick: () => first && startRename(first.path) },
        { id: "duplicate", label: "创建副本", icon: menuIcon(<CopyPlus size={16} />), disabled: !single, onClick: () => api.duplicateItem(first.path).then(() => loadEntries()).catch((err) => showError("创建副本", String(err))) },
        { id: "shortcut", label: "创建快捷方式", icon: menuIcon(<Link2 size={16} />), disabled: !single, onClick: () => setDialog({ type: "shortcut", path: first.parent, target: first.path }) },
        ...(first.isDir && single ? [
          { id: "pin", label: isPinned(first.path) ? "从快速访问取消固定" : "固定到快速访问", icon: menuIcon(isPinned(first.path) ? <PinOff size={16} /> : <Pin size={16} />), onClick: () => setPinOverrides((prev) => ({ ...prev, [first.path]: !isPinned(first.path) })) },
        ] : []),
        { id: "d3", label: "", divider: true },
          { id: "zip", label: "压缩为 ZIP 文件", icon: menuIcon(<Archive size={16} />), onClick: () => void compressSelection() },
        { id: "copyto", label: "复制到...", icon: menuIcon(<FolderInput size={16} />), onClick: () => setDialog({ type: "chooseTarget", operation: "copy", paths }) },
        { id: "moveto", label: "移动到...", icon: menuIcon(<FolderOutput size={16} />), onClick: () => setDialog({ type: "chooseTarget", operation: "move", paths }) },
        { id: "d4", label: "", divider: true },
        { id: "copyaddr", label: "复制文件地址", icon: menuIcon(<Copy size={16} />), disabled: !single, onClick: () => void copyAddress(first.path) },
        { id: "reveal", label: "在访达中显示", icon: menuIcon(<ExternalLink size={16} />), disabled: !single, onClick: () => api.revealInFinder(first.path).catch((err) => showError("访达", String(err))) },
        { id: "delete", label: "删除", shortcut: "Delete", icon: menuIcon(<Trash2 size={16} />), onClick: () => deletePaths(paths, false) },
        { id: "permdelete", label: "永久删除", shortcut: "Shift+Delete", danger: true, icon: menuIcon(<Trash2 size={16} />), onClick: () => deletePaths(paths, true) },
        { id: "d5", label: "", divider: true },
        ...historyItems,
        { id: "d6", label: "", divider: true },
        { id: "props", label: "属性", shortcut: "Alt+Enter", icon: menuIcon(<Info size={16} />), disabled: !single, onClick: () => setDialog({ type: "properties", entry: first }) },
      );
    } else {
      const viewLabelsMap: Record<string, string> = { extraLarge: "超大图标", large: "大图标", medium: "中等图标", small: "小图标", list: "列表", details: "详细信息", tiles: "平铺", content: "内容" };
      const sortLabelsMap: Record<string, string> = { name: "名称", modified: "修改日期", kind: "类型", size: "大小", created: "创建时间" };
      const newLabelsMap: Record<string, string> = { folder: "文件夹", shortcut: "快捷方式", text: "文本文档", markdown: "Markdown 文档", zip: "ZIP 压缩文件夹" };
      const viewItems: MenuItem[] = (["extraLarge", "large", "medium", "small", "list", "details", "tiles", "content"] as ViewMode[]).map((m) => ({ id: m, label: viewLabelsMap[m], checked: viewMode === m, onClick: () => setViewMode(m) }));
      const sortItems: MenuItem[] = (["name", "modified", "kind", "size", "created"] as SortKey[]).map((k) => ({ id: k, label: sortLabelsMap[k], radio: true, checked: sortKey === k, onClick: () => setSortKey(k) }));
      const newItems: MenuItem[] = ["folder", "shortcut", "text", "markdown", "zip"].map((k) => ({ id: k, label: newLabelsMap[k], onClick: () => void createNew(k) }));
      items.push(
        { id: "view", label: "查看", icon: menuIcon(<ListFilter size={16} />), submenu: viewItems },
        { id: "sort", label: "排序方式", icon: menuIcon(<ChevronDown size={16} />), submenu: sortItems },
        { id: "refresh", label: "刷新", shortcut: "F5", icon: menuIcon(<RefreshCw size={16} />), onClick: refresh },
        { id: "d1", label: "", divider: true },
        { id: "paste", label: "粘贴", shortcut: "Ctrl+V", icon: menuIcon(<ClipboardPaste size={16} />), disabled: !clipboard.paths.length, onClick: () => void paste() },
        ...historyItems,
        { id: "selectall", label: "全部选择", shortcut: "Ctrl+A", icon: menuIcon(<Copy size={16} />), onClick: () => setSelected(new Set(visibleEntries.map((x) => x.path))) },
        { id: "d2", label: "", divider: true },
        { id: "new", label: "新建", icon: menuIcon(<FilePlus2 size={16} />), submenu: newItems },
        { id: "d3", label: "", divider: true },
        { id: "terminal", label: "在终端中打开", icon: menuIcon(<Terminal size={16} />), onClick: () => api.openTerminal(realPath).catch((err) => showError("终端", String(err))) },
        { id: "options", label: "文件夹选项...", icon: menuIcon(<Settings size={16} />), onClick: () => setDialog({ type: "settings" }) },
      );
    }
    return { x: e.clientX, y: e.clientY, items, quick };
  }, [selected, selectedEntries, renameSelected, startRename, deletePaths, openEntry, navigate, compressSelection, copyAddress, showError, viewMode, sortKey, clipboard.paths.length, paste, createNew, refresh, realPath, pinOverrides, undoStack, redoStack, undo, redo, loadEntries, visibleEntries]);

  const quickItems: QuickItem[] = useMemo(() => {
    const base: QuickItem[] = [
      { name: "主文件夹", path: home, kind: "home", pinned: true },
      { name: "桌面", path: `${home}/Desktop`, kind: "desktop", pinned: true },
      { name: "下载", path: `${home}/Downloads`, kind: "downloads", pinned: true },
      { name: "文档", path: `${home}/Documents`, kind: "documents", pinned: true },
      { name: "图片", path: `${home}/Pictures`, kind: "pictures", pinned: true },
      { name: "音乐", path: `${home}/Music`, kind: "music", pinned: false },
      { name: "视频", path: `${home}/Movies`, kind: "movies", pinned: false },
    ];
    return base.map((item) => ({
      ...item,
      name: quickNameOverrides[item.path] ?? item.name,
      pinned: pinOverrides[item.path] ?? item.pinned,
    }));
  }, [home, pinOverrides, quickNameOverrides]);

  const togglePin = (item: QuickItem) => setPinOverrides((prev) => ({ ...prev, [item.path]: !item.pinned }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const typing = /INPUT|TEXTAREA|SELECT/.test(target?.tagName ?? "");
      const meta = e.metaKey || e.ctrlKey;
      const key = e.key.toLowerCase();
      if (meta && key === "t") { e.preventDefault(); newTab(); return; }
      if (meta && key === "w") { e.preventDefault(); closeTab(activeId); return; }
      if (e.ctrlKey && e.key === "Tab") {
        e.preventDefault();
        const idx = tabs.findIndex((t) => t.id === activeId);
        setActiveId(tabs[(idx + (e.shiftKey ? -1 : 1) + tabs.length) % tabs.length].id);
        return;
      }
      if (meta && key === "n") {
        e.preventDefault();
        if (e.shiftKey) void createNew("folder"); else void api.createNewWindow();
        return;
      }
      if (typing) return;
      if (meta && key === "z") { e.preventDefault(); if (e.shiftKey) void redo(); else void undo(); return; }
      if (e.ctrlKey && key === "y") { e.preventDefault(); void redo(); return; }
      if (meta && key === "a") { e.preventDefault(); setSelected(new Set(visibleEntries.map((x) => x.path))); return; }
      if (meta && (key === "f" || key === "e")) { e.preventDefault(); setSearchSignal((v) => v + 1); return; }
      if (meta && key === "l") { e.preventDefault(); setEditSignal((v) => v + 1); return; }
      if (meta && key === "c") { e.preventDefault(); setClipboard({ op: "copy", paths: [...selected] }); return; }
      if (meta && key === "x") { e.preventDefault(); setClipboard({ op: "cut", paths: [...selected] }); return; }
      if (meta && key === "v") { e.preventDefault(); void paste(); return; }
      if (e.key === "F2") { e.preventDefault(); renameSelected(); return; }
      if (e.key === "F5") { e.preventDefault(); refresh(); return; }
      if (e.key === "Enter" && selectedEntries[0]) { e.preventDefault(); openEntry(selectedEntries[0]); return; }
      if (e.altKey && e.key === "ArrowLeft") { e.preventDefault(); goBack(); return; }
      if (e.altKey && e.key === "ArrowRight") { e.preventDefault(); goForward(); return; }
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        if (selectedEntries.length) deletePaths([...selected], e.shiftKey);
        else if (e.key === "Backspace") goUp();
        return;
      }
      if (meta && e.key === "ArrowUp") { e.preventDefault(); goUp(); return; }
      if (e.altKey && e.key === "Enter" && selectedEntries[0]) { e.preventDefault(); setDialog({ type: "properties", entry: selectedEntries[0] }); return; }
      if (e.key === " " && selectedEntries[0]) { e.preventDefault(); setDialog({ type: "preview", entry: selectedEntries[0] }); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeId, closeTab, createNew, deletePaths, goBack, goForward, goUp, newTab, openEntry, paste, refresh, renameSelected, selected, selectedEntries, tabs, visibleEntries, undo, redo]);

  const startNavResize = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = navWidth;
    const move = (ev: PointerEvent) => setNavWidth(Math.max(160, Math.min(420, startW + ev.clientX - startX)));
    const up = () => { window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const showRecent = () => {
    const items: MenuItem[] = recent.length ? recent.map((path) => ({ id: path, label: displayName(path, home), icon: menuIcon(<FileIcon entry={{ name: displayName(path, home), extension: "", isDir: true, path, parent: "", isHidden: false, isSymlink: false, size: 0, sizeText: "", created: "", modified: "", accessed: "", kind: "文件夹", permissions: "" }} size={16} />), onClick: () => navigate(path) })) : [{ id: "empty", label: "没有最近访问的位置", disabled: true }];
    setContextMenu({ x: 70, y: 86, items });
  };

  const activeTransfer = transfers.find((t) => t.id === activeTransferId) ?? transfers[transfers.length - 1];
  const detailsEntry = selectedEntries.length === 1 ? selectedEntries[0] : null;

  return (
    <div className="app-shell">
      <I18nObserver key={locale} />
      <TabBar tabs={tabs} activeId={activeId} onSelect={setActiveId} onClose={closeTab} onNew={newTab} />
      <AddressBar
        path={currentPath} home={home}
        canBack={(activeTab?.historyIndex ?? 0) > 0}
        canForward={(activeTab?.historyIndex ?? 0) < (activeTab?.history.length ?? 1) - 1}
        onBack={goBack} onForward={goForward} onRecent={showRecent} onUp={goUp} onRefresh={refresh}
        onNavigate={(p) => navigate(p)} search={search} onSearchChange={setSearch}
        editSignal={editSignal} searchSignal={searchSignal} onError={(m) => showError("文件资源管理器", m)}
      />
      <CommandBar
        selectedCount={selected.size} clipboardCount={clipboard.paths.length}
        viewMode={viewMode} sortKey={sortKey} sortDirection={sortDirection}
        detailsVisible={detailsVisible} showHidden={showHidden}
        onNew={(kind) => void createNew(kind)}
        onCut={() => setClipboard({ op: "cut", paths: [...selected] })}
        onCopy={() => setClipboard({ op: "copy", paths: [...selected] })}
        onPaste={() => void paste()}
        onRename={renameSelected}
        onShare={(e) => openShareMenu(e, [...selected])}
        onDelete={() => deletePaths([...selected], false)}
        onSort={(k) => { if (sortKey === k) setSortDirection((d) => d === "asc" ? "desc" : "asc"); else { setSortKey(k); setSortDirection("asc"); } }}
        onToggleSortDirection={() => setSortDirection((d) => d === "asc" ? "desc" : "asc")}
        onView={setViewMode} onToggleDetails={() => setDetailsVisible((v) => !v)}
        onSelectAll={() => setSelected(new Set(visibleEntries.map((e) => e.path)))}
        onDeselectAll={() => setSelected(new Set())}
        onInvert={() => setSelected(new Set(visibleEntries.filter((e) => !selected.has(e.path)).map((e) => e.path)))}
        onProperties={() => selectedEntries[0] && setDialog({ type: "properties", entry: selectedEntries[0] })}
        onToggleHidden={() => setShowHidden((v) => !v)}
        onSettings={() => setDialog({ type: "settings" })}
      />
      <div className="workspace">
        <NavPane
          width={navWidth} home={home} currentPath={currentPath} quickItems={quickItems}
          drives={drives} volumes={volumes}
          onNavigate={(p) => navigate(p)}
          onQuickContext={(e, item) => {
            e.preventDefault();
            setContextMenu({ x: e.clientX, y: e.clientY, quick: [], items: [
              { id: "open", label: "打开", icon: menuIcon(<ChevronRight size={16} />), onClick: () => navigate(item.path) },
              { id: "pin", label: item.pinned ? "从快速访问取消固定" : "固定到快速访问", icon: menuIcon(<Link2 size={16} />), onClick: () => togglePin(item) },
              { id: "terminal", label: "在终端中打开", icon: menuIcon(<Terminal size={16} />), onClick: () => api.openTerminal(item.path).catch((err) => showError("终端", String(err))) },
            ] });
          }}
          onVolumeContext={(e, item) => {
            e.preventDefault();
            setContextMenu({ x: e.clientX, y: e.clientY, quick: [], items: [
              { id: "open", label: "打开", onClick: () => navigate(item.path) },
              { id: "eject", label: "弹出", onClick: () => api.ejectVolume(item.path).catch((err) => showError("弹出", String(err))) },
            ] });
          }}
          onTrashContext={(e) => {
            e.preventDefault();
            setContextMenu({ x: e.clientX, y: e.clientY, quick: [], items: [
              { id: "open", label: "打开", onClick: () => navigate(TRASH) },
              { id: "empty", label: "清空废纸篓", danger: true, onClick: () => setDialog({ type: "confirmDelete", paths: [], permanent: true }) },
            ] });
          }}
          onDropPaths={(paths, target) => void startTransfer("copy", paths, target)}
        />
        <div className="splitter" onPointerDown={startNavResize} />
        <FileView
          entries={visibleEntries} allCount={entries.length} currentPath={currentPath} home={home}
          drives={drives} viewMode={viewMode} sortKey={sortKey} sortDirection={sortDirection}
          selected={selected} clipboard={new Set(clipboard.paths)} renamingPath={renamingPath}
          renameValue={renameDraft} onRenameValueChange={setRenameDraft}
          loading={loading} onSelect={handleSelect} onOpen={openEntry}
          onContextMenu={(e, entry) => setContextMenu(buildContextMenu(e, entry))}
          onRenameCommit={(p, v) => void commitRename(p, v)} onRenameCancel={cancelRename}
          onDropPaths={(paths, target) => void startTransfer("copy", paths, target)}
          onSort={(k) => { if (sortKey === k) setSortDirection((d) => d === "asc" ? "desc" : "asc"); else setSortKey(k); }}
          onNavigate={(p) => navigate(p)} onCheck={handleCheck} onClearSelection={clearSelection} folderOptionsOpen={dialog?.type === "settings"}
        />
        {detailsVisible && <DetailsPane entry={detailsEntry} onClose={() => setDetailsVisible(false)} />}
      </div>
      <StatusBar total={visibleEntries.length} selected={selectedEntries} viewMode={viewMode} onView={setViewMode} />
      <ContextMenu state={contextMenu} onClose={() => setContextMenu(null)} />
      {shareMenu && (
        <ShareMenu
          x={shareMenu.x}
          y={shareMenu.y}
          count={shareMenu.paths.length}
          onAction={(action) => void handleShareAction(action)}
          onClose={() => setShareMenu(null)}
        />
      )}

      {activeTransfer && (
        <ProgressDialog
          progress={activeTransfer} collapsed={progressCollapsed}
          onToggleCollapsed={() => setProgressCollapsed((v) => !v)}
          onPause={() => {
            const paused = activeTransfer.phase !== "已暂停";
            void api.pauseTransfer(activeTransfer.id, paused);
            setTransfers((prev) => prev.map((t) => t.id === activeTransfer.id ? { ...t, phase: paused ? "已暂停" : "运行中" } : t));
          }}
          onCancel={() => { void api.cancelTransfer(activeTransfer.id); }}
          onClose={() => setTransfers((prev) => prev.filter((t) => t.id !== activeTransfer.id))}
          done={activeTransfer.phase === "完成" || activeTransfer.phase === "失败"}
        />
      )}

      {dialog?.type === "error" && <ErrorDialog title={dialog.title} message={dialog.message} onClose={() => setDialog(null)} />}
      {dialog?.type === "properties" && (
        <PropertiesDialog
          entry={dialog.entry}
          onClose={() => setDialog(null)}
          onApplied={() => void loadEntries()}
          onRenamed={(oldPath, newPath) => {
            applyRenamedPath(oldPath, newPath);
            pushUndo({ kind: "rename", label: `重命名 ${basename(oldPath)}`, oldPath, newPath });
          }}
          onError={(message) => showError("属性", message)}
        />
      )}
      {dialog?.type === "confirmDelete" && (
        <ConfirmDialog
          title={dialog.permanent ? "永久删除" : "清空废纸篓"}
          message={dialog.permanent && dialog.paths.length ? `确定要永久删除 ${dialog.paths.length} 个项目吗？此操作无法撤销。` : "确定要永久清空废纸篓中的所有项目吗？此操作无法撤销。"}
          confirmLabel={dialog.permanent ? "永久删除" : "清空"}
          danger
          onConfirm={() => {
            if (dialog.paths.length) void startTransfer("delete", dialog.paths, "");
            else void api.emptyTrash().then(() => void loadEntries()).catch((e) => errorRef.current("清空废纸篓", String(e)));
            setSelected(new Set());
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.type === "conflict" && (
        <ConflictDialog
          conflicts={dialog.conflicts}
          onClose={() => setDialog(null)}
          onResolve={(strategy, decisions) => {
            void startTransfer(dialog.operation, dialog.paths, dialog.target, strategy, decisions);
            pushUndo({
              kind: dialog.operation === "move" ? "move" : "copy",
              label: `${dialog.operation === "move" ? "移动" : "复制"} ${dialog.paths.length} 个项目`,
              sources: dialog.paths,
              targets: dialog.paths.map((path) => joinPath(dialog.target, basename(path))),
              targetDir: dialog.target,
            });
            setClipboard({ op: "copy", paths: [] });
            setDialog(null);
          }}
        />
      )}
      {dialog?.type === "preview" && <PreviewOverlay entry={dialog.entry} onClose={() => setDialog(null)} />}
      {dialog?.type === "settings" && (
        <SettingsDialog
          themeMode={themeMode}
          onTheme={setThemeMode}
          showHidden={showHidden}
          onHidden={setShowHidden}
          locale={locale}
          onLocale={(value) => {
            setLocaleState(value);
            setLocale(value);
            void api.saveSettings({ theme: themeMode, showHidden, locale: value })
              .then(() => window.location.reload())
              .catch(() => window.location.reload());
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.type === "openWith" && (
        <OpenWithDialog path={dialog.path} apps={dialog.apps} onPick={(app) => api.openWithApp(dialog.path, app).catch((e) => showError("打开方式", String(e)))} onClose={() => setDialog(null)} />
      )}
      {dialog?.type === "shortcut" && (
        <ShortcutDialog
          path={dialog.target}
          onClose={() => setDialog(null)}
          onSubmit={(name) => void createShortcut(dialog.path, dialog.target, name)}
        />
      )}
      {dialog?.type === "chooseTarget" && (
        <ChooseTargetDialog
          operation={dialog.operation}
          paths={dialog.paths}
          home={home}
          onClose={() => setDialog(null)}
          onPick={(target) => {
            void startTransfer(dialog.operation, dialog.paths, target);
            pushUndo({
              kind: dialog.operation,
              label: `${dialog.operation === "copy" ? "复制" : "移动"} ${dialog.paths.length} 个项目`,
              sources: dialog.paths,
              targets: dialog.paths.map((path) => joinPath(target, basename(path))),
              targetDir: target,
            });
            setDialog(null);
          }}
        />
      )}
    </div>
  );
}
