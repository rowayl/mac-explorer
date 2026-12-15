import { useRef, useState } from "react";
import type * as React from "react";
import { ChevronDown, ChevronRight, Pin } from "lucide-react";
import type { DriveInfo, FileEntry } from "../types";
import { THIS_PC, TRASH } from "../utils";
import { DriveIcon, QuickIcon, TrashIcon } from "../icons";

export interface QuickItem {
  name: string;
  path: string;
  kind: string;
  pinned: boolean;
}

export function NavPane({
  width,
  home,
  currentPath,
  quickItems,
  drives,
  volumes,
  onNavigate,
  onQuickContext,
  onVolumeContext,
  onTrashContext,
  onDropPaths,
}: {
  width: number;
  home: string;
  currentPath: string;
  quickItems: QuickItem[];
  drives: DriveInfo[];
  volumes: FileEntry[];
  onNavigate: (path: string) => void;
  onQuickContext: (e: React.MouseEvent, item: QuickItem) => void;
  onVolumeContext: (e: React.MouseEvent, item: FileEntry) => void;
  onTrashContext: (e: React.MouseEvent) => void;
  onDropPaths: (paths: string[], targetDir: string) => void;
}) {
  const [pcExpanded, setPcExpanded] = useState(true);
  const springTimer = useRef<{ path: string; timer: number } | null>(null);
  const driveRows = [
    { path: "/", name: "Macintosh HD", volume: undefined as FileEntry | undefined },
    ...drives.filter((drive) => drive.path !== "/").map((drive) => ({ path: drive.path, name: drive.name, volume: undefined as FileEntry | undefined })),
    ...volumes.map((volume) => ({ path: volume.path, name: volume.name, volume })),
  ].filter((item, index, all) => all.findIndex((other) =>
    other.path === item.path || other.name.toLowerCase() === item.name.toLowerCase()
  ) === index);
  const dragHandlers = (path: string) => ({
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      if (springTimer.current?.path !== path) {
        if (springTimer.current) window.clearTimeout(springTimer.current.timer);
        const timer = window.setTimeout(() => { springTimer.current = null; onNavigate(path); }, 600);
        springTimer.current = { path, timer };
      }
    },
    onDragLeave: () => {
      if (springTimer.current?.path === path) {
        window.clearTimeout(springTimer.current.timer);
        springTimer.current = null;
      }
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      if (springTimer.current) window.clearTimeout(springTimer.current.timer);
      springTimer.current = null;
      const raw = e.dataTransfer.getData("application/x-explorer-paths") || e.dataTransfer.getData("text/plain");
      if (raw) onDropPaths(raw.split("\n").filter(Boolean), path);
    },
  });
  const row = (key: string, label: string, icon: React.ReactNode, path: string, pinned = false, onContext?: (e: React.MouseEvent) => void) => (
    <button
      key={key}
      className={`nav-row${currentPath === path ? " selected" : ""}`}
      onClick={() => onNavigate(path)}
      onContextMenu={onContext}
      {...dragHandlers(path)}
    >
      <span className="nav-arrow"><ChevronRight size={12} /></span>
      <span className="nav-icon">{icon}</span>
      <span className="nav-label">{label}</span>
      {pinned && <Pin size={11} className="nav-pin" />}
    </button>
  );

  return (
    <aside className="nav-pane" style={{ width }}>
      <div className="nav-scroll">
        <div className="nav-group-title">快速访问</div>
        {quickItems.map((item) => row(item.name, item.name, <QuickIcon kind={item.kind} size={19} />, item.path, item.pinned, (e) => onQuickContext(e, item)))}
        <div className="nav-line" />
        <div className="nav-group-title nav-expandable" onClick={() => setPcExpanded((v) => !v)}>
          {pcExpanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          <span>此电脑</span>
        </div>
        {pcExpanded && (
          <>
            {driveRows.map((drive) => (
              <button
                key={drive.path}
                className={`nav-row${currentPath === drive.path ? " selected" : ""}`}
                onClick={() => onNavigate(drive.path)}
                onContextMenu={drive.volume ? (e) => onVolumeContext(e, drive.volume!) : undefined}
                {...dragHandlers(drive.path)}
              >
                <span className="nav-arrow"><ChevronRight size={12} /></span>
                <span className="nav-icon"><DriveIcon size={19} /></span>
                <span className="nav-label">{drive.name}</span>
              </button>
            ))}
          </>
        )}
        <div className="nav-line" />
        <div className="nav-group-title">废纸篓</div>
        {row("trash", "废纸篓", <TrashIcon size={19} />, TRASH, false, onTrashContext)}
      </div>
    </aside>
  );
}
