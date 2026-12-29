import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';

interface DropdownProps {
  className?: string;
  menuClassName?: string;
  title?: string;
  renderTrigger: (props: {
    open: boolean;
    toggle: (ev: React.MouseEvent) => void;
  }) => React.ReactNode;
  children: (props: { close: () => void }) => React.ReactNode;
}

export const Dropdown: React.FC<DropdownProps> = ({
  className = 'ui-dropdown',
  menuClassName = '',
  title,
  renderTrigger,
  children,
}) => {
  const [open, setOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!open || !menuRef.current) return;
    setAlignRight(false);
    const rect = menuRef.current.getBoundingClientRect();
    if (rect.right > window.innerWidth - 8) {
      setAlignRight(true);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const toggle = (ev: React.MouseEvent) => {
    ev.preventDefault();
    ev.stopPropagation();
    setOpen((prev) => !prev);
  };

  return (
    <div ref={containerRef} className={className} title={title}>
      {renderTrigger({ open, toggle })}
      {open && (
        <div
          ref={menuRef}
          className={`dropdown-menu open ${alignRight ? 'dropdown-menu-right' : ''} ${menuClassName}`}
        >
          {children({ close: () => setOpen(false) })}
        </div>
      )}
    </div>
  );
};
