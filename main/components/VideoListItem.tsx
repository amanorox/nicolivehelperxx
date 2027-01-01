import React, { useState } from 'react';
import { FormatCommas, GetDateString } from '../../libs/utils';
import type { VideoInformation } from '../datastruct';
import type { ThumbnailPreviewState } from './ThumbnailPreview';

interface VideoListItemProps {
  vinfo: VideoInformation;
  index: number;
  mode: 'request' | 'stock';
  timingText: string;
  isPinnedNext?: boolean;
  onPlay: () => void;
  onTogglePinNext?: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onMoveTop: () => void;
  onMoveBottom: () => void;
  onRemove: () => void;
  onRowContextMenu: (ev: React.MouseEvent) => void;
  onRemoveContextMenu: (ev: React.MouseEvent) => void;
  onRightsCodeContextMenu?: (ev: React.MouseEvent) => void;
  onShowThumbnail: (preview: ThumbnailPreviewState) => void;
  onHideThumbnail: () => void;
}

export const VideoListItem: React.FC<VideoListItemProps> = ({
  vinfo,
  index,
  mode,
  timingText,
  isPinnedNext = false,
  onPlay,
  onTogglePinNext,
  onMoveUp,
  onMoveDown,
  onMoveTop,
  onMoveBottom,
  onRemove,
  onRowContextMenu,
  onRemoveContextMenu,
  onRightsCodeContextMenu,
  onShowThumbnail,
  onHideThumbnail,
}) => {
  const [detailsOpen, setDetailsOpen] = useState(false);

  const highBitrateStr = String(vinfo.highbitrate ?? '');
  const bitrateLabel =
    highBitrateStr.length > 3
      ? `${highBitrateStr.substring(0, highBitrateStr.length - 3)}k/${vinfo.movie_type}`
      : `${highBitrateStr}k/${vinfo.movie_type}`;

  const postedDate = GetDateString(vinfo.first_retrieve * 1000, true);
  const propText = `投:${postedDate} 再:${FormatCommas(vinfo.view_counter)} コ:${FormatCommas(
    vinfo.comment_num
  )} マ:${FormatCommas(vinfo.mylist_counter)} 時間:${vinfo.length}`;

  const descParts = (vinfo.description || '').split(/(mylist\/\d+|sm\d+|nm\d+)/);
  const jpTags = vinfo.tags?.['jp'] || [];
  const jpTagsLocked = vinfo.tags_locked?.['jp'] || [];

  const rowClasses = [
    'nico-video-row border-b border-slate-200/80 hover:bg-blue-50/35 transition-colors',
    vinfo.is_played ? 'video_played' : '',
    vinfo.is_self_request ? 'self_request' : '',
    isPinnedNext ? 'bg-amber-50/45' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const titleClasses = [
    'nico-title text-[9pt] font-semibold text-slate-800 leading-snug break-words',
    vinfo.no_live_play ? 'no_live_play' : '',
    vinfo.is_self_request ? 'self_request' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <tr
      className={rowClasses}
      title={mode === 'request' ? `#${index + 1}` : undefined}
      onContextMenu={onRowContextMenu}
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
                  onShowThumbnail({ videoId: vinfo.video_id, x: ev.clientX, y: ev.clientY })
                }
                onMouseOut={onHideThumbnail}
              />
              <span className="nico-bitrate" style={{ display: 'none' }}>
                {bitrateLabel}
              </span>
            </div>
          </a>
          <div className="flex-1 min-w-0">
            <div className={titleClasses}>
              {vinfo.video_id} {vinfo.title}
              {isPinnedNext && (
                <span className="inline-block ml-1.5 px-1.5 py-0 text-[8pt] font-semibold text-amber-800 bg-amber-100 border border-amber-300/80 rounded-full align-middle">
                  次指定
                </span>
              )}
            </div>
            <div className="nico-video-prop text-[9pt] text-slate-500 tabular-nums mt-0.5">
              {propText}
            </div>
          </div>
        </div>

        {detailsOpen && (
          <div className="nico-details mt-2 rounded-md bg-slate-50 border border-slate-200/80 p-2 text-[9pt] text-slate-600">
            <div className="nico-description leading-relaxed break-words">
              <div>
                {descParts.map((s, i) => {
                  if (s.match(/^mylist\/\d+$/)) {
                    return (
                      <a
                        key={i}
                        href={`http://www.nicovideo.jp/${s}`}
                        target="_blank"
                        rel="noreferrer"
                        className="underline"
                      >
                        {s}
                      </a>
                    );
                  }
                  if (s.match(/^(sm|nm|ss)\d+$/)) {
                    return (
                      <a
                        key={i}
                        href={`http://www.nicovideo.jp/watch/${s}`}
                        target="_blank"
                        rel="noreferrer"
                        className="underline"
                        onMouseOver={(ev) =>
                          onShowThumbnail({ videoId: s, x: ev.clientX, y: ev.clientY })
                        }
                        onMouseOut={onHideThumbnail}
                      >
                        {s}
                      </a>
                    );
                  }
                  return <React.Fragment key={i}>{s}</React.Fragment>;
                })}
              </div>
            </div>
            <hr className="my-1.5 border-dashed border-slate-200" />
            <div className="nico-tags flex flex-wrap gap-1">
              {jpTags.map((tag, idx) => (
                <span key={`${tag}-${idx}`} className="badge-tag">
                  {tag}
                  {jpTagsLocked[idx] && (
                    <span
                      className="inline-flex items-center text-amber-600"
                      aria-hidden="true"
                      title="ロックされたタグ"
                    >
                      <svg
                        className="w-2.5 h-2.5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                    </span>
                  )}
                </span>
              ))}
            </div>
          </div>
        )}

        <div
          className="btn-toolbar flex items-center gap-1.5 flex-wrap mt-2"
          role="toolbar"
          aria-label="動画操作ツールバー"
        >
          <button type="button" className="btn btn-xs btn-primary-soft" onClick={onPlay}>
            <svg className="w-3 h-3 pointer-events-none" viewBox="0 0 24 24" fill="currentColor">
              <polygon points="6 4 20 12 6 20 6 4" />
            </svg>
            再生
          </button>

          {onTogglePinNext && (
            <button
              type="button"
              className={`btn btn-xs ${isPinnedNext ? 'btn-warning-soft' : 'btn-secondary'}`}
              disabled={Boolean(vinfo.no_live_play) && !isPinnedNext}
              title={isPinnedNext ? '次再生の指定を解除' : '次に再生する動画として指定'}
              onClick={onTogglePinNext}
            >
              {isPinnedNext ? '次指定中' : '次へ'}
            </button>
          )}

          <div className="btn-group" role="group" aria-label="順序移動">
            <button
              type="button"
              className="btn btn-xs btn-secondary px-1.5"
              title="1つ上へ"
              onClick={onMoveUp}
            >
              <svg
                className="w-3 h-3 pointer-events-none"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m18 15-6-6-6 6" />
              </svg>
            </button>
            <button
              type="button"
              className="btn btn-xs btn-secondary px-1.5"
              title="1つ下へ"
              onClick={onMoveDown}
            >
              <svg
                className="w-3 h-3 pointer-events-none"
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
            <button
              type="button"
              className="btn btn-xs btn-secondary px-1.5"
              title="先頭へ"
              onClick={onMoveTop}
            >
              <svg
                className="w-3 h-3 pointer-events-none"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m17 11-5-5-5 5" />
                <path d="m17 18-5-5-5 5" />
              </svg>
            </button>
            <button
              type="button"
              className="btn btn-xs btn-secondary px-1.5"
              title="末尾へ"
              onClick={onMoveBottom}
            >
              <svg
                className="w-3 h-3 pointer-events-none"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m7 6 5 5 5-5" />
                <path d="m7 13 5 5 5-5" />
              </svg>
            </button>
          </div>

          <button
            className="btn btn-xs btn-info-soft btn-nico-details"
            type="button"
            aria-expanded={detailsOpen}
            onClick={() => setDetailsOpen((prev) => !prev)}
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
              <line x1="8" y1="6" x2="21" y2="6" />
              <line x1="8" y1="12" x2="21" y2="12" />
              <line x1="8" y1="18" x2="21" y2="18" />
              <line x1="3" y1="6" x2="3.01" y2="6" />
              <line x1="3" y1="12" x2="3.01" y2="12" />
              <line x1="3" y1="18" x2="3.01" y2="18" />
            </svg>
            詳細
          </button>

          {mode === 'request' && vinfo.request_user_id && vinfo.request_user_id !== '0' && (
            <>
              <span
                className="request-user text-[9pt] font-medium text-slate-600"
                title={`ID:${vinfo.request_user_id} の ${vinfo.request_counter ?? 0}回目のリクエストです`}
              >
                {vinfo.request_user_id}
              </span>
              <span className="request-counter text-[9pt] text-slate-400 tabular-nums">
                ({vinfo.request_counter ?? 0})
              </span>
            </>
          )}

          {vinfo.rights_code && (
            <span
              className="rights-code text-[9pt] font-mono text-amber-700 bg-amber-50 rounded px-1 cursor-default"
              onContextMenu={(ev) => {
                if (onRightsCodeContextMenu) {
                  ev.stopPropagation();
                  onRightsCodeContextMenu(ev);
                }
              }}
            >
              {vinfo.rights_code}
            </span>
          )}

          <div className="flex-1" />

          <div className="inline-flex items-center gap-1.5 text-[9pt] text-slate-500 tabular-nums">
            {mode === 'stock' && (
              <span className="nico-index font-semibold text-slate-600">#{index + 1}</span>
            )}
            {mode === 'request' && vinfo.comment_no ? (
              <span className="nico-comment_no text-slate-400">C#{vinfo.comment_no}</span>
            ) : null}
            <span className="nico-timing font-medium text-blue-700 bg-blue-50/80 rounded px-1.5 py-0.5">
              +{timingText}
            </span>
          </div>

          <button
            type="button"
            className="btn btn-xs btn-danger-soft btn-remove"
            onClick={onRemove}
            onContextMenu={(ev) => {
              ev.stopPropagation();
              onRemoveContextMenu(ev);
            }}
          >
            <svg
              className="w-3 h-3 pointer-events-none"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
            削除
          </button>
        </div>
      </td>
    </tr>
  );
};
