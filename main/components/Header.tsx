import React from 'react';
import browser from 'webextension-polyfill';
import icon16 from '../../icons/icon-16.png';
import type { ContextMenuState } from '../../libs/components/ContextMenu';
import { Dropdown } from '../../libs/components/Dropdown';
import { NicoLiveComment } from '../comment';
import { NicoLiveHelper } from '../nicolivehelper';
import { VideoListHelper } from '../videolisthelper';
import type { MainTabId } from '../windowmanage';

interface HeaderProps {
  activeTab: MainTabId;
  onSelectTab: (tab: MainTabId) => void;
  requestCount: number;
  stockCount: number;
  onOpenContextMenu: (menu: ContextMenuState) => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSelectTab,
  requestCount,
  stockCount,
  onOpenContextMenu,
}) => {
  const handleProgressbarContextMenu = (ev: React.MouseEvent) => {
    ev.preventDefault();
    onOpenContextMenu({
      x: ev.clientX,
      y: ev.clientY,
      items: [
        { type: 'item', key: 'copy', label: '動画IDをコピー' },
        {
          type: 'item',
          key: 'add_mylist',
          label: 'マイリストに追加',
          children: VideoListHelper.buildMylistMenuItems(),
        },
        { type: 'separator' },
        { type: 'item', key: 'add_db', label: '動画DBに追加' },
        { type: 'item', key: 'del_db', label: '動画DBから削除' },
      ],
      onSelect: (key, clickInfo) => {
        NicoLiveHelper.progressbarContextMenu(key, clickInfo);
      },
    });
  };

  const nextPreview = NicoLiveHelper.getNextPlayPreview();
  const sourceBadge = (source: 'request' | 'stock' | 'history') => {
    switch (source) {
      case 'request':
        return {
          label: 'リクエスト',
          className: 'bg-blue-50 text-blue-700 border-blue-200/80',
        };
      case 'stock':
        return {
          label: 'ストック',
          className: 'bg-slate-100 text-slate-600 border-slate-200/80',
        };
      case 'history':
        return {
          label: '履歴',
          className: 'bg-slate-100 text-slate-600 border-slate-200/80',
        };
    }
  };

  return (
    <header className="bg-white border-b border-slate-200/90 select-none shrink-0">
      {/* トップタイトルバー */}
      <div className="flex items-center gap-1.5 px-2 py-1 border-b border-slate-100">
        <Dropdown
          renderTrigger={({ open, toggle }) => (
            <button
              type="button"
              className="btn btn-xs btn-secondary px-1.5 gap-1"
              aria-haspopup="true"
              aria-expanded={open}
              title="メニュー"
              onClick={toggle}
            >
              <img
                id="icon-thumbnail"
                src={icon16}
                alt=""
                className="w-4 h-4 rounded-xs object-cover"
              />
              <svg
                className="w-3 h-3 text-slate-400 pointer-events-none"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
          )}
        >
          {({ close }) => (
            <>
              <button
                id="create-next-live"
                type="button"
                className="dropdown-item"
                onClick={() => {
                  close();
                  browser.tabs.create({
                    active: true,
                    url: `https://live2.nicovideo.jp/create?reuse_id=${NicoLiveHelper.getLiveId()}`,
                  });
                }}
              >
                <svg
                  className="w-3.5 h-3.5 text-blue-600 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="10" />
                  <path d="M12 8v8" />
                  <path d="M8 12h8" />
                </svg>
                次枠を作成
              </button>
              <div className="dropdown-divider" />
              <button
                id="continuous-comment"
                type="button"
                className="dropdown-item"
                onClick={() => {
                  close();
                  window.open(
                    'cc/continuouscomment.html',
                    'nicolivehelperx_cc',
                    'width=320,height=320,menubar=no,toolbar=no,location=no'
                  );
                }}
              >
                <svg
                  className="w-3.5 h-3.5 text-slate-500 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
                連続コメント
              </button>
              <button
                id="enquete"
                type="button"
                className="dropdown-item"
                onClick={() => {
                  close();
                  window.open(
                    'q/enquete.html',
                    'nicolivehelperx_enquete',
                    'width=480,height=320,menubar=no,toolbar=no,location=no'
                  );
                }}
              >
                <svg
                  className="w-3.5 h-3.5 text-slate-500 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3 3v18h18" />
                  <path d="M18 17V9" />
                  <path d="M13 17V5" />
                  <path d="M8 17v-3" />
                </svg>
                アンケート
              </button>
              <div className="dropdown-divider" />
              <button
                id="mylist-manager"
                type="button"
                className="dropdown-item"
                onClick={() => {
                  close();
                  window.open(
                    'mylistmanager/mylistmanager.html',
                    'nicolivehelperx_mylistmanager',
                    'width=640,height=480,menubar=no,toolbar=no,location=no'
                  );
                }}
              >
                <svg
                  className="w-3.5 h-3.5 text-slate-500 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                </svg>
                マイリストマネージャー
              </button>
              <button
                id="open-video-db"
                type="button"
                className="dropdown-item"
                onClick={() => {
                  close();
                  window.open(
                    'db/videodb.html',
                    'nicolivehelperx_videodb',
                    'width=640,height=480,menubar=no,toolbar=no,location=no'
                  );
                }}
              >
                <svg
                  className="w-3.5 h-3.5 text-slate-500 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <ellipse cx="12" cy="5" rx="9" ry="3" />
                  <path d="M3 5v14a9 3 0 0 0 18 0V5" />
                  <path d="M3 12a9 3 0 0 0 18 0" />
                </svg>
                動画DB
              </button>
              <button
                id="save-comment"
                type="button"
                className="dropdown-item"
                onClick={() => {
                  close();
                  NicoLiveComment.saveFile();
                }}
              >
                <svg
                  className="w-3.5 h-3.5 text-slate-500 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                コメントをファイルに保存
              </button>
              <div className="dropdown-divider" />
              <button
                id="open-settings"
                type="button"
                className="dropdown-item"
                onClick={() => {
                  close();
                  void browser.runtime.openOptionsPage();
                }}
              >
                <svg
                  className="w-3.5 h-3.5 text-slate-500 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="3" />
                  <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                </svg>
                設定
              </button>
              <div className="dropdown-divider" />
              <button
                id="close-window"
                type="button"
                className="dropdown-item dropdown-item-danger"
                onClick={() => {
                  close();
                  window.close();
                }}
              >
                <svg
                  className="w-3.5 h-3.5 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
                閉じる
              </button>
            </>
          )}
        </Dropdown>

        {NicoLiveHelper.communityLabel && (
          <span
            id="community-id"
            className="text-[9pt] font-semibold text-blue-700 bg-blue-50 border border-blue-200/80 rounded px-1.5 py-0.5 shrink-0"
          >
            {NicoLiveHelper.communityLabel}
          </span>
        )}
        <span id="live-title" className="text-[9pt] font-semibold text-slate-900 truncate flex-1">
          {NicoLiveHelper.liveTitle}
        </span>
        <span className="inline-flex items-center gap-1 text-[9pt] text-slate-500 bg-slate-100/90 rounded-full px-2 py-0.5 shrink-0">
          <span className="text-slate-400">放送主</span>
          <span id="live-caster" className="font-medium text-slate-700 max-w-[100px] truncate">
            {NicoLiveHelper.liveCaster}
          </span>
        </span>
      </div>

      {/* 再生コントロールデッキ */}
      <div className="px-2 pt-0.5 pb-0 bg-slate-50/70">
        <div className="bg-white rounded-md border border-slate-200/90 shadow-2xs px-2 py-1 flex flex-col gap-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[9pt] font-semibold tracking-wide text-slate-400 uppercase mr-0.5">
              メイン画面
            </span>
            <select
              id="sel-playstyle"
              className="field-select h-6 text-[9pt]"
              value={NicoLiveHelper.playStyle}
              onChange={(ev) => NicoLiveHelper.setPlayStyle(Number(ev.target.value) as 0 | 1 | 2)}
            >
              <option value={0}>手動再生</option>
              <option value={1}>自動(順次)</option>
              <option value={2}>自動(ランダム)</option>
            </select>
            <select
              id="sel-allow-request"
              className="field-select h-6 text-[9pt]"
              value={NicoLiveHelper.allowRequest}
              onChange={(ev) =>
                NicoLiveHelper.setRequestAllowedStatus(Number(ev.target.value) as 0 | 1)
              }
            >
              <option value={0}>リクエスト許可</option>
              <option value={1}>リクエスト不可</option>
            </select>
            <button
              id="btn-play-next"
              type="button"
              onClick={() => void NicoLiveHelper.playNext()}
              className="btn btn-xs btn-primary px-2.5 h-6"
            >
              <svg className="w-3 h-3 pointer-events-none" viewBox="0 0 24 24" fill="currentColor">
                <polygon points="6 4 20 12 6 20 6 4" />
              </svg>
              次を再生
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              id="btn-add-toriaezu-mylist"
              type="button"
              className="btn-icon w-6 h-6 shrink-0"
              title="あとで見るに追加"
              onClick={(ev) =>
                NicoLiveHelper.addCurrentVideoToDeflist({
                  ctrlKey: ev.ctrlKey,
                  metaKey: ev.metaKey,
                })
              }
            >
              <svg
                className="w-3.5 h-3.5 text-slate-600 pointer-events-none"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 10v6" />
                <path d="M9 13h6" />
                <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z" />
              </svg>
            </button>

            <div
              id="progressbar"
              className="progress-track"
              title="クリックで時間表示を切り替え / 右クリックでメニュー"
              onClick={() => NicoLiveHelper.cycleRemainTimerFormat()}
              onContextMenu={handleProgressbarContextMenu}
            >
              <span
                id="remaining-time-main"
                className="absolute inset-0 z-10 flex items-center px-2 text-[10.5px] font-medium text-slate-800 truncate tabular-nums pointer-events-none"
              >
                {NicoLiveHelper.videoProgressText}
              </span>
              <div
                id="progressbar-main"
                className="progress-fill"
                role="progressbar"
                style={{ width: `${NicoLiveHelper.videoProgressPercent}%` }}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={NicoLiveHelper.videoProgressPercent}
              />
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                id="btn-resend-info"
                type="button"
                onClick={() => void NicoLiveHelper.sendVideoInfo(NicoLiveHelper.currentVideo)}
                className="btn btn-xs btn-info-soft h-6"
                title="動画情報を運営コメントします"
              >
                動画情報
              </button>
              <button
                id="btn-stop-play"
                type="button"
                onClick={() => void NicoLiveHelper.stopVideo().catch(() => {})}
                className="btn btn-xs btn-danger h-6"
              >
                再生終了
              </button>
            </div>
          </div>

          {/* 次に再生する動画（1行プレビュー / ピン留め表示） */}
          <div
            id="next-play-preview"
            className={
              nextPreview.kind === 'pinned'
                ? '-mx-2 -mb-1 px-2 py-0.5 border-t border-amber-200/80 bg-amber-50/90 rounded-b-md flex items-center gap-1.5 min-w-0 text-[9pt] leading-tight'
                : 'pt-1 border-t border-slate-100 flex items-center gap-1.5 min-w-0 text-[9pt] leading-tight'
            }
          >
            {nextPreview.kind === 'pinned' ? (
              <>
                <span className="font-semibold text-amber-700 shrink-0">次(指定):</span>
                <span
                  className={`inline-flex items-center rounded border px-1 py-0 text-[8pt] font-medium shrink-0 ${sourceBadge(nextPreview.source).className}`}
                >
                  {sourceBadge(nextPreview.source).label}
                </span>
                <span
                  id="next-play-title"
                  className="truncate flex-1 min-w-0 font-medium text-slate-800"
                  title={`${nextPreview.video.video_id} ${nextPreview.video.title}`}
                >
                  {nextPreview.video.video_id} {nextPreview.video.title}
                </span>
                <span className="text-slate-500 tabular-nums shrink-0">
                  {nextPreview.video.length}
                </span>
                <button
                  id="btn-clear-pinned-next"
                  type="button"
                  title="次再生の指定を解除"
                  aria-label="次再生の指定を解除"
                  onClick={() => NicoLiveHelper.clearPinnedNext()}
                  className="inline-flex items-center justify-center w-4 h-4 rounded text-amber-700/80 hover:bg-amber-200/70 hover:text-amber-900 cursor-pointer shrink-0 transition-colors"
                >
                  <svg
                    className="w-3 h-3 pointer-events-none"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </>
            ) : nextPreview.kind === 'video' ? (
              <>
                <span className="font-semibold text-slate-400 shrink-0">次:</span>
                <span
                  className={`inline-flex items-center rounded border px-1 py-0 text-[8pt] font-medium shrink-0 ${sourceBadge(nextPreview.source).className}`}
                >
                  {sourceBadge(nextPreview.source).label}
                </span>
                <span
                  id="next-play-title"
                  className="truncate flex-1 min-w-0 text-slate-700"
                  title={`${nextPreview.video.video_id} ${nextPreview.video.title}`}
                >
                  {nextPreview.video.video_id} {nextPreview.video.title}
                </span>
                <span className="text-slate-400 tabular-nums shrink-0">
                  {nextPreview.video.length}
                </span>
              </>
            ) : nextPreview.kind === 'random' ? (
              <>
                <span className="font-semibold text-slate-400 shrink-0">次:</span>
                <span
                  className={`inline-flex items-center rounded border px-1 py-0 text-[8pt] font-medium shrink-0 ${sourceBadge(nextPreview.source).className}`}
                >
                  {sourceBadge(nextPreview.source).label}
                </span>
                <span id="next-play-title" className="truncate flex-1 min-w-0 text-slate-500">
                  (ランダム選択)
                </span>
              </>
            ) : (
              <>
                <span className="font-semibold text-slate-400 shrink-0">次:</span>
                <span id="next-play-title" className="truncate flex-1 min-w-0 text-slate-400">
                  再生予定の動画はありません
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ナビゲーションタブ */}
      <ul className="nav nav-tabs" role="tablist">
        <li className="nav-item">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === '#tab-request'}
            className={`nav-link ${activeTab === '#tab-request' ? 'active' : ''}`}
            onClick={() => onSelectTab('#tab-request')}
          >
            リクエスト
            <span id="number-of-requests" className="badge-count">
              {requestCount}
            </span>
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === '#tab-stock'}
            className={`nav-link ${activeTab === '#tab-stock' ? 'active' : ''}`}
            onClick={() => onSelectTab('#tab-stock')}
          >
            {NicoLiveHelper.stockRandom && (
              <span id="icon-stock-random" className="text-blue-600" title="ランダム再生ON">
                <svg
                  className="w-3 h-3 inline-block align-middle"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.25"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <polyline points="16 3 21 3 21 8" />
                  <line x1="4" y1="20" x2="21" y2="3" />
                  <polyline points="21 16 21 21 16 21" />
                  <line x1="15" y1="15" x2="21" y2="21" />
                  <line x1="4" y1="4" x2="9" y2="9" />
                </svg>
              </span>
            )}
            ストック
            <span id="number-of-stocks" className="badge-count">
              {stockCount}
            </span>
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === '#tab-comment'}
            className={`nav-link ${activeTab === '#tab-comment' ? 'active' : ''}`}
            onClick={() => onSelectTab('#tab-comment')}
          >
            コメント
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === '#tab-history'}
            className={`nav-link ${activeTab === '#tab-history' ? 'active' : ''}`}
            onClick={() => onSelectTab('#tab-history')}
          >
            再生履歴
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === '#tab-user-manage'}
            className={`nav-link ${activeTab === '#tab-user-manage' ? 'active' : ''}`}
            onClick={() => onSelectTab('#tab-user-manage')}
          >
            視聴者管理
          </button>
        </li>
      </ul>
    </header>
  );
};
