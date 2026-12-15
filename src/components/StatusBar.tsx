import { Info, LayoutList } from "lucide-react";
import type { FileEntry, ViewMode } from "../types";
import { formatBytes } from "../utils";

export function StatusBar({
  total,
  selected,
  viewMode,
  onView,
}: {
  total: number;
  selected: FileEntry[];
  viewMode: ViewMode;
  onView: (mode: ViewMode) => void;
}) {
  const selectedSize = selected.reduce((sum, entry) => sum + (entry.isDir ? 0 : entry.size), 0);
  return (
    <div className="status-bar">
      <div className="status-left">
        <span>{total} 个项目</span>
        {selected.length > 0 && (
          <>
            <span className="status-sep">|</span>
            <span>已选择 {selected.length} 个项目</span>
            {selectedSize > 0 && <span>{formatBytes(selectedSize)}</span>}
          </>
        )}
      </div>
      <div className="status-right">
        <button
          className={`status-view-btn${viewMode === "details" ? " active" : ""}`}
          title="在窗格中显示有关每个项目的信息"
          onClick={() => onView("details")}
        >
          <Info size={14} />
        </button>
        <button
          className={`status-view-btn${viewMode === "large" ? " active" : ""}`}
          title="使用大缩略图显示项目"
          onClick={() => onView("large")}
        >
          <LayoutList size={14} />
        </button>
      </div>
    </div>
  );
}
