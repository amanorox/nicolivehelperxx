import React from 'react';

interface AlertBannerProps {
  visible: boolean;
  message: string;
}

export const AlertBanner: React.FC<AlertBannerProps> = ({ visible, message }) => {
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
        <span id="my-alert-message">{message}</span>
      </div>
    </div>
  );
};
