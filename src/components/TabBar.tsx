import { useEffect, useState } from "react";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Plus, X } from "lucide-react";
import type { Tab } from "../types";
import { THIS_PC, TRASH } from "../utils";
import { DriveIcon, FolderIcon, ThisPcIcon, TrashIcon } from "../icons";

function TabGlyph({ path }: { path: string }) {
  if (path === THIS_PC) return <ThisPcIcon size={16} />;
  if (path === TRASH) return <TrashIcon size={16} />;
  if (path.startsWith("/Volumes/")) return <DriveIcon size={16} />;
  return <FolderIcon size={16} />;
}

function TabShape() {
  return (
    <svg className="tab-shape" viewBox="0 0 200 40" preserveAspectRatio="none" aria-hidden="true">
      <path d="M8 8C8 3.6 11.6 0 16 0H184C188.4 0 192 3.6 192 8V32C192 36.4 195.6 40 200 40H0C4.4 40 8 36.4 8 32V8Z" />
    </svg>
  );
}

export function TabBar({
  tabs,
  activeId,
  onSelect,
  onClose,
  onNew,
}: {
  tabs: Tab[];
  activeId: string;
  onSelect: (id: string) => void;
  onClose: (id: string) => void;
  onNew: () => void;
}) {
  const [maximized, setMaximized] = useState(false);
  const appWindow = getCurrentWindow();

  useEffect(() => {
    document.documentElement.dataset.maximized = maximized ? "true" : "false";
  }, [maximized]);

  useEffect(() => {
    let disposed = false;
    let resizeTimer: number | undefined;
    appWindow.isMaximized().then((v) => { if (!disposed) setMaximized(v); });
    let stop: (() => void) | undefined;
    appWindow.onResized(() => {
      if (resizeTimer) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        appWindow.isMaximized().then((v) => { if (!disposed) setMaximized(v); });
      }, 120);
    }).then((fn) => { stop = fn; });
    return () => {
      disposed = true;
      if (resizeTimer) window.clearTimeout(resizeTimer);
      stop?.();
    };
  }, [appWindow]);

  return (
    <div className="tab-strip">
      <div className="tab-list">
        {tabs.map((tab) => (
          <div
            key={tab.id}
            className={`tab${tab.id === activeId ? " active" : ""}`}
            onClick={() => onSelect(tab.id)}
            onAuxClick={(e) => {
              if (e.button === 1) onClose(tab.id);
            }}
          >
            <TabShape />
            <div className="tab-content">
              <span className="tab-icon"><TabGlyph path={tab.path} /></span>
              <span className="tab-title">{tab.title}</span>
              <button
                className="tab-close"
                title="关闭标签页"
                onClick={(e) => {
                  e.stopPropagation();
                  onClose(tab.id);
                }}
              >
                <X size={12} strokeWidth={1.6} />
              </button>
            </div>
          </div>
        ))}
        <button className="new-tab" title="新建标签页 (Ctrl+T)" onClick={onNew}>
          <Plus size={16} strokeWidth={1.6} />
        </button>
      </div>
      <div className="window-drag-area" data-tauri-drag-region onDoubleClick={() => appWindow.toggleMaximize()} />
      <div className="window-controls">
        <button className="win-btn" title="最小化" onClick={() => appWindow.minimize()}>
          <svg width="12" height="12" viewBox="0 0 12 12"><path d="M1 6h10" stroke="currentColor" strokeWidth="1" /></svg>
        </button>
        <button className="win-btn" title={maximized ? "向下还原" : "最大化"} onClick={() => appWindow.toggleMaximize()}>
          {maximized ? (
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1">
              <rect x="3" y="1" width="8" height="8" />
              <path d="M1 3v8h8" />
            </svg>
          ) : (
            <svg width="12" height="12" viewBox="0 0 12 12"><rect x="1.5" y="1.5" width="9" height="9" fill="none" stroke="currentColor" strokeWidth="1" /></svg>
          )}
        </button>
        <button className="win-btn close" title="关闭" onClick={() => appWindow.close()}>
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1">
            <path d="M1 1l10 10M11 1L1 11" />
          </svg>
        </button>
      </div>
    </div>
  );
}
