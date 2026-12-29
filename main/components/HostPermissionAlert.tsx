import React from 'react';

interface HostPermissionAlertProps {
  visible: boolean;
  onGrant: () => void;
}

export const HostPermissionAlert: React.FC<HostPermissionAlertProps> = ({ visible, onGrant }) => {
  if (!visible) return null;

  return (
    <div
      id="host-permission-alert"
      className="flex items-center justify-between gap-2 bg-amber-50 border-b border-amber-200 px-2.5 py-1 text-[9pt] text-amber-900 shrink-0"
    >
      <span>
        ニコニコ動画 (*.nicovideo.jp) へのアクセス権限が未許可です。正常に動作させるため権限を許可してください。
      </span>
      <button
        id="btn-grant-host-permission"
        type="button"
        onClick={onGrant}
        className="btn btn-xs btn-warning-soft shrink-0"
      >
        権限を許可する
      </button>
    </div>
  );
};
