import { useEffect, useRef, type ReactNode } from "react";
import { FileText, Link2, Mail, MessageCircle, MoreHorizontal, Radio, X } from "lucide-react";

export type ShareAction = "airdrop" | "mail" | "messages" | "notes" | "copy" | "more";

const targets: { id: ShareAction; label: string; icon: ReactNode; className: string }[] = [
  { id: "airdrop", label: "隔空投送", icon: <Radio size={22} />, className: "airdrop" },
  { id: "mail", label: "邮件", icon: <Mail size={22} />, className: "mail" },
  { id: "messages", label: "信息", icon: <MessageCircle size={22} />, className: "messages" },
  { id: "notes", label: "备忘录", icon: <FileText size={22} />, className: "notes" },
  { id: "copy", label: "复制链接", icon: <Link2 size={22} />, className: "copy" },
  { id: "more", label: "更多", icon: <MoreHorizontal size={22} />, className: "more" },
];

export function ShareMenu({
  x,
  y,
  count,
  onAction,
  onClose,
}: {
  x: number;
  y: number;
  count: number;
  onAction: (action: ShareAction) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", esc);
    };
  }, [onClose]);

  const left = Math.max(12, Math.min(x - 150, window.innerWidth - 324));
  const top = Math.max(12, Math.min(y - 24, window.innerHeight - 250));

  return (
    <div className="share-popover" ref={ref} style={{ left, top }}>
      <div className="share-head">
        <span>分享 {count} 个项目</span>
        <button onClick={onClose} title="关闭"><X size={13} /></button>
      </div>
      <div className="share-grid">
        {targets.map((target) => (
          <button key={target.id} className="share-target" onClick={() => onAction(target.id)}>
            <span className={`share-target-icon ${target.className}`}>{target.icon}</span>
            <span>{target.label}</span>
          </button>
        ))}
      </div>
      <div className="share-foot">通过“{count > 1 ? `${count} 个项目` : "所选项目"}”分享</div>
    </div>
  );
}
