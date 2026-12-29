import React, { useCallback, useRef } from 'react';

interface SliderProps {
  id?: string;
  min: number;
  max: number;
  value: number;
  onChange: (value: number) => void;
  orientation?: 'horizontal' | 'vertical';
  handleLabel?: string | number;
  className?: string;
  style?: React.CSSProperties;
  ariaLabel?: string;
}

export const Slider: React.FC<SliderProps> = ({
  id,
  min,
  max,
  value,
  onChange,
  orientation = 'horizontal',
  handleLabel,
  className = '',
  style,
  ariaLabel,
}) => {
  const trackRef = useRef<HTMLDivElement>(null);

  const clampValue = useCallback(
    (raw: number) => Math.min(max, Math.max(min, Math.round(raw))),
    [min, max]
  );

  const updateFromClientPos = useCallback(
    (clientX: number, clientY: number) => {
      const track = trackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      let ratio = 0;
      if (orientation === 'horizontal') {
        ratio = rect.width > 0 ? (clientX - rect.left) / rect.width : 0;
      } else {
        ratio = rect.height > 0 ? (rect.bottom - clientY) / rect.height : 0;
      }
      ratio = Math.min(1, Math.max(0, ratio));
      onChange(clampValue(min + ratio * (max - min)));
    },
    [clampValue, max, min, onChange, orientation]
  );

  const handlePointerDown = (ev: React.PointerEvent<HTMLDivElement>) => {
    ev.preventDefault();
    const target = ev.currentTarget;
    target.setPointerCapture(ev.pointerId);
    updateFromClientPos(ev.clientX, ev.clientY);
  };

  const handlePointerMove = (ev: React.PointerEvent<HTMLDivElement>) => {
    if (!ev.currentTarget.hasPointerCapture(ev.pointerId)) return;
    updateFromClientPos(ev.clientX, ev.clientY);
  };

  const handlePointerUp = (ev: React.PointerEvent<HTMLDivElement>) => {
    if (ev.currentTarget.hasPointerCapture(ev.pointerId)) {
      ev.currentTarget.releasePointerCapture(ev.pointerId);
    }
  };

  const handleKeyDown = (ev: React.KeyboardEvent<HTMLDivElement>) => {
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowUp') {
      ev.preventDefault();
      onChange(clampValue(value + 1));
    } else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowDown') {
      ev.preventDefault();
      onChange(clampValue(value - 1));
    } else if (ev.key === 'Home') {
      ev.preventDefault();
      onChange(min);
    } else if (ev.key === 'End') {
      ev.preventDefault();
      onChange(max);
    }
  };

  const percent = max > min ? ((value - min) / (max - min)) * 100 : 0;

  if (orientation === 'vertical') {
    return (
      <div
        id={id}
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-orientation="vertical"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        style={style}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onKeyDown={handleKeyDown}
        className={`relative w-2 rounded-full border border-slate-300 bg-slate-200 shadow-lg cursor-pointer select-none touch-none ${className}`}
      >
        <div
          className="absolute bottom-0 left-0 right-0 rounded-full bg-blue-600"
          style={{ height: `${percent}%` }}
        />
        <div
          className="absolute left-1/2 h-4 w-4 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-blue-600 bg-white shadow-sm"
          style={{ bottom: `${percent}%` }}
        />
      </div>
    );
  }

  return (
    <div
      id={id}
      ref={trackRef}
      role="slider"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-orientation="horizontal"
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      style={style}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onKeyDown={handleKeyDown}
      className={`relative h-1.5 rounded-full border border-slate-300 bg-slate-200 cursor-pointer select-none touch-none ${className}`}
    >
      <div
        className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 flex h-[18px] w-[26px] items-center justify-center rounded-full border border-blue-300 bg-white text-[8pt] font-semibold text-blue-800 shadow-xs hover:border-blue-500 hover:bg-blue-50"
        style={{ left: `${percent}%` }}
      >
        {handleLabel !== undefined ? handleLabel : value}
      </div>
    </div>
  );
};
