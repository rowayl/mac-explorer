import { useEffect, useRef, useState, type ReactNode } from "react";
import type { ContextMenuState, MenuItem } from "../types";

function Row({ item, onClose }: { item: MenuItem; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [sub, setSub] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!item.submenu) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setSub(null);
    };
    window.addEventListener("mousemove", close);
    return () => window.removeEventListener("mousemove", close);
  }, [item.submenu]);

  if (item.divider) return <div className="menu-divider" />;

  const openSub = () => {
    if (!item.submenu || item.disabled) return;
    const rect = ref.current?.getBoundingClientRect();
    if (rect) setSub({ x: rect.right - 4, y: rect.top - 4 });
  };

  return (
    <div
      ref={ref}
      className={`menu-row${item.disabled ? " disabled" : ""}${item.danger ? " danger" : ""}`}
      onMouseEnter={openSub}
      onClick={() => {
        if (item.disabled || item.submenu) return;
        item.onClick?.();
        onClose();
      }}
    >
      <span className="menu-icon">{item.icon ?? <span className="menu-icon-empty" />}</span>
      <span className="menu-label">{item.label}</span>
      {item.shortcut && <span className="menu-shortcut">{item.shortcut}</span>}
      {item.checked !== undefined && <span className="menu-check">{item.checked ? "✓" : ""}</span>}
      {item.radio && <span className="menu-radio">{item.checked ? "●" : ""}</span>}
      {item.submenu && <span className="menu-sub-arrow">›</span>}
      {sub && item.submenu && (
        <div className="context-menu submenu" style={{ left: sub.x, top: sub.y }}>
          <MenuList items={item.submenu} onClose={onClose} />
        </div>
      )}
    </div>
  );
}

export function MenuList({ items, onClose }: { items: MenuItem[]; onClose: () => void }) {
  return (
    <div className="menu-list">
      {items.map((item, i) => (
        <Row key={`${item.id}-${i}`} item={item} onClose={onClose} />
      ))}
    </div>
  );
}

export function ContextMenu({
  state,
  onClose,
}: {
  state: ContextMenuState | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!state) return;
    const close = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest(".context-menu")) onClose();
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", esc);
    };
  }, [state, onClose]);

  if (!state) return null;
  const width = 248;
  const x = Math.min(state.x, window.innerWidth - width - 8);
  const y = Math.max(8, Math.min(state.y, window.innerHeight - 560));
  return (
    <div className="context-menu" style={{ left: x, top: y }} onContextMenu={(e) => e.preventDefault()}>
      {state.quick && state.quick.length > 0 && (
        <>
          <div className="context-quick">
            {state.quick.map((q) => (
              <button
                key={q.id}
                className="context-quick-btn"
                title={q.label}
                disabled={q.disabled}
                onClick={() => {
                  q.onClick?.();
                  onClose();
                }}
              >
                {q.icon}
                <span>{q.label}</span>
              </button>
            ))}
          </div>
          <div className="menu-divider" />
        </>
      )}
      <MenuList items={state.items} onClose={onClose} />
    </div>
  );
}

export function Dropdown({
  trigger,
  items,
  disabled,
  align = "left",
  className = "",
}: {
  trigger: ReactNode;
  items: MenuItem[];
  disabled?: boolean;
  align?: "left" | "right";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", close);
    return () => window.removeEventListener("mousedown", close);
  }, [open]);
  return (
    <div className={`dropdown ${className}`} ref={ref}>
      <button
        className="dropdown-trigger"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
      >
        {trigger}
      </button>
      {open && (
        <div className={`context-menu dropdown-menu ${align}`}>
          <MenuList items={items} onClose={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}
