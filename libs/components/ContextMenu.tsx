import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

export interface ContextMenuClickEvent {
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
}

export type ContextMenuItem =
  | {
      type: 'separator';
      key?: string;
    }
  | {
      type: 'header';
      key: string;
      label: string;
    }
  | {
      type: 'item';
      key: string;
      label: string;
      disabled?: boolean;
      danger?: boolean;
      children?: ContextMenuItem[];
    };

export interface ContextMenuState {
  x: number;
  y: number;
  items: ContextMenuItem[];
  onSelect: (key: string, ev: ContextMenuClickEvent) => void;
}

interface ContextMenuProps {
  menu: ContextMenuState | null;
  onClose: () => void;
}

export const ContextMenu: React.FC<ContextMenuProps> = ({ menu, onClose }) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number }>({ left: 0, top: 0 });
  const [openSubmenuKey, setOpenSubmenuKey] = useState<string | null>(null);

  useLayoutEffect(() => {
    if (!menu) return;
    setOpenSubmenuKey(null);
    let left = menu.x;
    let top = menu.y;
    const el = menuRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      if (left + rect.width > window.innerWidth - 8) {
        left = Math.max(8, window.innerWidth - rect.width - 8);
      }
      if (top + rect.height > window.innerHeight - 8) {
        top = Math.max(8, window.innerHeight - rect.height - 8);
      }
    }
    setPos({ left, top });
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    const handleMouseDown = (ev: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(ev.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        onClose();
      }
    };
    const handleBlur = () => onClose();

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('blur', handleBlur);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('blur', handleBlur);
    };
  }, [menu, onClose]);

  if (!menu) return null;

  const handleItemClick = (
    item: Extract<ContextMenuItem, { type: 'item' }>,
    ev: React.MouseEvent
  ) => {
    ev.preventDefault();
    ev.stopPropagation();
    if (item.disabled || (item.children && item.children.length > 0)) return;
    const clickInfo: ContextMenuClickEvent = {
      ctrlKey: ev.ctrlKey,
      metaKey: ev.metaKey,
      shiftKey: ev.shiftKey,
    };
    onClose();
    menu.onSelect(item.key, clickInfo);
  };

  return (
    <div
      ref={menuRef}
      role="menu"
      style={{ position: 'fixed', left: pos.left, top: pos.top, zIndex: 1000 }}
      className="min-w-[168px] rounded-lg border border-slate-200 bg-white p-1 text-[9pt] text-slate-700 shadow-lg shadow-slate-900/15 select-none"
      onContextMenu={(ev) => ev.preventDefault()}
    >
      {menu.items.map((item, idx) => {
        if (item.type === 'separator') {
          return (
            <div
              key={item.key ?? `sep-${idx}`}
              className="my-1 border-b border-slate-100"
            />
          );
        }
        if (item.type === 'header') {
          return (
            <div
              key={item.key}
              className="px-2.5 py-1 text-[8.5pt] font-semibold text-slate-900 select-text"
            >
              {item.label}
            </div>
          );
        }

        const hasSubmenu = Boolean(item.children && item.children.length > 0);
        const isSubOpen = openSubmenuKey === item.key;

        return (
          <div
            key={item.key}
            className="relative"
            onMouseEnter={() => setOpenSubmenuKey(hasSubmenu ? item.key : null)}
          >
            <button
              type="button"
              disabled={item.disabled}
              onClick={(ev) => handleItemClick(item, ev)}
              className={`flex w-full items-center justify-between gap-2 rounded-[5px] px-2.5 py-1 text-left transition-colors ${
                item.disabled
                  ? 'cursor-default text-slate-400'
                  : item.danger
                    ? 'cursor-pointer text-rose-600 hover:bg-rose-50 hover:text-rose-700'
                    : 'cursor-pointer text-slate-700 hover:bg-blue-50 hover:text-blue-700'
              }`}
            >
              <span className="truncate">{item.label}</span>
              {hasSubmenu && (
                <svg
                  className="h-3 w-3 shrink-0 text-slate-400"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.25"
                >
                  <path d="m9 18 6-6-6-6" />
                </svg>
              )}
            </button>

            {hasSubmenu && isSubOpen && item.children && (
              <SubmenuPanel
                items={item.children}
                parentMenuRef={menuRef}
                onSelect={(key, clickInfo) => {
                  onClose();
                  menu.onSelect(key, clickInfo);
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};

interface SubmenuPanelProps {
  items: ContextMenuItem[];
  parentMenuRef: React.RefObject<HTMLDivElement | null>;
  onSelect: (key: string, ev: ContextMenuClickEvent) => void;
}

const SubmenuPanel: React.FC<SubmenuPanelProps> = ({ items, parentMenuRef, onSelect }) => {
  const [flipLeft, setFlipLeft] = useState(false);

  useLayoutEffect(() => {
    const parent = parentMenuRef.current;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    if (rect.right + 180 > window.innerWidth) {
      setFlipLeft(true);
    } else {
      setFlipLeft(false);
    }
  }, [parentMenuRef]);

  return (
    <div
      role="menu"
      className={`absolute top-0 z-10 max-h-60 min-w-[160px] overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 text-[9pt] text-slate-700 shadow-lg shadow-slate-900/15 ${
        flipLeft ? 'right-full mr-1' : 'left-full ml-1'
      }`}
    >
      {items.map((sub, idx) => {
        if (sub.type === 'separator') {
          return <div key={sub.key ?? `sub-sep-${idx}`} className="my-1 border-b border-slate-100" />;
        }
        if (sub.type === 'header') {
          return (
            <div key={sub.key} className="px-2.5 py-1 text-[8.5pt] font-semibold text-slate-900">
              {sub.label}
            </div>
          );
        }
        return (
          <button
            key={sub.key}
            type="button"
            disabled={sub.disabled}
            onClick={(ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              if (sub.disabled) return;
              onSelect(sub.key, {
                ctrlKey: ev.ctrlKey,
                metaKey: ev.metaKey,
                shiftKey: ev.shiftKey,
              });
            }}
            className={`flex w-full items-center gap-2 rounded-[5px] px-2.5 py-1 text-left transition-colors ${
              sub.disabled
                ? 'cursor-default text-slate-400'
                : sub.danger
                  ? 'cursor-pointer text-rose-600 hover:bg-rose-50 hover:text-rose-700'
                  : 'cursor-pointer text-slate-700 hover:bg-blue-50 hover:text-blue-700'
            }`}
          >
            <span className="truncate">{sub.label}</span>
          </button>
        );
      })}
    </div>
  );
};
