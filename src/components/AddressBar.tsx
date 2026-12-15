import { useEffect, useMemo, useRef, useState } from "react";
import type * as React from "react";
import { ArrowLeft, ArrowRight, ArrowUp, ChevronDown, History, RefreshCw, Search, X } from "lucide-react";
import { api } from "../api";
import type { FileEntry } from "../types";
import { basename, breadcrumbs, parentPath, THIS_PC } from "../utils";
import { DriveIcon, FileIcon, FolderIcon, ThisPcIcon, TrashIcon } from "../icons";

function PathGlyph({ path, size = 16 }: { path: string; size?: number }) {
  if (path === THIS_PC) return <ThisPcIcon size={size} />;
  if (path === "~/.Trash") return <TrashIcon size={size} />;
  if (path.startsWith("/Volumes/")) return <DriveIcon size={size} />;
  return <FolderIcon size={size} />;
}

export function AddressBar({
  path,
  home,
  canBack,
  canForward,
  onBack,
  onForward,
  onRecent,
  onUp,
  onRefresh,
  onNavigate,
  search,
  onSearchChange,
  editSignal,
  searchSignal,
  onError,
}: {
  path: string;
  home: string;
  canBack: boolean;
  canForward: boolean;
  onBack: () => void;
  onForward: () => void;
  onRecent: () => void;
  onUp: () => void;
  onRefresh: () => void;
  onNavigate: (path: string) => void;
  search: string;
  onSearchChange: (value: string) => void;
  editSignal: number;
  searchSignal: number;
  onError: (message: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState(path);
  const [suggestions, setSuggestions] = useState<FileEntry[]>([]);
  const [sepMenu, setSepMenu] = useState<{ index: number; x: number; y: number; items: FileEntry[] } | null>(null);
  const [searchWidth, setSearchWidth] = useState(240);
  const [spinning, setSpinning] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const crumbs = useMemo(() => breadcrumbs(path, home), [path, home]);

  useEffect(() => {
    if (editSignal > 0) {
      setEditValue(path === THIS_PC ? "/" : path);
      setEditing(true);
    }
  }, [editSignal, path]);

  useEffect(() => {
    if (searchSignal > 0) searchRef.current?.focus();
  }, [searchSignal]);

  useEffect(() => {
    if (editing) setTimeout(() => inputRef.current?.select(), 0);
  }, [editing]);

  useEffect(() => {
    const close = () => setSepMenu(null);
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, []);

  useEffect(() => {
    if (!editing) return;
    let cancelled = false;
    const parent = parentPath(editValue, home);
    const fragment = editValue.slice(editValue.lastIndexOf("/") + 1).toLowerCase();
    api.listDirectory(parent === THIS_PC ? "/" : parent, false)
      .then((items) => {
        if (!cancelled) setSuggestions(items.filter((i) => i.name.toLowerCase().startsWith(fragment)).slice(0, 8));
      })
      .catch(() => !cancelled && setSuggestions([]));
    return () => { cancelled = true; };
  }, [editValue, editing, home]);

  const commit = async () => {
    const target = editValue.trim();
    const exists = await api.pathExists(target);
    if (!exists) {
      onError(`Windows 找不到路径“${target}”。请检查拼写，然后重试。`);
      return;
    }
    setEditing(false);
    setSuggestions([]);
    onNavigate(target);
  };

  const openSeparator = async (index: number, el: HTMLElement) => {
    const crumb = crumbs[index];
    if (!crumb) return;
    const target = crumb.path === THIS_PC ? "/" : crumb.path;
    const items = (await api.listDirectory(target, false).catch(() => []))
      .filter((i) => i.isDir)
      .slice(0, 40);
    const rect = el.getBoundingClientRect();
    setSepMenu({ index, x: rect.left, y: rect.bottom + 2, items });
  };

  const startResize = (e: React.PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startW = searchWidth;
    const move = (ev: PointerEvent) => setSearchWidth(Math.max(160, Math.min(420, startW - (ev.clientX - startX))));
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  return (
    <div className="address-bar">
      <div className="nav-buttons">
        <button className="nav-btn" title="后退 (Alt+向左键)" disabled={!canBack} onClick={onBack}><ArrowLeft size={17} /></button>
        <button className="nav-btn" title="前进 (Alt+向右键)" disabled={!canForward} onClick={onForward}><ArrowRight size={17} /></button>
        <button className="nav-btn" title="最近访问的位置" onClick={onRecent}><History size={16} /></button>
        <button className="nav-btn" title="上移到上一级" disabled={path === THIS_PC} onClick={onUp}><ArrowUp size={17} /></button>
      </div>
      <div className={`address-field${editing ? " editing" : ""}`}>
        {editing ? (
          <div className="address-edit-wrap">
            <input
              ref={inputRef}
              className="address-input"
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              onBlur={() => { setEditing(false); setSuggestions([]); }}
              onKeyDown={(e) => {
                if (e.key === "Enter") void commit();
                if (e.key === "Escape") {
                  setEditing(false);
                  setSuggestions([]);
                }
              }}
            />
            {suggestions.length > 0 && (
              <div className="suggestion-list">
                {suggestions.map((item) => (
                  <button key={item.path} onMouseDown={(e) => e.preventDefault()} onClick={() => { setEditValue(item.path); setSuggestions([]); void api.pathExists(item.path).then((ok) => ok && onNavigate(item.path)); setEditing(false); }}>
                    <FileIcon entry={item} size={16} />
                    <span>{item.name}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="breadcrumbs" onClick={() => { setEditValue(path === THIS_PC ? "/" : path); setEditing(true); }}>
            <span className="crumb-icon"><PathGlyph path={path} /></span>
            {crumbs.map((crumb, i) => (
              <span className="crumb-group" key={`${crumb.path}-${i}`}>
                {i > 0 && (
                  <button
                    className="crumb-sep"
                    title={`显示 ${crumbs[i - 1].label} 中的文件夹`}
                    onClick={(e) => { e.stopPropagation(); void openSeparator(i - 1, e.currentTarget); }}
                  >
                    ›
                  </button>
                )}
                <button className="crumb" onClick={(e) => { e.stopPropagation(); onNavigate(crumb.path); }}>{crumb.label}</button>
              </span>
            ))}
          </div>
        )}
        <button className="refresh-btn" title="刷新 (F5)" onClick={() => { setSpinning(true); onRefresh(); setTimeout(() => setSpinning(false), 600); }}>
          <RefreshCw size={15} className={spinning ? "spin" : ""} />
        </button>
        <ChevronDown size={12} className="address-chevron" />
        {sepMenu && (
          <div className="context-menu sep-menu" style={{ left: sepMenu.x, top: sepMenu.y }}>
            {sepMenu.items.length === 0 ? (
              <div className="menu-empty">此文件夹为空</div>
            ) : sepMenu.items.map((item) => (
              <button key={item.path} className="menu-row" onClick={() => { onNavigate(item.path); setSepMenu(null); }}>
                <span className="menu-icon"><FileIcon entry={item} size={16} /></span>
                <span className="menu-label">{item.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="search-resizer" onPointerDown={startResize} />
      <div className="search-box" style={{ width: searchWidth }}>
        <input
          ref={searchRef}
          placeholder={`搜索 ${basename(path, home)}`}
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              onSearchChange("");
              e.currentTarget.blur();
            }
          }}
        />
        {search ? (
          <button className="search-clear" title="清除搜索" onClick={() => onSearchChange("")}><X size={13} /></button>
        ) : (
          <Search size={15} className="search-glass" />
        )}
      </div>
    </div>
  );
}
