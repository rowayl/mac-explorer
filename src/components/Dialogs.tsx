import { useEffect, useMemo, useState } from "react";
import type * as React from "react";
import { AlertTriangle, Check, ChevronDown, ChevronRight, FileQuestion, X } from "lucide-react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { api } from "../api";
import type { ConflictInfo, FileEntry, Locale, RecursiveStat, ThemeMode, TransferProgress } from "../types";
import { formatBytes, formatEta, formatSpeed } from "../utils";
import { FileIcon } from "../icons";

export function ModalShell({ children, width = 440, height, onClose }: { children: React.ReactNode; width?: number; height?: number; onClose?: () => void }) {
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="win-dialog" style={{ width, height }}>
        {children}
      </div>
    </div>
  );
}

export function ErrorDialog({ title, message, onClose }: { title: string; message: string; onClose: () => void }) {
  return (
    <ModalShell width={420} onClose={onClose}>
      <div className="dialog-head"><span>{title}</span><button onClick={onClose}><X size={14} /></button></div>
      <div className="error-dialog-body">
        <FileQuestion size={38} color="#C42B1C" />
        <p>{message}</p>
      </div>
      <div className="dialog-footer"><button className="win-primary" onClick={onClose}>确定</button></div>
    </ModalShell>
  );
}

export function ConfirmDialog({
  title, message, confirmLabel, danger, onConfirm, onClose,
}: {
  title: string; message: string; confirmLabel: string; danger?: boolean;
  onConfirm: () => void; onClose: () => void;
}) {
  return (
    <ModalShell width={420} onClose={onClose}>
      <div className="dialog-head"><span>{title}</span><button onClick={onClose}><X size={14} /></button></div>
      <div className="confirm-body">
        {danger && <AlertTriangle size={34} color="#C42B1C" />}
        <p>{message}</p>
      </div>
      <div className="dialog-footer">
        <button onClick={onClose}>取消</button>
        <button className={danger ? "win-danger" : "win-primary"} onClick={() => { onConfirm(); onClose(); }}>{confirmLabel}</button>
      </div>
    </ModalShell>
  );
}

export function PropertiesDialog({
  entry, onClose, onApplied, onRenamed, onError,
}: {
  entry: FileEntry;
  onClose: () => void;
  onApplied: () => void;
  onRenamed?: (oldPath: string, newPath: string) => void;
  onError?: (message: string) => void;
}) {
  const [tab, setTab] = useState<"general" | "details" | "permissions">("general");
  const [name, setName] = useState(entry.name);
  const [hidden, setHidden] = useState(entry.isHidden);
  const [readonly, setReadonly] = useState(!entry.permissions.slice(0, 3).includes("w"));
  const [stat, setStat] = useState<RecursiveStat | null>(null);

  useEffect(() => {
    let disposed = false;
    const scan = () => api.recursiveStat(entry.path).then((s) => !disposed && setStat(s)).catch(() => !disposed && setStat(null));
    void scan();
    const timer = window.setInterval(scan, 900);
    return () => { disposed = true; window.clearInterval(timer); };
  }, [entry.path]);

  const apply = async () => {
    let activePath = entry.path;
    let final = name.trim();
    if (!final) {
      onError?.("名称不能为空");
      return;
    }
    const ext = entry.extension;
    if (ext && !final.includes(".")) final = `${final}.${ext}`;
    if (final !== entry.name) {
      try {
        const updated = await api.renameItem(activePath, final);
        activePath = updated.path;
        onRenamed?.(entry.path, updated.path);
      } catch (e) {
        onError?.(String(e));
        return;
      }
    }
    if (hidden !== entry.isHidden) await api.setHidden(activePath, hidden).catch((e) => onError?.(String(e)));
    if (readonly !== !entry.permissions.slice(0, 3).includes("w")) await api.setReadonly(activePath, readonly).catch((e) => onError?.(String(e)));
    onApplied();
    onClose();
  };

  return (
    <ModalShell width={380} height={480} onClose={onClose}>
      <div className="dialog-head"><span>{entry.name} 属性</span><button onClick={onClose}><X size={14} /></button></div>
      <div className="prop-tabs">
        <button className={tab === "general" ? "active" : ""} onClick={() => setTab("general")}>常规</button>
        <button className={tab === "details" ? "active" : ""} onClick={() => setTab("details")}>详细信息</button>
        <button className={tab === "permissions" ? "active" : ""} onClick={() => setTab("permissions")}>权限</button>
      </div>
      <div className="prop-body">
        {tab === "general" && (
          <>
            <div className="prop-name"><FileIcon entry={entry} size={32} /><input value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="prop-line" />
            <div className="prop-grid">
              <span>类型:</span><span>{entry.kind}</span>
              <span>位置:</span><span title={entry.parent}>{entry.parent}</span>
              <span>大小:</span><span>{stat ? `${stat.sizeText} (${stat.size.toLocaleString()} 字节)` : "正在计算…"}</span>
              {entry.isDir && stat && <><span>包含:</span><span>{stat.files} 个文件, {stat.folders} 个文件夹</span></>}
            </div>
            <div className="prop-line" />
            <div className="prop-grid">
              <span>创建时间:</span><span>{entry.created}</span>
              <span>修改时间:</span><span>{entry.modified}</span>
              <span>访问时间:</span><span>{entry.accessed}</span>
            </div>
            <div className="prop-line" />
            <div className="prop-attrs">
              <span>属性:</span>
              <label><input type="checkbox" checked={readonly} onChange={(e) => setReadonly(e.target.checked)} />只读</label>
              <label><input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} />隐藏</label>
            </div>
          </>
        )}
        {tab === "details" && (
          <div className="prop-grid spaced">
            <span>文件类型:</span><span>{entry.kind}</span>
            <span>扩展名:</span><span>{entry.extension || "—"}</span>
            <span>大小:</span><span>{entry.sizeText || "—"}</span>
            <span>占用空间:</span><span>{entry.sizeText || "—"}</span>
            <span>创建日期:</span><span>{entry.created}</span>
            <span>修改日期:</span><span>{entry.modified}</span>
            <span>访问日期:</span><span>{entry.accessed}</span>
            <span>完整路径:</span><span>{entry.path}</span>
          </div>
        )}
        {tab === "permissions" && (
          <div className="perm-panel">
            <div className="perm-title">UNIX 权限</div>
            <code>{entry.permissions}</code>
            <div className="perm-grid">
              <div><b>所有者</b><span>{entry.permissions[0] === "r" ? "读取" : "—"} · {entry.permissions[1] === "w" ? "写入" : "—"} · {entry.permissions[2] === "x" ? "执行" : "—"}</span></div>
              <div><b>组</b><span>{entry.permissions[3] === "r" ? "读取" : "—"} · {entry.permissions[4] === "w" ? "写入" : "—"} · {entry.permissions[5] === "x" ? "执行" : "—"}</span></div>
              <div><b>其他</b><span>{entry.permissions[6] === "r" ? "读取" : "—"} · {entry.permissions[7] === "w" ? "写入" : "—"} · {entry.permissions[8] === "x" ? "执行" : "—"}</span></div>
            </div>
          </div>
        )}
      </div>
      <div className="dialog-footer">
        <button className="win-primary" onClick={() => void apply()}>确定</button>
        <button onClick={onClose}>取消</button>
        <button onClick={() => void apply()}>应用</button>
      </div>
    </ModalShell>
  );
}

export function ProgressDialog({
  progress, collapsed, onToggleCollapsed, onPause, onCancel, onClose, done,
}: {
  progress: TransferProgress; collapsed: boolean; onToggleCollapsed: () => void;
  onPause: () => void; onCancel: () => void; onClose: () => void; done: boolean;
}) {
  const graph = useMemo(() => {
    const values = progress.history.length > 0 ? progress.history : [0];
    const max = Math.max(...values, 1);
    const points = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * 300},${44 - (v / max) * 40}`).join(" ");
    return points;
  }, [progress.history]);

  return (
    <div className="progress-window">
      <div className="dialog-head"><span>{progress.operation === "copy" ? "正在复制" : progress.operation === "move" ? "正在移动" : progress.operation === "trash" ? "正在删除" : "正在压缩"}</span><button onClick={done ? onClose : onCancel}><X size={14} /></button></div>
      <div className="progress-body">
        <div className="progress-title"><strong>{done ? "已完成" : `${progress.percent.toFixed(0)}%`}</strong><div className="progress-actions">
          <button title={progress.phase === "已暂停" ? "继续" : "暂停"} disabled={done} onClick={onPause}>{progress.phase === "已暂停" ? "▶" : "❚❚"}</button>
          <button title="取消" disabled={done} onClick={onCancel}>✕</button>
        </div></div>
        <div className="win-progress"><span style={{ width: `${progress.percent}%` }} /></div>
        <button className="detail-toggle" onClick={onToggleCollapsed}>{collapsed ? <ChevronDown size={13} /> : <ChevronRight size={13} />}详细信息</button>
        {!collapsed && (
          <div className="progress-details">
            <div><span>名称:</span><span title={progress.currentFile}>{progress.currentFile || "—"}</span></div>
            <div><span>时间剩余:</span><span>{formatEta(progress.eta)}</span></div>
            <div><span>剩余项目:</span><span>{Math.max(0, progress.filesTotal - progress.filesDone)} 个 · {formatBytes(Math.max(0, progress.bytesTotal - progress.bytesDone))}</span></div>
            <div><span>传输速度:</span><span>{formatSpeed(progress.speed)}</span></div>
            <svg className="speed-graph" viewBox="0 0 300 48" preserveAspectRatio="none"><polyline points={graph} fill="none" stroke="#06B025" strokeWidth="1.5" /></svg>
          </div>
        )}
      </div>
    </div>
  );
}

export function ConflictDialog({
  conflicts, onResolve, onClose,
}: {
  conflicts: ConflictInfo[]; onResolve: (strategy: string, decisions: Record<string, string>) => void; onClose: () => void;
}) {
  const [perFile, setPerFile] = useState(false);
  const [decisions, setDecisions] = useState<Record<string, string>>(() => Object.fromEntries(conflicts.map((c) => [c.source, "source"])));
  return (
    <ModalShell width={520} height={perFile ? 540 : 300} onClose={onClose}>
      <div className="dialog-head"><span>替换或跳过文件</span><button onClick={onClose}><X size={14} /></button></div>
      <div className="conflict-body">
        <p>目标包含 {conflicts.length} 个同名文件。</p>
        {!perFile ? (
          <div className="conflict-cards">
            <button onClick={() => onResolve("replace", {})}><FileIcon entry={{ name: "replace", extension: "", isDir: false, path: "", parent: "", isHidden: false, isSymlink: false, size: 0, sizeText: "", created: "", modified: "", accessed: "", kind: "", permissions: "" }} size={30} /><span>替换目标中的文件</span></button>
            <button onClick={() => onResolve("skip", {})}><FileIcon entry={{ name: "skip", extension: "zip", isDir: false, path: "", parent: "", isHidden: false, isSymlink: false, size: 0, sizeText: "", created: "", modified: "", accessed: "", kind: "", permissions: "" }} size={30} /><span>跳过这些文件</span></button>
            <button onClick={() => setPerFile(true)}><FileQuestion size={30} color="#0067C0" /><span>让我决定每个文件</span></button>
          </div>
        ) : (
          <div className="conflict-list">
            {conflicts.map((c) => (
              <div className="conflict-row" key={c.source}>
                <div className="conflict-side"><b>源</b><span>{c.name}</span><span>{formatBytes(c.sourceSize)}</span><span>{c.sourceModified}</span></div>
                <div className="conflict-side"><b>目标</b><span>{c.name}</span><span>{formatBytes(c.targetSize)}</span><span>{c.targetModified}</span></div>
                <div className="conflict-choice">
                  <label><input type="radio" name={`c-${c.source}`} checked={decisions[c.source] === "source"} onChange={() => setDecisions((d) => ({ ...d, [c.source]: "source" }))} />保留源</label>
                  <label><input type="radio" name={`c-${c.source}`} checked={decisions[c.source] === "target"} onChange={() => setDecisions((d) => ({ ...d, [c.source]: "target" }))} />保留目标</label>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="dialog-footer">
        {perFile && <button className="win-primary" onClick={() => onResolve("perFile", decisions)}>应用选择</button>}
        <button onClick={onClose}>取消</button>
      </div>
    </ModalShell>
  );
}

export function PreviewOverlay({ entry, onClose }: { entry: FileEntry; onClose: () => void }) {
  const [thumb, setThumb] = useState("");
  const [text, setText] = useState("");
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    api.getThumbnail(entry.path, 512).then(setThumb).catch(() => setThumb(""));
    api.readTextPreview(entry.path, 40).then(setText).catch(() => setText(""));
    return () => window.removeEventListener("keydown", esc);
  }, [entry, onClose]);
  const ext = entry.extension;
  const media = ["mp3", "wav", "m4a", "flac", "mp4", "mov", "avi", "mkv"].includes(ext);
  return (
    <div className="preview-overlay" onClick={onClose}>
      <div className="preview-card" onClick={(e) => e.stopPropagation()}>
        <div className="preview-head"><span>{entry.name}</span><button onClick={onClose}><X size={16} /></button></div>
        <div className="preview-content">
          {thumb ? <img src={thumb} alt={entry.name} /> : media ? (ext === "mp3" || ext === "wav" || ext === "m4a" || ext === "flac" ? <audio controls src={convertFileSrc(entry.path)} /> : <video controls src={convertFileSrc(entry.path)} />) : text ? <pre>{text}</pre> : <FileIcon entry={entry} size={160} />}
        </div>
      </div>
    </div>
  );
}

export function SettingsDialog({
  themeMode, onTheme, showHidden, onHidden, locale, onLocale, onClose,
}: {
  themeMode: ThemeMode;
  onTheme: (m: ThemeMode) => void;
  showHidden: boolean;
  onHidden: (v: boolean) => void;
  locale: Locale;
  onLocale: (value: Locale) => void;
  onClose: () => void;
}) {
  return (
    <ModalShell width={400} onClose={onClose}>
      <div className="dialog-head"><span>文件夹选项</span><button onClick={onClose}><X size={14} /></button></div>
      <div className="settings-body">
        <div className="setting-row"><span>主题</span><div className="segmented">{(["system", "light", "dark"] as ThemeMode[]).map((m) => <button key={m} className={themeMode === m ? "active" : ""} onClick={() => onTheme(m)}>{m === "system" ? "跟随系统" : m === "light" ? "浅色" : "深色"}</button>)}</div></div>
        <div className="setting-row"><span>语言</span><div className="segmented">{(["zh", "en"] as Locale[]).map((item) => <button key={item} className={locale === item ? "active" : ""} onClick={() => onLocale(item)}>{item === "zh" ? "简体中文" : "English"}</button>)}</div></div>
        <label className="setting-row"><span>显示隐藏的文件（点开头 / .DS_Store / .git）</span><input type="checkbox" checked={showHidden} onChange={(e) => onHidden(e.target.checked)} /></label>
      </div>
      <div className="dialog-footer"><button className="win-primary" onClick={onClose}>确定</button></div>
    </ModalShell>
  );
}

export function OpenWithDialog({ path, apps, onPick, onClose }: { path: string; apps: string[]; onPick: (app: string) => void; onClose: () => void }) {
  return (
    <ModalShell width={380} onClose={onClose}>
      <div className="dialog-head"><span>打开方式</span><button onClick={onClose}><X size={14} /></button></div>
      <div className="openwith-body">{apps.map((app) => <button key={app} onClick={() => { onPick(app); onClose(); }}><Check size={14} />{app}</button>)}</div>
      <div className="dialog-footer"><button onClick={onClose}>取消</button></div>
    </ModalShell>
  );
}

export function ChooseTargetDialog({
  operation, paths, home, onPick, onClose,
}: {
  operation: "copy" | "move"; paths: string[]; home: string;
  onPick: (target: string) => void; onClose: () => void;
}) {
  const [target, setTarget] = useState(home);
  const suggestions = [home, `${home}/Desktop`, `${home}/Documents`, `${home}/Downloads`].filter((p, i, all) => all.indexOf(p) === i);
  return (
    <ModalShell width={440} onClose={onClose}>
      <div className="dialog-head"><span>{operation === "copy" ? "复制项目" : "移动项目"}</span><button onClick={onClose}><X size={14} /></button></div>
      <div className="choose-target-body">
        <p>{operation === "copy" ? "选择要将项目复制到的文件夹：" : "选择要将项目移动到的文件夹："}</p>
        <input value={target} onChange={(e) => setTarget(e.target.value)} autoFocus />
        <div className="choose-target-suggestions">
          {suggestions.map((path) => (
            <button key={path} onClick={() => setTarget(path)}><Check size={13} />{path}</button>
          ))}
        </div>
        <span className="choose-target-count">已选择 {paths.length} 个项目</span>
      </div>
      <div className="dialog-footer">
        <button className="win-primary" disabled={!target.trim()} onClick={() => onPick(target.trim())}>{operation === "copy" ? "复制" : "移动"}</button>
        <button onClick={onClose}>取消</button>
      </div>
    </ModalShell>
  );
}

export function ShortcutDialog({ path, onSubmit, onClose }: { path: string; onSubmit: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState(`${path.split("/").pop() || "快捷方式"}.webloc`);
  return (
    <ModalShell width={400} onClose={onClose}>
      <div className="dialog-head"><span>创建快捷方式</span><button onClick={onClose}><X size={14} /></button></div>
      <div className="shortcut-body"><label>名称:<input value={name} onChange={(e) => setName(e.target.value)} autoFocus /></label><p>位置：{path}</p></div>
      <div className="dialog-footer"><button className="win-primary" onClick={() => { onSubmit(name); onClose(); }}>确定</button><button onClick={onClose}>取消</button></div>
    </ModalShell>
  );
}
