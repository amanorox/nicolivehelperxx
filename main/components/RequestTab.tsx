import React, { useState } from 'react';
import type { ContextMenuState } from '../../libs/components/ContextMenu';
import { Dropdown } from '../../libs/components/Dropdown';
import { GetTimeString } from '../../libs/utils';
import { Config } from '../config';
import { DB } from '../db/initdb';
import { NicoLiveHelper } from '../nicolivehelper';
import { NicoLiveRequest } from '../request';
import { VideoListHelper } from '../videolisthelper';
import type { ThumbnailPreviewState } from './ThumbnailPreview';
import { VideoListItem } from './VideoListItem';

interface RequestTabProps {
  active: boolean;
  onOpenContextMenu: (menu: ContextMenuState) => void;
  onShowThumbnail: (preview: ThumbnailPreviewState) => void;
  onHideThumbnail: () => void;
}

export const RequestTab: React.FC<RequestTabProps> = ({
  active,
  onOpenContextMenu,
  onShowThumbnail,
  onHideThumbnail,
}) => {
  const [inputVal, setInputVal] = useState('');

  const handleAdd = () => {
    void NicoLiveRequest.addRequests(inputVal);
    setInputVal('');
  };

  const totalTime = NicoLiveRequest.getRequestTime();

  let cumulativeSec = 0;
  const timings = NicoLiveRequest.request.map((item) => {
    const str = GetTimeString(cumulativeSec);
    cumulativeSec += Config['videoinfo-interval'] + item.length_ms / 1000;
    return str;
  });

  return (
    <div className={`tab-pane ${active ? 'active' : ''}`} id="tab-request" role="tabpanel">
      <div id="tab-request-body" className="flex flex-col h-full">
        <div className="flex items-center gap-1.5 px-2 py-0.5 bg-white border-b border-slate-200/80 shrink-0">
          <select
            id="sel-request-set"
            className="field-select h-6 w-12"
            title="リクエストセット"
            value={NicoLiveRequest.setNo}
            onChange={(ev) => void NicoLiveRequest.changeSet(Number(ev.target.value))}
          >
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>

          <Dropdown
            className="btn-group"
            renderTrigger={({ open, toggle }) => (
              <>
                <button
                  id="btn-shuffle-request"
                  type="button"
                  onClick={() => NicoLiveRequest.shuffleRequests()}
                  className="btn btn-xs btn-primary-soft"
                >
                  シャッフル
                </button>
                <button
                  type="button"
                  className="btn btn-xs btn-primary-soft px-1.5"
                  aria-haspopup="true"
                  aria-expanded={open}
                  title="リクエストメニュー"
                  onClick={toggle}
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
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </button>
              </>
            )}
          >
            {({ close }) => (
              <>
                <button
                  id="menu-sort-by-comment-no"
                  type="button"
                  className="dropdown-item"
                  onClick={() => {
                    close();
                    NicoLiveRequest.sortRequestByCommentNo();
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
                    <path d="m3 16 4 4 4-4" />
                    <path d="M7 20V4" />
                    <path d="M11 4h4" />
                    <path d="M11 8h7" />
                    <path d="M11 12h10" />
                  </svg>
                  コメント番号順に並べ替え
                </button>
                <div className="dropdown-divider" />
                <button
                  id="menu-remove-all-requests"
                  type="button"
                  className="dropdown-item dropdown-item-danger"
                  onClick={() => {
                    close();
                    NicoLiveRequest.removeAllRequests();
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
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  </svg>
                  リクエストを全て削除
                </button>
              </>
            )}
          </Dropdown>

          <input
            id="input-request-video"
            className="field-input h-6 flex-1 min-w-0"
            type="text"
            placeholder="動画IDを追加..."
            value={inputVal}
            onChange={(ev) => setInputVal(ev.target.value)}
            onKeyDown={(ev) => {
              if (ev.key === 'Enter') handleAdd();
            }}
          />
          <button
            id="btn-add-request"
            type="button"
            onClick={handleAdd}
            className="btn btn-xs btn-primary"
          >
            追加
          </button>
          <span
            id="total-request-time"
            className="text-[9pt] font-medium text-slate-500 bg-slate-100 rounded px-1.5 py-0.5 tabular-nums shrink-0"
          >
            {totalTime.min}分{totalTime.sec}秒
          </span>
        </div>

        <div className="flex1 bg-white">
          <table id="request-table" className="video-list w-full border-collapse">
            <tbody id="request-table-body">
              {NicoLiveRequest.request.map((vinfo, index) => {
                const isPinned = NicoLiveHelper.isPinnedNext('request', vinfo.video_id);
                return (
                  <VideoListItem
                    key={`${vinfo.video_id}-${index}`}
                    vinfo={vinfo}
                    index={index}
                    mode="request"
                    timingText={timings[index]}
                    isPinnedNext={isPinned}
                    onPlay={() => void NicoLiveRequest.playVideo(index)}
                    onTogglePinNext={() => NicoLiveHelper.togglePinnedNext('request', vinfo)}
                    onMoveUp={() => NicoLiveRequest.moveUp(index)}
                    onMoveDown={() => NicoLiveRequest.moveDown(index)}
                    onMoveTop={() => NicoLiveRequest.moveTop(index)}
                    onMoveBottom={() => NicoLiveRequest.moveBottom(index)}
                    onRemove={() => NicoLiveRequest.removeRequest(index)}
                    onShowThumbnail={onShowThumbnail}
                    onHideThumbnail={onHideThumbnail}
                    onRowContextMenu={(ev) => {
                      ev.preventDefault();
                      onOpenContextMenu({
                        x: ev.clientX,
                        y: ev.clientY,
                        items: [
                          ...(!vinfo.no_live_play || isPinned
                            ? [
                                {
                                  type: 'item' as const,
                                  key: 'pin_next',
                                  label: isPinned
                                    ? '次再生の指定を解除'
                                    : '次に再生する動画に指定',
                                },
                                { type: 'separator' as const },
                              ]
                            : []),
                          { type: 'item', key: 'copy', label: '動画IDをコピー' },
                          { type: 'item', key: 'to_stock', label: 'ストックにコピー' },
                          {
                            type: 'item',
                            key: 'add_mylist',
                            label: 'マイリストに追加',
                            children: VideoListHelper.buildMylistMenuItems(),
                          },
                          { type: 'separator' },
                          { type: 'item', key: 'copy_all', label: 'すべての動画IDをコピー' },
                          { type: 'item', key: 'compaction', label: 'コンパクション' },
                          { type: 'separator' },
                          { type: 'item', key: 'profile', label: '投稿者プロフィール' },
                          { type: 'separator' },
                          {
                            type: 'item',
                            key: 'reflection',
                            label: 'リク主をリフレクション登録',
                          },
                        ],
                        onSelect: (key, clickInfo) => {
                          NicoLiveRequest.contextMenu(index, key, clickInfo);
                        },
                      });
                    }}
                    onRemoveContextMenu={(ev) => {
                      ev.preventDefault();
                      onOpenContextMenu({
                        x: ev.clientX,
                        y: ev.clientY,
                        items: [{ type: 'item', key: 'del_db', label: '動画DBから削除', danger: true }],
                        onSelect: () => {
                          DB.delete(vinfo.video_id);
                        },
                      });
                    }}
                    onRightsCodeContextMenu={(ev) => {
                      ev.preventDefault();
                      onOpenContextMenu({
                        x: ev.clientX,
                        y: ev.clientY,
                        items: [{ type: 'item', key: 'search_rights_code', label: 'J-WID検索' }],
                        onSelect: () => {
                          void NicoLiveRequest.openJwidSearch(index);
                        },
                      });
                    }}
                  />
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
