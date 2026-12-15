import { useEffect } from "react";

export type Locale = "zh" | "en";

const KEY = "win11exp:locale";
let locale: Locale = localStorage.getItem(KEY) === "en" ? "en" : "zh";

export const getLocale = () => locale;

export function setLocale(next: Locale) {
  locale = next;
  localStorage.setItem(KEY, next);
  document.documentElement.lang = next === "en" ? "en" : "zh-CN";
}
document.documentElement.lang = locale === "en" ? "en" : "zh-CN";

const dictionary: Record<string, string> = {
  "文件资源管理器": "File Explorer",
  "此电脑": "This PC",
  "主文件夹": "Home",
  "桌面": "Desktop",
  "下载": "Downloads",
  "文档": "Documents",
  "图片": "Pictures",
  "音乐": "Music",
  "视频": "Videos",
  "快速访问": "Quick access",
  "废纸篓": "Trash",
  "本地磁盘": "Local disk",
  "没有最近访问的位置": "No recent locations",
  "最近的访问位置": "Recent locations",

  "打开": "Open",
  "在新标签页中打开": "Open in new tab",
  "在新窗口中打开": "Open in new window",
  "编辑": "Edit",
  "打开方式": "Open with",
  "打开方式...": "Open with...",
  "在终端中打开": "Open in Terminal",
  "剪切": "Cut",
  "复制": "Copy",
  "粘贴": "Paste",
  "重命名": "Rename",
  "创建副本": "Duplicate",
  "创建快捷方式": "Create shortcut",
  "固定到快速访问": "Pin to Quick access",
  "从快速访问取消固定": "Unpin from Quick access",
  "分享": "Share",
  "隔空投送": "AirDrop",
  "邮件": "Mail",
  "信息": "Messages",
  "备忘录": "Notes",
  "复制链接": "Copy link",
  "更多": "More",
  "所选项目": "selected item",
  "通过": "Share via",
  "压缩为 ZIP 文件": "Compress to ZIP file",
  "复制到...": "Copy to...",
  "移动到...": "Move to...",
  "复制文件地址": "Copy file path",
  "复制地址": "Copy path",
  "在访达中显示": "Reveal in Finder",
  "访达": "Finder",
  "删除": "Delete",
  "永久删除": "Delete permanently",
  "属性": "Properties",
  "撤销": "Undo",
  "重做": "Redo",
  "查看": "View",
  "排序": "Sort",
  "排序方式": "Sort by",
  "递增（升序）": "Ascending",
  "递减（降序）": "Descending",
  "全部选择": "Select all",
  "取消选择": "Deselect all",
  "取消全选": "Deselect all",
  "反向选择": "Invert selection",
  "详细信息": "Details",
  "刷新": "Refresh",
  "新建": "New",
  "文件夹": "Folder",
  "快捷方式": "Shortcut",
  "文本文档": "Text document",
  "Markdown 文档": "Markdown document",
  "ZIP 压缩文件夹": "ZIP compressed folder",
  "文件夹选项...": "Folder Options...",
  "文件夹选项": "Folder Options",
  "弹出": "Eject",
  "清空废纸篓": "Empty Trash",
  "清空": "Empty",

  "名称": "Name",
  "修改日期": "Date modified",
  "类型": "Type",
  "大小": "Size",
  "创建时间": "Date created",
  "访问时间": "Date accessed",
  "位置": "Location",
  "超大图标": "Extra large icons",
  "大图标": "Large icons",
  "中等图标": "Medium icons",
  "小图标": "Small icons",
  "列表": "List",
  "平铺": "Tiles",
  "内容": "Content",
  "升序": "Ascending",
  "降序": "Descending",
  "加载中...": "Loading...",
  "此文件夹为空": "This folder is empty",
  "没有匹配的项目": "No matching items",
  "没有项目": "No items",
  "驱动器": "Drive",
  "项目": "item",

  "搜索": "Search",
  "后退": "Back",
  "前进": "Forward",
  "返回上级": "Up one level",
  "地址栏": "Address bar",
  "选择地址路径": "Select address path",
  "新建标签页 (Ctrl+T)": "New tab (Ctrl+T)",
  "关闭标签页": "Close tab",
  "最小化": "Minimize",
  "最大化": "Maximize",
  "向下还原": "Restore down",
  "关闭": "Close",
  "确定": "OK",
  "取消": "Cancel",
  "应用": "Apply",

  "主题": "Theme",
  "跟随系统": "System",
  "浅色": "Light",
  "深色": "Dark",
  "语言": "Language",
  "简体中文": "简体中文",
  "English": "English",
  "显示隐藏的文件（点开头 / .DS_Store / .git）": "Show hidden files (dotfiles / .DS_Store / .git)",
  "显示隐藏的项目": "Show hidden items",

  "常规": "General",
  "权限": "Permissions",
  "只读": "Read-only",
  "隐藏": "Hidden",
  "压缩": "Compress",
  "正在压缩": "Compressing",
  "压缩完成": "Compression complete",
  "已完成": "Completed",
  "完成": "Done",
  "失败": "Failed",
  "已暂停": "Paused",
  "运行中": "Running",
  "正在计算": "Calculating",
  "时间剩余:": "Time remaining:",
  "剩余时间:": "Time remaining:",
  "剩余时间：": "Time remaining:",
  "时间剩余：": "Time remaining:",
  "剩余项目:": "Items remaining:",
  "剩余项目：": "Items remaining:",
  "名称:": "Name:",
  "名称：": "Name:",
  "复制到": "Copy to",
  "移动到": "Move to",
  "复制项目": "Copy items",
  "移动项目": "Move items",
  "选择要将项目复制到的文件夹：": "Choose the folder to copy items to:",
  "选择要将项目移动到的文件夹：": "Choose the folder to move items to:",
  "已选择": "Selected",
  "冲突": "Conflict",
  "替换": "Replace",
  "跳过": "Skip",
  "全部替换": "Replace all",
  "全部跳过": "Skip all",
  "应用到此项目": "Apply to this item",
  "继续": "Continue",
  "停止": "Stop",
  "正在复制": "Copying",
  "正在移动": "Moving",
  "正在删除": "Deleting",
  "此操作无法撤销。": "This operation cannot be undone.",
  "确定要永久删除": "Permanently delete",
  "无法读取文件": "Unable to read file",
  "无法访问": "Unable to access",
  "无法写入剪贴板": "Unable to write to clipboard",
  "文件操作": "File operation",
  "新建项目": "New item",
  "打开失败": "Failed to open",
  "新窗口": "New window",
  "创建错误": "Creation error",
  "拖出文件": "Drag out files",
  "没有可用的鼠标事件，请按住文件后再拖出": "No mouse event available. Hold the file, then drag again.",
  "无法定位主目录": "Unable to locate home directory",
  "该项目已存在": "This item already exists",
  "名称无效": "Invalid name",
  "名称不能为空": "Name cannot be empty",
  "找不到当前窗口": "Current window not found",
  "无法读取原生窗口": "Unable to read native window",
  "无法读取窗口内容视图": "Unable to read window content view",
  "无法获取主线程": "Unable to access the main thread",
  "更多选项": "More options",
  "详细信息窗格": "Details pane",
  "显示/隐藏详细信息窗格": "Toggle details pane",
  "选择所有": "Select all",
  "反选": "Invert selection",
  "全部取消选择": "Deselect all",
  "反选项目": "Invert selection",
  "显示隐藏项目": "Show hidden items",
  "隐藏项目": "Hidden items",
  "排序方向": "Sort direction",
  "更改视图": "Change view",
  "新建文件夹": "New folder",
  "新建文本文档": "New text document",
  "新建 Markdown": "New Markdown",
  "新建压缩文件夹": "New compressed folder",
  "JSON 文件": "JSON file",
  "Shell 脚本": "Shell script",
  "PROFILE 文件": "PROFILE file",
  "压缩包(zipped)文件夹": "ZIP compressed folder",
  "网络数据包捕获文件": "Network packet capture",
  "电子表格": "Spreadsheet",
  "应用程序": "Application",
  "文本": "Text",
  "图像": "Image",
  "音频": "Audio",
  "视频文件": "Video",
  "文件": "File",
};

const reverseDictionary: Record<string, string> = Object.fromEntries(
  Object.entries(dictionary).map(([zh, en]) => [en, zh])
);

function translateValue(value: string): string {
  if (locale === "en") {
    let out = dictionary[value] ?? value;
    if (out === value) {
      out = out
        .replace(/(\d+)\s*个项目/g, "$1 items")
        .replace(/(\d+)\s*个固定位置/g, "$1 pinned locations")
        .replace(/选中\s*(\d+)\s*项/g, "$1 selected")
        .replace(/^搜索\s+/, "Search ")
        .replace(/^撤销\s+/, "Undo ")
        .replace(/^重做\s+/, "Redo ")
        .replace(/剩余时间：/g, "Time remaining: ")
        .replace(/剩余项目：/g, "Items remaining: ")
        .replace(/名称：/g, "Name: ");
    }
    return out;
  }
  let out = reverseDictionary[value] ?? value;
  if (out === value) {
    out = out
      .replace(/^(\d+)\s+items$/, "$1 个项目")
      .replace(/^(\d+)\s+selected$/, "选中 $1 项")
      .replace(/^([A-Z0-9_]+)\s+file$/, "$1 文件")
      .replace(/^Search\s+/, "搜索 ")
      .replace(/^Undo\s+/, "撤销 ")
      .replace(/^Redo\s+/, "重做 ")
      .replace(/^Time remaining:\s*/, "剩余时间：")
      .replace(/^Items remaining:\s*/, "剩余项目：")
      .replace(/^Name:\s*/, "名称：");
  }
  return out;
}

export function I18nObserver() {
  useEffect(() => {
    let applying = false;
    const attrs = ["title", "placeholder", "aria-label"];
    const apply = () => {
      if (applying) return;
      applying = true;
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let node: Node | null;
      while ((node = walker.nextNode())) {
        if (node.parentElement?.closest(".item-name, .tab-title")) continue;
        const raw = node.nodeValue;
        if (!raw || !raw.trim()) continue;
        const next = translateValue(raw);
        if (next !== raw) node.nodeValue = next;
      }
      document.querySelectorAll<HTMLElement>("[title],[placeholder],[aria-label]").forEach((el) => {
        if (el.closest(".item-name, .tab-title")) return;
        for (const name of attrs) {
          const raw = el.getAttribute(name);
          if (raw) {
            const next = translateValue(raw);
            if (next !== raw) el.setAttribute(name, next);
          }
        }
      });
      applying = false;
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: attrs,
    });
    return () => observer.disconnect();
  }, []);
  return null;
}
