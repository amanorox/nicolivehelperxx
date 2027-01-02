import React, { useState } from 'react';
import { Dropdown } from '../../libs/components/Dropdown';

const SET_NUMBERS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export function formatSetOptionLabel(setNo: number, name?: string): string {
  const trimmed = (name ?? '').trim();
  return trimmed ? `${setNo}: ${trimmed}` : String(setNo);
}

export function formatSetTriggerTitle(baseTitle: string, setNo: number, name?: string): string {
  const trimmed = (name ?? '').trim();
  return trimmed ? `${baseTitle} ${setNo}: ${trimmed}` : `${baseTitle} ${setNo}`;
}

interface SetSelectorProps {
  id: string;
  title: string;
  setNo: number;
  setNames: Record<number, string>;
  onSelect: (setNo: number) => void;
  onRename: (setNo: number, name: string) => void;
}

export const SetSelector: React.FC<SetSelectorProps> = ({
  id,
  title,
  setNo,
  setNames,
  onSelect,
  onRename,
}) => {
  const [editingNo, setEditingNo] = useState<number | null>(null);
  const [draftName, setDraftName] = useState('');

  const startEdit = (n: number, ev: React.MouseEvent) => {
    ev.preventDefault();
    ev.stopPropagation();
    setEditingNo(n);
    setDraftName(setNames[n] ?? '');
  };

  const commitEdit = () => {
    if (editingNo === null) return;
    onRename(editingNo, draftName);
    setEditingNo(null);
  };

  const cancelEdit = () => {
    setEditingNo(null);
  };

  return (
    <Dropdown
      menuClassName="min-w-[210px] max-w-[270px]"
      renderTrigger={({ open, toggle }) => (
        <button
          id={id}
          type="button"
          className="field-select h-6 w-12 text-left leading-none tabular-nums"
          title={formatSetTriggerTitle(title, setNo, setNames[setNo])}
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={(ev) => {
            setEditingNo(null);
            toggle(ev);
          }}
        >
          {setNo}
        </button>
      )}
    >
      {({ close }) => (
        <div role="listbox" aria-label={title}>
          {SET_NUMBERS.map((n) => {
            const name = setNames[n];
            const isSelected = n === setNo;

            if (editingNo === n) {
              return (
                <div key={n} className="flex items-center gap-1 px-2 py-1 bg-slate-50">
                  <span className="text-[1em] font-semibold text-slate-600 tabular-nums shrink-0 w-4 text-center">
                    {n}
                  </span>
                  <input
                    type="text"
                    autoFocus
                    maxLength={40}
                    className="field-input h-6 flex-1 min-w-0 px-1.5 text-[1em]"
                    placeholder="セット名（空でクリア）"
                    value={draftName}
                    onChange={(ev) => setDraftName(ev.target.value)}
                    onKeyDown={(ev) => {
                      if (ev.key === 'Enter') {
                        ev.preventDefault();
                        commitEdit();
                      } else if (ev.key === 'Escape') {
                        ev.preventDefault();
                        ev.stopPropagation();
                        ev.nativeEvent.stopImmediatePropagation();
                        cancelEdit();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-xs btn-primary px-1.5 shrink-0"
                    title="保存"
                    onClick={commitEdit}
                  >
                    ✓
                  </button>
                  <button
                    type="button"
                    className="btn btn-xs btn-secondary px-1.5 shrink-0"
                    title="キャンセル"
                    onClick={cancelEdit}
                  >
                    ×
                  </button>
                </div>
              );
            }

            const label = formatSetOptionLabel(n, name);
            return (
              <div
                key={n}
                className={`flex items-center gap-1 px-1.5 transition-colors ${
                  isSelected ? 'bg-blue-50/80' : 'hover:bg-blue-50'
                }`}
              >
                <button
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`flex items-center gap-1.5 flex-1 min-w-0 py-1.5 pl-1.5 pr-1 text-left text-[1em] cursor-pointer ${
                    isSelected ? 'text-blue-700 font-semibold' : 'text-slate-700 hover:text-blue-700'
                  }`}
                  title={label}
                  onClick={() => {
                    setEditingNo(null);
                    close();
                    if (n !== setNo) {
                      onSelect(n);
                    }
                  }}
                >
                  <span className="truncate">{label}</span>
                </button>
                <button
                  type="button"
                  className="inline-flex items-center justify-center w-6 h-6 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 shrink-0 cursor-pointer"
                  title={`セット ${n} の名前を編集`}
                  aria-label={`セット ${n} の名前を編集`}
                  onClick={(ev) => startEdit(n, ev)}
                >
                  <svg
                    className="w-3 h-3 pointer-events-none"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                  </svg>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </Dropdown>
  );
};
