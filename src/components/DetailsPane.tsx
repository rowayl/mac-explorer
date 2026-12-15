import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { api } from "../api";
import type { FileEntry } from "../types";
import { formatBytes } from "../utils";
import { FileIcon } from "../icons";

const textExts = new Set(["txt", "md", "py", "rs", "js", "jsx", "ts", "tsx", "json", "html", "htm", "css", "scss", "yml", "yaml", "sh", "log", "xml", "plist"]);
const imageExts = new Set(["png", "jpg", "jpeg", "gif", "bmp", "webp", "heic", "svg", "ico"]);
const audioExts = new Set(["mp3", "wav", "m4a", "flac", "aac", "aiff"]);
const videoExts = new Set(["mp4", "mov", "avi", "mkv", "m4v"]);

function highlight(text: string): string {
  const escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return escaped.replace(
    /("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\b(?:const|let|var|function|return|if|else|for|while|import|from|export|class|def|use|pub|fn|async|await|true|false|null|None|self)\b|\b\d+(?:\.\d+)?\b|#[^\n]*|\/\/[^\n]*)/g,
    (match) => {
      if (match.startsWith('"') || match.startsWith("'")) return `<span style="color:#CE9178">${match}</span>`;
      if (match.startsWith("#") || match.startsWith("//")) return `<span style="color:#6A9955">${match}</span>`;
      if (/^\d/.test(match)) return `<span style="color:#B5CEA8">${match}</span>`;
      return `<span style="color:#C586C0">${match}</span>`;
    }
  );
}

export function DetailsPane({ entry, onClose }: { entry: FileEntry | null; onClose: () => void }) {
  const [thumb, setThumb] = useState("");
  const [preview, setPreview] = useState("");
  useEffect(() => {
    setThumb("");
    setPreview("");
    if (!entry) return;
    const ext = entry.extension;
    if (imageExts.has(ext) || ext === "pdf" || videoExts.has(ext)) {
      api.getThumbnail(entry.path, 256).then(setThumb).catch(() => setThumb(""));
    }
    if (textExts.has(ext)) {
      api.readTextPreview(entry.path, 30).then(setPreview).catch(() => setPreview(""));
    }
  }, [entry]);

  if (!entry) {
    return (
      <aside className="details-pane">
        <div className="details-pane-head"><span>详细信息</span><button onClick={onClose}><X size={14} /></button></div>
        <div className="details-empty">选择项目以查看信息</div>
      </aside>
    );
  }

  const rows: [string, string][] = [
    ["文件名", entry.name],
    ["文件类型", entry.kind],
    ["大小", entry.sizeText || "—"],
    ["创建日期", entry.created || "—"],
    ["修改日期", entry.modified || "—"],
    ["访问日期", entry.accessed || "—"],
    ["完整位置", entry.path],
    ["UNIX 权限", entry.permissions],
  ];

  return (
    <aside className="details-pane">
      <div className="details-pane-head"><span>详细信息</span><button onClick={onClose} title="关闭窗格"><X size={14} /></button></div>
      <div className="details-preview">
        {thumb ? (
          <img src={thumb} alt={entry.name} />
        ) : audioExts.has(entry.extension) ? (
          <div className="media-preview"><FileIcon entry={entry} size={64} /><audio controls src={convertFileSrc(entry.path)} /></div>
        ) : videoExts.has(entry.extension) ? (
          <div className="media-preview"><video controls src={convertFileSrc(entry.path)} /></div>
        ) : (
          <FileIcon entry={entry} size={72} />
        )}
      </div>
      {preview && (
        <details className="text-preview" open>
          <summary>文本预览（前 30 行）</summary>
          <pre dangerouslySetInnerHTML={{ __html: highlight(preview) }} />
        </details>
      )}
      <div className="details-list">
        {rows.map(([label, value]) => (
          <div className="detail-row" key={label}>
            <span className="detail-label">{label}</span>
            <span className="detail-value" title={value}>{label === "大小" && entry.size ? formatBytes(entry.size) : value}</span>
          </div>
        ))}
      </div>
    </aside>
  );
}
