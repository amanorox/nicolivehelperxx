import React, { useState } from 'react';
import type { ContextMenuState } from '../../libs/components/ContextMenu';
import { Dropdown } from '../../libs/components/Dropdown';
import { GetTimeString } from '../../libs/utils';
import { Config } from '../config';
import { DB } from '../db/initdb';
import { NicoLiveMylist } from '../mylist';
import { NicoLiveHelper } from '../nicolivehelper';
import { NicoLiveStock } from '../stock';
import { VideoListHelper } from '../videolisthelper';
import type { ThumbnailPreviewState } from './ThumbnailPreview';
import { VideoListItem } from './VideoListItem';

interface StockTabProps {
  active: boolean;
  onOpenContextMenu: (menu: ContextMenuState) => void;
  onShowThumbnail: (preview: ThumbnailPreviewState) => void;
  onHideThumbnail: () => void;
}

const SORT_OPTIONS = [
  { href: '#play', label: '再生数' },
  { href: '#comment', label: 'コメント数' },
  { href: '#mylist', label: 'マイリスト数' },
  { href: '#length', label: '再生時間' },
  { href: '#date', label: '投稿日時' },
  { href: '#mylistrate', label: 'マイリスト率' },
  { href: '#title', label: 'タイトル' },
  { href: '#bitrate', label: 'ビットレート' },
];

export const StockTab: React.FC<StockTabProps> = ({
  active,
  onOpenContextMenu,
  onShowThumbnail,
  onHideThumbnail,
}) => {
  const [inputVal, setInputVal] = useState('');

  const handleAdd = () => {
    void NicoLiveStock.addStocks(inputVal);
    setInputVal('');
  };

  const totalTime = NicoLiveStock.getStockTime();
  const queueRemaining = NicoLiveStock.getQueueRemaining();
  const mylistGroups = NicoLiveMylist.getMylistList();

  let cumulativeSec = 0;
  const timings = NicoLiveStock.stock.map((item) => {
    const str = GetTimeString(cumulativeSec);
    cumulativeSec += Config['videoinfo-interval'] + item.length_ms / 1000;
    return str;
  });

  return (
    <div className={`tab-pane ${active ? 'active' : ''}`} id="tab-stock" role="tabpanel">
      <div id="tab-stock-body" className="flex flex-col h-full">
        <div className="flex items-center gap-1.5 flex-wrap px-2 py-0.5 bg-white border-b border-slate-200/80 shrink-0">
          <select
            id="sel-stock-set"
            className="field-select h-6 w-12"
            title="ストックセット"
            value={NicoLiveStock.setNo}
            onChange={(ev) => void NicoLiveStock.changeSet(Number(ev.target.value))}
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
                  id="btn-shuffle-stock"
                  type="button"
                  onClick={() => NicoLiveStock.shuffleStocks()}
                  className="btn btn-xs btn-primary-soft"
                >
                  シャッフル
                </button>
                <button
                  type="button"
                  className="btn btn-xs btn-primary-soft px-1.5"
                  aria-haspopup="true"
                  aria-expanded={open}
                  title="ストックメニュー"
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
                <div className="px-3 py-1.5 hover:bg-blue-50 transition-colors">
                  <label
                    className="flex items-center justify-between gap-2 text-[9pt] text-slate-700 cursor-pointer select-none"
                    title="ストックをランダム再生します"
                  >
                    <span>ランダム再生</span>
                    <input
                      id="play-stock-random"
                      type="checkbox"
                      className="field-checkbox"
                      checked={NicoLiveHelper.stockRandom}
                      onChange={(ev) => NicoLiveHelper.setStockRandom(ev.target.checked)}
                    />
                  </label>
                </div>
                <div className="dropdown-divider" />

                <div className="dropdown-submenu">
                  <button
                    type="button"
                    className="dropdown-item justify-between"
                    onClick={(ev) => ev.preventDefault()}
                  >
                    <span className="inline-flex items-center gap-2">
                      <svg
                        className="w-3.5 h-3.5 text-slate-500"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m3 8 4-4 4 4" />
                        <path d="M7 4v16" />
                        <path d="M11 12h4" />
                        <path d="M11 16h7" />
                        <path d="M11 20h10" />
                      </svg>
                      昇順
                    </span>
                    <svg
                      className="w-3 h-3 text-slate-400"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.25"
                    >
                      <path d="m9 18 6-6-6-6" />
                    </svg>
                  </button>
                  <div id="stock-sort-ascending-order" className="dropdown-menu">
                    {SORT_OPTIONS.map((opt) => (
                      <button
                        key={opt.href}
                        type="button"
                        className="dropdown-item"
                        onClick={() => {
                          close();
                          NicoLiveStock.sortStock(opt.href, 1);
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="dropdown-submenu">
                  <button
                    type="button"
                    className="dropdown-item justify-between"
                    onClick={(ev) => ev.preventDefault()}
                  >
                    <span className="inline-flex items-center gap-2">
                      <svg
                        className="w-3.5 h-3.5 text-slate-500"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m3 16 4 4 4-4" />
                        <path d="M7 20V4" />
                        <path d="M11 4h10" />
                        <path d="M11 8h7" />
                        <path d="M11 12h4" />
                      </svg>
                      降順
                    </span>
                    <svg
                      className="w-3 h-3 text-slate-400"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.25"
                    >
                      <path d="m9 18 6-6-6-6" />
                    </svg>
                  </button>
                  <div id="stock-sort-descending-order" className="dropdown-menu">
                    {SORT_OPTIONS.map((opt) => (
                      <button
                        key={opt.href}
                        type="button"
                        className="dropdown-item"
                        onClick={() => {
                          close();
                          NicoLiveStock.sortStock(opt.href, -1);
                        }}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="dropdown-divider" />
                <button
                  id="menu-stock-update-all"
                  type="button"
                  className="dropdown-item"
                  onClick={() => {
                    close();
                    NicoLiveStock.updateMovieInfoAll();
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
                    <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
                    <path d="M21 3v5h-5" />
                  </svg>
                  ストックの情報を全更新
                </button>
                <div className="dropdown-divider" />
                <button
                  id="menu-remove-played"
                  type="button"
                  className="dropdown-item dropdown-item-danger"
                  onClick={() => {
                    close();
                    NicoLiveStock.removePlayedStock();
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
                  再生済みを削除
                </button>
                <button
                  id="menu-remove-all-stock"
                  type="button"
                  className="dropdown-item dropdown-item-danger"
                  onClick={() => {
                    close();
                    NicoLiveStock.removeAllStocks();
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
                  ストックを全て削除
                </button>
              </>
            )}
          </Dropdown>

          <Dropdown
            title="マイリストから動画を追加します。"
            menuClassName="max-h-52 overflow-y-auto"
            renderTrigger={({ open, toggle }) => (
              <button
                type="button"
                className="btn btn-xs btn-secondary gap-1"
                aria-haspopup="true"
                aria-expanded={open}
                onClick={toggle}
              >
                マイリスト
                <svg
                  className="w-3 h-3 text-slate-400 pointer-events-none"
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
            )}
          >
            {({ close }) => (
              <div id="menu-stock-mylist">
                <button
                  type="button"
                  className="dropdown-item"
                  onClick={() => {
                    close();
                    void NicoLiveStock.addStockFromMylist('deflist');
                  }}
                >
                  あとで見る
                </button>
                <div className="dropdown-divider" />
                {mylistGroups.map((grp) => (
                  <button
                    key={String(grp.id)}
                    type="button"
                    className="dropdown-item"
                    onClick={() => {
                      close();
                      void NicoLiveStock.addStockFromMylist(grp.id);
                    }}
                  >
                    {grp.name}
                  </button>
                ))}
              </div>
            )}
          </Dropdown>

          <div className="flex items-center flex-1 min-w-[140px]">
            <input
              id="input-stock-video"
              type="text"
              className="field-input h-6 flex-1 min-w-0 rounded-r-none border-r-0"
              placeholder="動画ID または mylist/xxx..."
              value={inputVal}
              onChange={(ev) => setInputVal(ev.target.value)}
              onKeyDown={(ev) => {
                if (ev.key === 'Enter') handleAdd();
              }}
            />
            <button
              id="btn-add-stock"
              className="btn btn-xs btn-primary rounded-l-none shrink-0"
              type="button"
              onClick={handleAdd}
            >
              追加
            </button>
          </div>

          <span
            id="total-stock-time"
            className="text-[9pt] font-medium text-slate-500 bg-slate-100 rounded px-1.5 py-0.5 tabular-nums shrink-0"
          >
            {totalTime.min}分{totalTime.sec}秒
          </span>

          {queueRemaining > 0 && (
            <span
              id="stock-queue-status"
              className="inline-flex items-center gap-1.5 text-[9pt] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2 py-0.5"
            >
              <span>
                動画情報取得中:{' '}
                <strong id="stock-queue-remaining" className="tabular-nums">
                  {queueRemaining}
                </strong>
                件待機
              </span>
              <button
                id="btn-cancel-stock-queue"
                type="button"
                className="btn btn-xs btn-danger-soft h-5 px-1.5"
                title="ストックへの追加処理を中断します"
                onClick={() => NicoLiveStock.cancelQueue()}
              >
                中断
              </button>
            </span>
          )}
        </div>

        <div
          id="stock-view"
          className="flex1 bg-white"
          onDragEnter={(ev) => {
            ev.preventDefault();
            ev.stopPropagation();
          }}
          onDragOver={(ev) => {
            ev.preventDefault();
            ev.stopPropagation();
          }}
          onDrop={(ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            NicoLiveStock.dropToStock(ev.dataTransfer);
          }}
        >
          <table id="stock-table" className="video-list w-full border-collapse">
            <tbody id="stock-table-body">
              {NicoLiveStock.stock.map((vinfo, index) => {
                const isPinned = NicoLiveHelper.isPinnedNext('stock', vinfo.video_id);
                return (
                  <VideoListItem
                    key={`${vinfo.video_id}-${index}`}
                    vinfo={vinfo}
                    index={index}
                    mode="stock"
                    timingText={timings[index]}
                    isPinnedNext={isPinned}
                    onPlay={() => void NicoLiveStock.playVideo(index)}
                    onTogglePinNext={() => NicoLiveHelper.togglePinnedNext('stock', vinfo)}
                    onMoveUp={() => NicoLiveStock.moveUp(index)}
                    onMoveDown={() => NicoLiveStock.moveDown(index)}
                    onMoveTop={() => NicoLiveStock.moveTop(index)}
                    onMoveBottom={() => NicoLiveStock.moveBottom(index)}
                    onRemove={() => NicoLiveStock.removeStock(index)}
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
                          { type: 'item', key: 'to_request', label: 'リクエストにコピー' },
                          {
                            type: 'item',
                            key: 'add_mylist',
                            label: 'マイリストに追加',
                            children: VideoListHelper.buildMylistMenuItems(),
                          },
                          { type: 'item', key: 'reset_played', label: '再生済みの状態を切り替え' },
                          { type: 'separator' },
                          { type: 'item', key: 'copy_all', label: 'すべての動画IDをコピー' },
                          { type: 'item', key: 'save_all', label: 'ストックをファイルに保存' },
                          { type: 'separator' },
                          { type: 'item', key: 'profile', label: '投稿者プロフィール' },
                        ],
                        onSelect: (key, clickInfo) => {
                          NicoLiveStock.contextMenu(index, key, clickInfo);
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
