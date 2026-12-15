import type { FileEntry, SortDirection, SortKey } from "./types";

export const THIS_PC = "this-pc";
export const TRASH = "~/.Trash";

export function basename(path: string, _home?: string): string {
  if (path === "/" || path === THIS_PC) return path === THIS_PC ? "此电脑" : "Macintosh HD";
  const clean = path.replace(/\/+$/, "");
  return clean.split("/").pop() || clean;
}

export function parentPath(path: string, home: string): string {
  if (path === THIS_PC || path === "/" || path === TRASH) return THIS_PC;
  const clean = path.replace(/\/+$/, "");
  const idx = clean.lastIndexOf("/");
  if (idx <= 0) return "/";
  return clean.slice(0, idx);
}

export function resolvePath(path: string, home: string): string {
  if (path === TRASH) return `${home}/.Trash`;
  if (path === "~") return home;
  if (path.startsWith("~/")) return `${home}/${path.slice(2)}`;
  return path;
}

export function joinPath(parent: string, name: string): string {
  if (parent === THIS_PC) return name.startsWith("/") ? name : `/${name}`;
  if (parent === "/") return `/${name}`;
  return `${parent.replace(/\/+$/, "")}/${name}`;
}

export function breadcrumbs(path: string, home: string): { label: string; path: string }[] {
  if (path === THIS_PC) return [{ label: "此电脑", path: THIS_PC }];
  if (path === TRASH) {
    return [
      { label: "此电脑", path: THIS_PC },
      { label: "废纸篓", path: TRASH },
    ];
  }
  const parts = path.split("/").filter(Boolean);
  const out: { label: string; path: string }[] = [{ label: "此电脑", path: THIS_PC }];
  if (parts[0] !== "Volumes") out.push({ label: "Macintosh HD", path: "/" });
  let current = "";
  for (const part of parts) {
    current += `/${part}`;
    if (current === "/Volumes") continue;
    let label = part;
    if (current === "/Users") label = "用户";
    else if (current === home) label = home.split("/").pop() || part;
    else if (current === "/System/Volumes/Data") label = "Macintosh HD";
    out.push({ label, path: current });
  }
  return out;
}

export function displayName(path: string, home: string): string {
  const crumbs = breadcrumbs(path, home);
  return crumbs[crumbs.length - 1]?.label || "此电脑";
}

export function wildcardMatch(pattern: string, text: string): boolean {
  const p = pattern.toLocaleLowerCase();
  const t = text.toLocaleLowerCase();
  let regex = "^";
  for (const ch of p) {
    if (ch === "*") regex += ".*";
    else if (ch === "?") regex += ".";
    else regex += ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  regex += "$";
  try {
    return new RegExp(regex).test(t);
  } catch {
    return t.includes(p);
  }
}

export function matchesQuery(entry: FileEntry, query: string): boolean {
  if (!query.trim()) return true;
  return query
    .split(/\s+/)
    .filter(Boolean)
    .every((token) => wildcardMatch(token, entry.name) || wildcardMatch(`*${token}*`, entry.kind));
}

export function sortEntries(
  entries: FileEntry[],
  key: SortKey,
  direction: SortDirection,
  foldersFirst: boolean
): FileEntry[] {
  const sign = direction === "asc" ? 1 : -1;
  return [...entries].sort((a, b) => {
    if (foldersFirst && a.isDir !== b.isDir) return a.isDir ? -1 : 1;
    let result = 0;
    switch (key) {
      case "name":
        result = a.name.localeCompare(b.name, "zh-CN", { numeric: true, sensitivity: "base" });
        break;
      case "size":
        result = a.size - b.size;
        break;
      case "kind":
        result = a.kind.localeCompare(b.kind, "zh-CN");
        break;
      case "created":
        result = a.created.localeCompare(b.created);
        break;
      case "modified":
        result = a.modified.localeCompare(b.modified);
        break;
    }
    return result * sign;
  });
}

export function formatBytes(value: number): string {
  if (value <= 0) return "0 KB";
  if (value < 1024) return `${value} 字节`;
  if (value < 1024 ** 2) return `${Math.round(value / 1024)} KB`;
  if (value < 1024 ** 3) return `${(value / 1024 ** 2).toFixed(1)} MB`;
  return `${(value / 1024 ** 3).toFixed(2)} GB`;
}

export function formatSpeed(bytesPerSecond: number): string {
  if (!Number.isFinite(bytesPerSecond) || bytesPerSecond <= 0) return "0 MB/s";
  if (bytesPerSecond < 1024 ** 2) return `${(bytesPerSecond / 1024).toFixed(0)} KB/s`;
  return `${(bytesPerSecond / 1024 ** 2).toFixed(1)} MB/s`;
}

export function formatEta(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "剩余时间：正在计算";
  const s = Math.ceil(seconds);
  if (s < 60) return `剩余时间：${s} 秒`;
  if (s < 3600) return `剩余时间：${Math.floor(s / 60)} 分 ${s % 60} 秒`;
  return `剩余时间：${Math.floor(s / 3600)} 小时 ${Math.floor((s % 3600) / 60)} 分`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function fileExtension(name: string): string {
  const i = name.lastIndexOf(".");
  return i > 0 ? name.slice(i + 1).toLowerCase() : "";
}

export function isEditableName(name: string): string {
  const i = name.lastIndexOf(".");
  return i > 0 ? name.slice(0, i) : name;
}

export function makeId(prefix = "id"): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
