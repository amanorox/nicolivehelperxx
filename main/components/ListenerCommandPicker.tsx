import React from 'react';
import { Dropdown } from '../../libs/components/Dropdown';

export type ListenerCommentSize = 'big' | 'medium' | 'small';
export type ListenerCommentPosition = 'ue' | 'naka' | 'shita';

export interface ListenerColorOption {
  value: string;
  hex: string;
}

export const LISTENER_STANDARD_COLORS: readonly ListenerColorOption[] = [
  { value: 'white', hex: '#ffffff' },
  { value: 'red', hex: '#ff0000' },
  { value: 'pink', hex: '#ff8080' },
  { value: 'orange', hex: '#ffc000' },
  { value: 'yellow', hex: '#ffff00' },
  { value: 'green', hex: '#00ff00' },
  { value: 'cyan', hex: '#00ffff' },
  { value: 'blue', hex: '#0000ff' },
  { value: 'purple', hex: '#c000ff' },
  { value: 'black', hex: '#000000' },
];

export const LISTENER_PREMIUM_COLORS: readonly ListenerColorOption[] = [
  { value: 'white2', hex: '#cccc99' },
  { value: 'red2', hex: '#cc0033' },
  { value: 'pink2', hex: '#ff33cc' },
  { value: 'orange2', hex: '#ff6600' },
  { value: 'yellow2', hex: '#999900' },
  { value: 'green2', hex: '#00cc66' },
  { value: 'cyan2', hex: '#00cccc' },
  { value: 'blue2', hex: '#3399ff' },
  { value: 'purple2', hex: '#6633cc' },
  { value: 'black2', hex: '#666666' },
];

const ALL_COLOR_HEX_MAP: ReadonlyMap<string, string> = new Map(
  [...LISTENER_STANDARD_COLORS, ...LISTENER_PREMIUM_COLORS].map((c) => [c.value, c.hex])
);

const COLOR_TOKEN_RE =
  /^(?:white2|red2|pink2|orange2|yellow2|green2|cyan2|blue2|purple2|black2|white|red|pink|orange|yellow|green|cyan|blue|purple|black|#[0-9A-Fa-f]+)$/;
const SIZE_TOKEN_RE = /^(?:medium|big|small)$/;
const POS_TOKEN_RE = /^(?:ue|naka|shita)$/;

const COLOR_MATCH_RE =
  /(white2|red2|pink2|orange2|yellow2|green2|cyan2|blue2|purple2|black2|white|red|pink|orange|yellow|green|cyan|blue|purple|black|#[0-9A-Fa-f]+)/;
const SIZE_MATCH_RE = /(medium|big|small)/;
const POS_MATCH_RE = /(ue|naka|shita)/;

export const LISTENER_POSITIONS: readonly { value: ListenerCommentPosition; label: string }[] = [
  { value: 'ue', label: '上' },
  { value: 'naka', label: '中' },
  { value: 'shita', label: '下' },
];

export const LISTENER_SIZES: readonly { value: ListenerCommentSize; label: string }[] = [
  { value: 'big', label: '大' },
  { value: 'medium', label: '中' },
  { value: 'small', label: '小' },
];

export interface ParsedListenerCommand {
  color: string;
  size: ListenerCommentSize;
  position: ListenerCommentPosition;
}

export function parseListenerCommand(command: string): ParsedListenerCommand {
  const colorMatch = command.match(COLOR_MATCH_RE);
  const sizeMatch = command.match(SIZE_MATCH_RE);
  const posMatch = command.match(POS_MATCH_RE);
  return {
    color: colorMatch ? colorMatch[0] : 'white',
    size: (sizeMatch ? sizeMatch[0] : 'medium') as ListenerCommentSize,
    position: (posMatch ? posMatch[0] : 'naka') as ListenerCommentPosition,
  };
}

export function updateListenerCommand(
  command: string,
  patch: Partial<ParsedListenerCommand>
): string {
  const current = parseListenerCommand(command);
  const next: ParsedListenerCommand = {
    color: patch.color ?? current.color,
    size: patch.size ?? current.size,
    position: patch.position ?? current.position,
  };

  const extraTokens = command
    .trim()
    .split(/\s+/)
    .filter(
      (token) =>
        token.length > 0 &&
        !COLOR_TOKEN_RE.test(token) &&
        !SIZE_TOKEN_RE.test(token) &&
        !POS_TOKEN_RE.test(token)
    );

  const tokens: string[] = [];
  if (next.color && next.color !== 'white') tokens.push(next.color);
  if (next.size && next.size !== 'medium') tokens.push(next.size);
  if (next.position && next.position !== 'naka') tokens.push(next.position);
  tokens.push(...extraTokens);

  return tokens.join(' ');
}

export function getListenerColorHex(color: string): string {
  const preset = ALL_COLOR_HEX_MAP.get(color);
  if (preset) return preset;
  if (/^#(?:[0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(color)) {
    return color;
  }
  return '#ffffff';
}

interface ListenerCommandPickerProps {
  value: string;
  onChange: (nextValue: string) => void;
}

export const ListenerCommandPicker: React.FC<ListenerCommandPickerProps> = ({
  value,
  onChange,
}) => {
  const parsed = parseListenerCommand(value);
  const colorHex = getListenerColorHex(parsed.color);
  const isDefault = value.trim() === '';
  const sizeLabel = LISTENER_SIZES.find((s) => s.value === parsed.size)?.label ?? '中';
  const posLabel = LISTENER_POSITIONS.find((p) => p.value === parsed.position)?.label ?? '中';
  const tooltipText = `コマンド: ${parsed.color} ${parsed.size} ${parsed.position}${value.trim() ? ` (${value.trim()})` : ''}`;

  const renderSwatch = (option: ListenerColorOption) => {
    const selected = parsed.color.toLowerCase() === option.value;
    return (
      <button
        key={option.value}
        type="button"
        title={option.value}
        aria-label={option.value}
        aria-pressed={selected}
        className={`w-5 h-5 rounded-full border cursor-pointer transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-blue-500/40 ${
          selected
            ? 'border-blue-600 ring-2 ring-blue-500 ring-offset-1'
            : 'border-slate-300/90'
        }`}
        style={{ backgroundColor: option.hex }}
        onClick={() => onChange(updateListenerCommand(value, { color: option.value }))}
      />
    );
  };

  return (
    <Dropdown
      className="ui-dropdown shrink-0"
      menuClassName="w-64 p-2.5"
      renderTrigger={({ open, toggle }) => (
        <button
          id="comment-command-picker-btn"
          type="button"
          title={tooltipText}
          aria-expanded={open}
          aria-haspopup="true"
          className={`inline-flex items-center justify-between gap-1.5 h-6 px-2 rounded-l-md rounded-r-none border border-r-0 text-xs transition-colors cursor-pointer select-none focus:outline-none focus:ring-2 focus:ring-blue-500/20 ${
            open
              ? 'border-blue-500 bg-blue-50 text-blue-700'
              : isDefault
                ? 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:border-slate-300'
                : 'border-blue-300 bg-blue-50/60 text-blue-700 hover:bg-blue-50'
          }`}
          onClick={toggle}
        >
          <span
            className="w-3 h-3 rounded-full border border-slate-300 shrink-0"
            style={{ backgroundColor: colorHex }}
          />
          <span className="font-medium leading-none whitespace-nowrap">
            {sizeLabel}/{posLabel}
          </span>
          <svg
            className="w-3 h-3 text-slate-400 shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      )}
    >
      {({ close }) => (
        <div className="flex flex-col gap-2.5 text-xs text-slate-700">
          <div>
            <div className="mb-1 text-[11px] font-medium text-slate-500">位置</div>
            <div className="grid grid-cols-3 rounded-md border border-slate-200 overflow-hidden">
              {LISTENER_POSITIONS.map((pos, idx) => {
                const selected = parsed.position === pos.value;
                return (
                  <button
                    key={pos.value}
                    type="button"
                    title={pos.value}
                    aria-pressed={selected}
                    className={`h-6 text-xs font-medium transition-colors cursor-pointer ${
                      idx > 0 ? 'border-l border-slate-200' : ''
                    } ${
                      selected
                        ? 'bg-blue-600 text-white'
                        : 'bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                    onClick={() => onChange(updateListenerCommand(value, { position: pos.value }))}
                  >
                    {pos.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1 text-[11px] font-medium text-slate-500">サイズ</div>
            <div className="grid grid-cols-3 rounded-md border border-slate-200 overflow-hidden">
              {LISTENER_SIZES.map((sz, idx) => {
                const selected = parsed.size === sz.value;
                return (
                  <button
                    key={sz.value}
                    type="button"
                    title={sz.value}
                    aria-pressed={selected}
                    className={`h-6 text-xs font-medium transition-colors cursor-pointer ${
                      idx > 0 ? 'border-l border-slate-200' : ''
                    } ${
                      selected
                        ? 'bg-blue-600 text-white'
                        : 'bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                    onClick={() => onChange(updateListenerCommand(value, { size: sz.value }))}
                  >
                    {sz.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1 text-[11px] font-medium text-slate-500">カラー</div>
            <div className="grid grid-cols-10 gap-1">{LISTENER_STANDARD_COLORS.map(renderSwatch)}</div>
            <div className="mt-1.5 mb-1 text-[10px] text-slate-400">プレミアム</div>
            <div className="grid grid-cols-10 gap-1">{LISTENER_PREMIUM_COLORS.map(renderSwatch)}</div>
          </div>

          <div className="pt-1.5 border-t border-slate-100">
            <div className="flex items-center justify-between mb-1">
              <label
                htmlFor="comment-command-direct"
                className="text-[11px] font-medium text-slate-500"
              >
                コマンド直指定
              </label>
              <button
                type="button"
                className="text-[11px] text-blue-600 hover:text-blue-700 hover:underline disabled:text-slate-300 disabled:no-underline cursor-pointer disabled:cursor-default"
                disabled={isDefault}
                onClick={() => onChange('')}
              >
                リセット
              </button>
            </div>
            <input
              id="comment-command-direct"
              type="text"
              className="field-input h-6 w-full px-2 text-xs"
              placeholder="例: cyan big ue / #ff6600"
              value={value}
              onChange={(ev) => onChange(ev.target.value)}
              onKeyDown={(ev) => {
                if (ev.key === 'Enter') {
                  ev.preventDefault();
                  close();
                }
              }}
            />
          </div>
        </div>
      )}
    </Dropdown>
  );
};
