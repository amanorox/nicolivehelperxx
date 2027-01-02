import React from 'react';

interface AlertBannerProps {
  visible: boolean;
  message: string;
  actionLabel?: string | null;
  onAction?: () => void;
  onClose?: () => void;
}

export const AlertBanner: React.FC<AlertBannerProps> = ({
  visible,
  message,
  actionLabel,
  onAction,
  onClose,
}) => {
  if (!visible) return null;

  return (
    <div
      id="my-alert"
      style={{ bottom: '36px' }}
      className="my-alert fixed left-2 right-2 z-30 rounded-lg border border-amber-300 bg-amber-50/95 backdrop-blur-xs px-3 py-2 text-[9pt] font-medium text-amber-900 shadow-md"
      role="alert"
    >
      <div className="flex items-center gap-2">
        <svg
          className="w-4 h-4 text-amber-600 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </svg>
        <span id="my-alert-message" className="flex-1 min-w-0 break-words">
          {message}
        </span>
        {actionLabel && onAction && (
          <button
            id="my-alert-action"
            type="button"
            className="btn btn-xs bg-white text-amber-900 border-amber-300 hover:bg-amber-100 hover:border-amber-400 shrink-0"
            onClick={onAction}
          >
            {actionLabel}
          </button>
        )}
        {onClose && (
          <button
            id="my-alert-close"
            type="button"
            className="inline-flex items-center justify-center w-5 h-5 rounded text-amber-700/70 hover:text-amber-900 hover:bg-amber-200/60 shrink-0 cursor-pointer"
            title="閉じる"
            aria-label="閉じる"
            onClick={onClose}
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
};
