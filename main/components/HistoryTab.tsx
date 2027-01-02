import React, { useRef } from 'react';
import type { ContextMenuState } from '../../libs/components/ContextMenu';
import { FormatCommas, GetDateString, GetDateTimeString } from '../../libs/utils';
import { NicoLiveHistory } from '../history';
import { NicoLiveHelper } from '../nicolivehelper';
import { VideoListHelper } from '../videolisthelper';
import type { ThumbnailPreviewState } from './ThumbnailPreview';

interface HistoryTabProps {
  active: boolean;
  onOpenContextMenu: (menu: ContextMenuState) => void;
  onShowThumbnail: (preview: ThumbnailPreviewState) => void;
  onHideThumbnail: () => void;
}

export const HistoryTab: React.FC<HistoryTabProps> = ({
  active,
  onOpenContextMenu,
  onShowThumbnail,
  onHideThumbnail,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleCopySelectedVideoIds = () => {
    const el = textareaRef.current;
    if (!el) return;
    const selected = el.value.substring(el.selectionStart, el.selectionEnd);
    NicoLiveHistory.copySelectedVideoIdsFromText(selected);
  };

  return (
    <div className={`tab-pane ${active ? 'active' : ''}`} id="tab-history" role="tabpanel">
      <div id="tab-history-body" className="flex flex-col h-full">
        <div className="flex items-center justify-between gap-2 px-2 py-0.5 bg-white border-b border-slate-200/80 shrink-0">
          <div className="flex items-center gap-1.5">
            <select
              id="sel-history-display-type"
              className="field-select h-6"
              value={NicoLiveHistory.displayType}
              onChange={(ev) => NicoLiveHistory.setDisplayType(Number(ev.target.value) as 0 | 1)}
            >
              <option value={0}>テキスト表示</option>
              <option value={1}>リスト表示</option>
            </select>
            {NicoLiveHistory.displayType === 0 && (
              <button
                id="btn-copy-history-video-ids"
                type="button"
                className="btn btn-xs btn-secondary"
                onMouseDown={(ev) => ev.preventDefault()}
                onClick={handleCopySelectedVideoIds}
              >
                選択範囲の動画IDをコピー
              </button>
            )}
          </div>
          <button
            id="btn-clear-history"
            type="button"
            className="btn btn-xs btn-danger-soft"
            onClick={() => NicoLiveHistory.clearHistory()}
          >
            履歴を全て削除
          </button>
        </div>

        <div className="flex1 bg-white p-2">
          {NicoLiveHistory.displayType === 0 ? (
            <textarea
              ref={textareaRef}
              id="txt-play-history"
              className="field-textarea w-full h-full font-mono text-[9pt] resize-none"
              value={NicoLiveHistory.historyText}
              onChange={(ev) => NicoLiveHistory.setHistoryText(ev.target.value)}
            />
          ) : (
            <table id="tbl-play-history" className="video-list w-full border-collapse">
              <tbody id="tbl-play-history-body">
                {NicoLiveHistory.history.map((vinfo, index) => {
                  const highBitrateStr = String(vinfo.highbitrate ?? '');
                  const bitrateLabel =
                    highBitrateStr.length > 3
                      ? `${highBitrateStr.substring(0, highBitrateStr.length - 3)}k/${vinfo.movie_type}`
                      : `${highBitrateStr}k/${vinfo.movie_type}`;
                  const postedDate = GetDateString(vinfo.first_retrieve * 1000, true);
                  const propText = `投:${postedDate} 再:${FormatCommas(
                    vinfo.view_counter
                  )} コ:${FormatCommas(vinfo.comment_num)} マ:${FormatCommas(
                    vinfo.mylist_counter
                  )} 時間:${vinfo.length}`;

                  const isPinned = NicoLiveHelper.isPinnedNext('history', vinfo.video_id);

                  return (
                    <tr
                      key={`${vinfo.video_id}-${vinfo.play_time}-${index}`}
                      className={`nico-video-row border-b border-slate-200/80 hover:bg-blue-50/35 transition-colors ${isPinned ? 'bg-amber-50/45' : ''}`}
                      onContextMenu={(ev) => {
                        ev.preventDefault();
                        onOpenContextMenu({
                          x: ev.clientX,
                          y: ev.clientY,
                          items: [
                            { type: 'item', key: 'play', label: '再生する' },
                            ...(!vinfo.no_live_play || isPinned
                              ? [
                                  {
                                    type: 'item' as const,
                                    key: 'pin_next',
                                    label: isPinned
                                      ? '次再生の指定を解除'
                                      : '次に再生する動画に指定',
                                  },
                                ]
                              : []),
                            { type: 'separator' },
                            { type: 'item', key: 'copy', label: '動画IDをコピー' },
                            { type: 'item', key: 'copy_all', label: 'すべての動画IDをコピー' },
                            {
                              type: 'item',
                              key: 'add_mylist',
                              label: 'マイリストに追加',
                              children: VideoListHelper.buildMylistMenuItems(),
                            },
                            { type: 'separator' },
                            { type: 'item', key: 'profile', label: '投稿者プロフィール' },
                            { type: 'separator' },
                            {
                              type: 'item',
                              key: 'clear_stock_flag',
                              label: 'ストックの再生済みフラグをクリア',
                            },
                          ],
                          onSelect: (key, clickInfo) => {
                            NicoLiveHistory.contextMenu(index, key, clickInfo);
                          },
                        });
                      }}
                    >
                      <td className="p-2">
                        <div className="flex items-start gap-2.5">
                          <a
                            className="nico-link shrink-0"
                            href={`http://www.nicovideo.jp/watch/${vinfo.video_id}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <div className="relative rounded-md overflow-hidden border border-slate-200/80 bg-slate-100 shadow-2xs">
                              <img
                                className="nico-thumbnail block object-cover"
                                src={vinfo.thumbnail_url}
                                alt=""
                                onMouseOver={(ev) =>
                                  onShowThumbnail({
                                    videoId: vinfo.video_id,
                                    x: ev.clientX,
                                    y: ev.clientY,
                                  })
                                }
                                onMouseOut={onHideThumbnail}
                              />
                              <span className="nico-bitrate" style={{ display: 'none' }}>
                                {bitrateLabel}
                              </span>
                            </div>
                          </a>
                          <div className="flex-1 min-w-0">
                            <div className="nico-title text-[9pt] font-semibold text-slate-800 leading-snug break-words">
                              {vinfo.video_id} {vinfo.title}
                            </div>
                            <div className="nico-video-prop text-[9pt] text-slate-500 tabular-nums mt-0.5">
                              {propText}
                            </div>
                            <div className="nico-playtime text-[9pt] text-slate-400 tabular-nums mt-0.5">
                              再生日時:{GetDateTimeString(vinfo.play_time * 1000, 1)}
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
