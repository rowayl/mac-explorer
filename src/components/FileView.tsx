import { useEffect, useMemo, useRef, useState } from "react";
import type * as React from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { ChevronDown, ChevronRight } from "lucide-react";
import { api } from "../api";
import type { DriveInfo, FileEntry, SortDirection, SortKey, ViewMode } from "../types";
import { FileIcon, FolderIcon } from "../icons";
import { clamp, formatBytes, THIS_PC } from "../utils";

const gridConfig: Partial<Record<ViewMode, { cellW: number; cellH: number; icon: number }>> = {
  extraLarge: { cellW: 168, cellH: 150, icon: 128 },
  large: { cellW: 128, cellH: 116, icon: 96 },
  medium: { cellW: 96, cellH: 86, icon: 64 },
  small: { cellW: 150, cellH: 28, icon: 20 },
};

const rowHeight: Partial<Record<ViewMode, number>> = {
  details: 30,
  list: 30,
  tiles: 56,
  content: 34,
};

interface Props {
  entries: FileEntry[];
  allCount: number;
  currentPath: string;
  home: string;
  drives: DriveInfo[];
  viewMode: ViewMode;
  sortKey: SortKey;
  sortDirection: SortDirection;
  selected: Set<string>;
  clipboard: Set<string>;
  renamingPath: string | null;
  renameValue: string;
  onRenameValueChange: (value: string) => void;
  loading: boolean;
  onSelect: (entry: FileEntry, e: React.MouseEvent) => void;
  onOpen: (entry: FileEntry) => void;
  onContextMenu: (e: React.MouseEvent, entry?: FileEntry) => void;
  onRenameCommit: (oldPath: string, newName: string) => void;
  onRenameCancel: () => void;
  onDropPaths: (paths: string[], targetDir: string) => void;
  onSort: (key: SortKey) => void;
  onNavigate: (path: string) => void;
  onCheck: (path: string, checked: boolean) => void;
  onClearSelection: () => void;
  folderOptionsOpen: boolean;
}

export function FileView(props: Props) {
  const {
    entries, allCount, currentPath, home, drives, viewMode, sortKey, sortDirection,
    selected, clipboard, renamingPath, renameValue, onRenameValueChange, loading,
    onSelect, onOpen, onContextMenu, onRenameCommit, onRenameCancel, onDropPaths,
    onSort, onNavigate, onCheck, onClearSelection,
  } = props;
  const scrollRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(900);
  const [band, setBand] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({ folders: false, drives: false });
  const [columns, setColumns] = useState<Record<SortKey | "size", number>>({
    name: 320, modified: 160, kind: 140, size: 100, created: 150,
  });
  const renameCommitted = useRef(false);
  const bandOrigin = useRef<{ x: number; y: number } | null>(null);
  const bandRef = useRef<{ left: number; top: number; width: number; height: number } | null>(null);
  const bandPaths = useRef<Set<string>>(new Set());
  const bandAdditive = useRef(false);
  const springTimer = useRef<{ path: string; timer: number } | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const update = () => setWidth(el.clientWidth);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => { renameCommitted.current = false; }, [renamingPath]);

  const grid = gridConfig[viewMode];
  const isGrid = Boolean(grid);
  const cols = grid ? Math.max(1, Math.floor((width - 24) / grid.cellW)) : 1;
  const rowH = grid ? grid.cellH : rowHeight[viewMode] ?? 30;
  const rowCount = isGrid ? Math.ceil(entries.length / cols) : entries.length;

  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowH,
    overscan: 10,
  });

  const header = useMemo(() => {
    if (viewMode !== "details") return null;
    const keys: { key: SortKey | "size"; label: string }[] = [
      { key: "name", label: "名称" },
      { key: "modified", label: "修改日期" },
      { key: "kind", label: "类型" },
      { key: "size", label: "大小" },
      { key: "created", label: "创建时间" },
    ];
    const startResize = (e: React.PointerEvent, key: SortKey | "size") => {
      e.stopPropagation();
      e.preventDefault();
      const startX = e.clientX;
      const startW = columns[key];
      const move = (ev: PointerEvent) => setColumns((c) => ({ ...c, [key]: Math.max(70, startW + ev.clientX - startX) }));
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    };
    return (
      <div className="details-header">
        {keys.map(({ key, label }) => (
          <div
            key={key}
            className={`detail-col${key === "size" ? " right" : ""}`}
            style={{ width: columns[key] }}
            onClick={() => key !== "size" && onSort(key as SortKey)}
            onDoubleClick={(e) => {
              e.stopPropagation();
              const longest = entries.reduce((max, entry) => {
                const text = key === "name" ? entry.name : key === "modified" ? entry.modified : key === "kind" ? entry.kind : key === "size" ? entry.sizeText : entry.created;
                return Math.max(max, text.length);
              }, label.length);
              setColumns((c) => ({ ...c, [key]: clamp(longest * 8 + 30, 90, 480) }));
            }}
          >
            <span>{label}</span>
            {sortKey === key && <span className="sort-arrow">{sortDirection === "asc" ? "⌃" : "⌄"}</span>}
            <span className="col-resizer" onPointerDown={(e) => startResize(e, key)} />
          </div>
        ))}
      </div>
    );
  }, [columns, entries, onSort, sortDirection, sortKey, viewMode]);

  const itemClass = (entry: FileEntry) =>
    `file-item${selected.has(entry.path) ? " selected" : ""}${clipboard.has(entry.path) ? " cut" : ""}${dropTarget === entry.path ? " drop-target" : ""}`;

  const itemContent = (entry: FileEntry, compact: boolean) => (
    <>
      <input
        type="checkbox"
        className="item-check"
        checked={selected.has(entry.path)}
        onChange={(e) => onCheck(entry.path, e.target.checked)}
        onClick={(e) => e.stopPropagation()}
      />
      <span className="item-icon">
        <FileIcon entry={entry} size={grid?.icon ?? (viewMode === "tiles" ? 48 : viewMode === "content" ? 32 : 20)} />
      </span>
      <span className="item-name" title={renamingPath === entry.path ? undefined : entry.name}>
        {renamingPath === entry.path ? (
          <input
            className="rename-input"
            autoFocus
            value={renameValue}
            onChange={(e) => onRenameValueChange(e.target.value)}
            onFocus={(e) => e.currentTarget.select()}
            onMouseDown={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
            onBlur={() => {
              if (renameCommitted.current) return;
              renameCommitted.current = true;
              onRenameCommit(entry.path, renameValue);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                e.stopPropagation();
                if (renameCommitted.current) return;
                renameCommitted.current = true;
                onRenameCommit(entry.path, renameValue);
              }
              if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                renameCommitted.current = true;
                onRenameCancel();
              }
            }}
            onClick={(e) => e.stopPropagation()}
          />
        ) : (
          entry.name
        )}
      </span>
      {viewMode === "details" && (
        <>
          <span className="item-cell modified">{entry.modified}</span>
          <span className="item-cell kind">{entry.kind}</span>
          <span className="item-cell size">{entry.sizeText}</span>
          <span className="item-cell created">{entry.created}</span>
        </>
      )}
      {viewMode === "tiles" && (
        <span className="tile-meta">{entry.kind}{entry.sizeText ? ` · ${entry.sizeText}` : ""}</span>
      )}
      {viewMode === "content" && (
        <>
          <span className="content-date">{entry.modified}</span>
          <span className="content-kind">{entry.kind}</span>
          <span className="content-size">{entry.sizeText}</span>
        </>
      )}
      {compact && null}
    </>
  );

  const renderEntry = (entry: FileEntry, index: number, inlineStyle?: React.CSSProperties) => (
    <div
      key={entry.path}
      data-entry-path={entry.path}
      className={itemClass(entry)}
      style={inlineStyle}
      onMouseDown={(e) => onSelect(entry, e)}
      onDoubleClick={() => onOpen(entry)}
      onContextMenu={(e) => onContextMenu(e, entry)}
      draggable
      onDragStart={(e) => {
        const paths = selected.has(entry.path) ? [...selected] : [entry.path];
        e.dataTransfer.setData("text/plain", paths.join("\n"));
        e.dataTransfer.setData("application/x-explorer-paths", paths.join("\n"));
        e.dataTransfer.effectAllowed = "copyMove";
        void api.beginNativeDrag(getCurrentWindow().label, paths).catch(() => undefined);
      }}
      onDragEnd={() => {
        if (springTimer.current) window.clearTimeout(springTimer.current.timer);
        springTimer.current = null;
        setDropTarget(null);
      }}
      onDragOver={(e) => {
        if (!entry.isDir) return;
        e.preventDefault();
        setDropTarget(entry.path);
        if (springTimer.current?.path !== entry.path) {
          if (springTimer.current) window.clearTimeout(springTimer.current.timer);
          const timer = window.setTimeout(() => {
            springTimer.current = null;
            setDropTarget(null);
            onOpen(entry);
          }, 600);
          springTimer.current = { path: entry.path, timer };
        }
      }}
      onDragLeave={() => {
        setDropTarget(null);
        if (springTimer.current?.path === entry.path) {
          window.clearTimeout(springTimer.current.timer);
          springTimer.current = null;
        }
      }}
      onDrop={(e) => {
        if (!entry.isDir) return;
        e.preventDefault();
        e.stopPropagation();
        if (springTimer.current) window.clearTimeout(springTimer.current.timer);
        springTimer.current = null;
        const raw = e.dataTransfer.getData("application/x-explorer-paths") || e.dataTransfer.getData("text/plain");
        if (raw) onDropPaths(raw.split("\n").filter(Boolean), entry.path);
        setDropTarget(null);
      }}
    >
      {itemContent(entry, false)}
    </div>
  );

  const thisPcFolders = [
    { name: "主文件夹", path: home, kind: "home" },
    { name: "桌面", path: `${home}/Desktop`, kind: "desktop" },
    { name: "下载", path: `${home}/Downloads`, kind: "downloads" },
    { name: "文档", path: `${home}/Documents`, kind: "documents" },
    { name: "图片", path: `${home}/Pictures`, kind: "pictures" },
    { name: "音乐", path: `${home}/Music`, kind: "music" },
  ];

  if (currentPath === THIS_PC) {
    return (
      <div className="file-area this-pc" ref={scrollRef} onContextMenu={(e) => onContextMenu(e)}>
        <div className="pc-group">
          <div className="pc-group-title" onClick={() => setCollapsed((c) => ({ ...c, folders: !c.folders }))}>
            {collapsed.folders ? <ChevronRight size={14} /> : <ChevronDown size={14} />}<span>文件夹 (6)</span>
          </div>
          {!collapsed.folders && (
            <div className="pc-folder-grid">
              {thisPcFolders.map((folder) => (
                <button key={folder.path} className="pc-folder" onDoubleClick={() => onNavigate(folder.path)} onClick={() => onNavigate(folder.path)}>
                  <FileIcon entry={{ name: folder.name, extension: "", isDir: true, path: folder.path, parent: "", isHidden: false, isSymlink: false, size: 0, sizeText: "", created: "", modified: "", accessed: "", kind: "文件夹", permissions: "" }} size={38} />
                  <span>{folder.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="pc-group">
          <div className="pc-group-title" onClick={() => setCollapsed((c) => ({ ...c, drives: !c.drives }))}>
            {collapsed.drives ? <ChevronRight size={14} /> : <ChevronDown size={14} />}<span>设备和驱动器 ({drives.length})</span>
          </div>
          {!collapsed.drives && (
            <div className="drive-grid">
              {drives.map((drive) => (
                <button key={drive.path} className="drive-card" onDoubleClick={() => onNavigate(drive.path)} onClick={() => onNavigate(drive.path)}>
                  <span className="drive-card-icon"><FileIcon entry={{ name: drive.name, extension: "", isDir: true, path: drive.path, parent: "", isHidden: false, isSymlink: false, size: 0, sizeText: "", created: "", modified: "", accessed: "", kind: "本地磁盘", permissions: "" }} size={36} /></span>
                  <span className="drive-card-body">
                    <span className="drive-card-name">{drive.name} ({drive.path})</span>
                    <span className="drive-bar"><span style={{ width: `${drive.percent}%`, background: drive.warning ? "#DA2626" : "#26A0DA" }} /></span>
                    <span className="drive-card-info">{formatBytes(drive.free)} 可用，共 {formatBytes(drive.total)}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  const updateBandSelection = () => {
    const current = bandRef.current;
    const el = scrollRef.current;
    if (!current || !el) return;
    const box = {
      left: current.left,
      top: current.top,
      right: current.left + current.width,
      bottom: current.top + current.height,
    };
    const next = new Set<string>();
    el.querySelectorAll<HTMLElement>("[data-entry-path]").forEach((node) => {
      const r = node.getBoundingClientRect();
      if (r.left < box.right && r.right > box.left && r.top < box.bottom && r.bottom > box.top) {
        const path = node.dataset.entryPath;
        if (path) next.add(path);
      }
    });
    if (bandAdditive.current) {
      next.forEach((path) => { if (!bandPaths.current.has(path)) onCheck(path, true); });
      bandPaths.current = new Set([...bandPaths.current, ...next]);
    } else {
      next.forEach((path) => { if (!bandPaths.current.has(path)) onCheck(path, true); });
      bandPaths.current.forEach((path) => { if (!next.has(path)) onCheck(path, false); });
      bandPaths.current = next;
    }
  };

  const startBandSelection = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    const el = scrollRef.current;
    if (!el || !target.closest(".file-scroll, .details-header")) return;
    if (target.closest(".file-item, .item-check, .col-resizer, button, input")) return;

    bandAdditive.current = e.ctrlKey || e.metaKey;
    bandPaths.current = new Set();
    if (!bandAdditive.current) onClearSelection();

    const origin = { x: e.clientX, y: e.clientY };
    bandOrigin.current = origin;
    const initial = { left: origin.x, top: origin.y, width: 0, height: 0 };
    bandRef.current = initial;
    setBand(initial);

    const move = (ev: MouseEvent) => {
      if (!bandOrigin.current) return;
      const next = {
        left: Math.min(bandOrigin.current.x, ev.clientX),
        top: Math.min(bandOrigin.current.y, ev.clientY),
        width: Math.abs(ev.clientX - bandOrigin.current.x),
        height: Math.abs(ev.clientY - bandOrigin.current.y),
      };
      bandRef.current = next;
      setBand(next);
      const r = el.getBoundingClientRect();
      if (ev.clientY < r.top + 24) el.scrollBy({ top: -16 });
      if (ev.clientY > r.bottom - 24) el.scrollBy({ top: 16 });
      updateBandSelection();
    };
    const up = () => {
      bandOrigin.current = null;
      bandRef.current = null;
      setBand(null);
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  };

  return (
    <div className="file-area" onMouseDown={startBandSelection} onContextMenu={(e) => onContextMenu(e)}>
      {header}
      <div
        className={`file-scroll view-${viewMode}`}
        ref={scrollRef}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const raw = e.dataTransfer.getData("application/x-explorer-paths") || e.dataTransfer.getData("text/plain");
          if (raw) onDropPaths(raw.split("\n").filter(Boolean), currentPath);
          setDropTarget(null);
        }}
      >
        {loading && <div className="loading-overlay">正在加载…</div>}
        <div className="virtual-canvas" style={{ height: virtualizer.getTotalSize() }}>
          {virtualizer.getVirtualItems().map((v) => {
            const start = v.index * cols;
            const slice = entries.slice(start, start + cols);
            return isGrid ? (
              <div key={v.key} className="virtual-row grid-row" style={{ height: v.size, transform: `translateY(${v.start}px)` }}>
                {slice.map((entry, i) => renderEntry(entry, start + i))}
              </div>
            ) : (
              <div key={v.key} className="virtual-row" style={{ height: v.size, transform: `translateY(${v.start}px)` }}>
                {slice.map((entry, i) => renderEntry(entry, start + i, { width: "100%", height: v.size }))}
              </div>
            );
          })}
        </div>
        {band && band.width > 1 && band.height > 1 && (
          <div className="rubber-band" style={{ left: band.left, top: band.top, width: band.width, height: band.height }} />
        )}
        {entries.length === 0 && !loading && (
          <div className="empty-folder">
            <FolderIcon size={56} />
            <span>此文件夹为空</span>
          </div>
        )}
      </div>
      <div className="file-count-hint">{entries.length} / {allCount} 个项目</div>
    </div>
  );
}
