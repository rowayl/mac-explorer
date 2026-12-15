import type * as React from "react";
import type { ReactNode } from "react";
import {
  ArrowDownUp, ChevronDown, ClipboardPaste, Copy, FileArchive, FileCode2, FileText,
  FolderPlus, Grid2X2, Link2, MoreHorizontal, PanelRight, PenLine, Plus,
  Scissors, Settings, Share2, Trash2,
} from "lucide-react";
import { Dropdown } from "./Menus";
import type { MenuItem, SortDirection, SortKey, ViewMode } from "../types";

const viewLabels: Record<ViewMode, string> = {
  extraLarge: "超大图标",
  large: "大图标",
  medium: "中等图标",
  small: "小图标",
  list: "列表",
  details: "详细信息",
  tiles: "平铺",
  content: "内容",
};

const sortLabels: Record<SortKey, string> = {
  name: "名称",
  modified: "修改日期",
  kind: "类型",
  size: "大小",
  created: "创建时间",
};

export function CommandBar({
  selectedCount,
  clipboardCount,
  viewMode,
  sortKey,
  sortDirection,
  detailsVisible,
  showHidden,
  onNew,
  onCut,
  onCopy,
  onPaste,
  onRename,
  onShare,
  onDelete,
  onSort,
  onToggleSortDirection,
  onView,
  onToggleDetails,
  onSelectAll,
  onDeselectAll,
  onInvert,
  onProperties,
  onToggleHidden,
  onSettings,
}: {
  selectedCount: number;
  clipboardCount: number;
  viewMode: ViewMode;
  sortKey: SortKey;
  sortDirection: SortDirection;
  detailsVisible: boolean;
  showHidden: boolean;
  onNew: (kind: string) => void;
  onCut: () => void;
  onCopy: () => void;
  onPaste: () => void;
  onRename: () => void;
  onShare: (e: React.MouseEvent) => void;
  onDelete: () => void;
  onSort: (key: SortKey) => void;
  onToggleSortDirection: () => void;
  onView: (mode: ViewMode) => void;
  onToggleDetails: () => void;
  onSelectAll: () => void;
  onDeselectAll: () => void;
  onInvert: () => void;
  onProperties: () => void;
  onToggleHidden: () => void;
  onSettings: () => void;
}) {
  const icon = (node: ReactNode) => <span className="cmd-icon">{node}</span>;
  const newItems: MenuItem[] = [
    { id: "folder", label: "文件夹", icon: icon(<FolderPlus size={16} />), onClick: () => onNew("folder") },
    { id: "shortcut", label: "快捷方式", icon: icon(<Link2 size={16} />), onClick: () => onNew("shortcut") },
    { id: "divider", label: "", divider: true },
    { id: "text", label: "文本文档", icon: icon(<FileText size={16} />), onClick: () => onNew("text") },
    { id: "md", label: "Markdown 文档", icon: icon(<FileCode2 size={16} />), onClick: () => onNew("markdown") },
    { id: "zip", label: "ZIP 压缩文件夹", icon: icon(<FileArchive size={16} />), onClick: () => onNew("zip") },
  ];
  const sortItems: MenuItem[] = [
    ...(["name", "modified", "kind", "size", "created"] as SortKey[]).map((key) => ({
      id: key,
      label: sortLabels[key],
      radio: true,
      checked: sortKey === key,
      onClick: () => onSort(key),
    })),
    { id: "d1", label: "", divider: true },
    { id: "asc", label: "递增（升序）", checked: sortDirection === "asc", onClick: () => sortDirection !== "asc" && onToggleSortDirection() },
    { id: "desc", label: "递减（降序）", checked: sortDirection === "desc", onClick: () => sortDirection !== "desc" && onToggleSortDirection() },
  ];
  const viewItems: MenuItem[] = (Object.keys(viewLabels) as ViewMode[]).map((mode) => ({
    id: mode,
    label: viewLabels[mode],
    checked: viewMode === mode,
    onClick: () => onView(mode),
  }));
  const moreItems: MenuItem[] = [
    { id: "all", label: "全部选择", shortcut: "Ctrl+A", onClick: onSelectAll },
    { id: "none", label: "取消选择", onClick: onDeselectAll },
    { id: "invert", label: "反向选择", onClick: onInvert },
    { id: "d1", label: "", divider: true },
    { id: "props", label: "属性", shortcut: "Alt+Enter", disabled: selectedCount !== 1, onClick: onProperties },
    { id: "d2", label: "", divider: true },
    { id: "hidden", label: "显示隐藏的项目", checked: showHidden, onClick: onToggleHidden },
    { id: "settings", label: "文件夹选项...", icon: icon(<Settings size={16} />), onClick: onSettings },
  ];

  const actionBtn = (label: string, node: React.ReactNode, action: (e: React.MouseEvent) => void, disabled: boolean) => (
    <button className="cmd-btn" title={label} disabled={disabled} onClick={action}>
      {icon(node)}
      <span>{label}</span>
    </button>
  );

  return (
    <div className="command-bar">
      <Dropdown
        className="new-dropdown"
        trigger={<><span className="new-plus"><Plus size={14} strokeWidth={2.4} /></span><span>新建</span><ChevronDown size={12} /></>}
        items={newItems}
      />
      <div className="cmd-divider" />
      {actionBtn("剪切", <Scissors size={16} />, onCut, selectedCount === 0)}
      {actionBtn("复制", <Copy size={16} />, onCopy, selectedCount === 0)}
      {actionBtn("粘贴", <ClipboardPaste size={16} />, onPaste, clipboardCount === 0)}
      {actionBtn("重命名", <PenLine size={16} />, onRename, selectedCount !== 1)}
      {actionBtn("分享", <Share2 size={16} />, onShare, selectedCount === 0)}
      {actionBtn("删除", <Trash2 size={16} />, onDelete, selectedCount === 0)}
      <div className="cmd-divider" />
      <Dropdown
        trigger={<><ArrowDownUp size={16} /><span>排序</span><ChevronDown size={12} /></>}
        items={sortItems}
      />
      <Dropdown
        trigger={<><Grid2X2 size={16} /><span>{viewLabels[viewMode]}</span><ChevronDown size={12} /></>}
        items={viewItems}
      />
      <Dropdown trigger={<MoreHorizontal size={18} />} items={moreItems} align="right" className="more-dropdown" />
      <div className="cmd-spacer" />
      <button className={`details-toggle${detailsVisible ? " active" : ""}`} onClick={onToggleDetails}>
        <PanelRight size={16} />
        <span>详细信息</span>
      </button>
    </div>
  );
}
