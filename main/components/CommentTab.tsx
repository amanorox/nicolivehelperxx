import React, { useLayoutEffect, useRef, useState } from 'react';
import type { ContextMenuState } from '../../libs/components/ContextMenu';
import { GetDateTimeString } from '../../libs/utils';
import { getUserColorOption, NicoLiveComment, type DisplayedComment } from '../comment';
import { NicoLiveHelper } from '../nicolivehelper';
import { ListenerCommandPicker } from './ListenerCommandPicker';
import type { ThumbnailPreviewState } from './ThumbnailPreview';

interface CommentTabProps {
  active: boolean;
  onOpenContextMenu: (menu: ContextMenuState) => void;
  onShowThumbnail: (preview: ThumbnailPreviewState) => void;
  onHideThumbnail: () => void;
}

function getNgScoreColor(score: number): string | undefined {
  if (score <= -10000) return '#00000030';
  if (score <= -4800) return '#00000060';
  if (score <= -1000) return '#00000090';
  if (score < 0) return '#000000c0';
  return undefined;
}

function renderCommentBody(
  comment: DisplayedComment,
  onShowThumbnail: (preview: ThumbnailPreviewState) => void,
  onHideThumbnail: () => void
): React.ReactNode {
  const raw = comment.text_notag || '';
  const hasPrefixId = /(sm|nm|ss)\d+/.test(raw);
  const pattern =
    comment.premium !== 3 && !hasPrefixId
      ? /((?:sm|nm|ss)\d+|\d{10}|\r\n|\r|\n)/g
      : /((?:sm|nm|ss)\d+|\r\n|\r|\n)/g;

  const parts = raw.split(pattern);
  return parts.map((part, idx) => {
    if (part === '\r\n' || part === '\r' || part === '\n') {
      return <br key={idx} />;
    }
    if (
      /^(sm|nm|ss)\d+$/.test(part) ||
      (comment.premium !== 3 && !hasPrefixId && /^\d{10}$/.test(part))
    ) {
      return (
        <a
          key={idx}
          target="_blank"
          rel="noreferrer"
          href={`http://www.nicovideo.jp/watch/${part}`}
          onMouseOver={(ev) => onShowThumbnail({ videoId: part, x: ev.clientX, y: ev.clientY })}
          onMouseOut={onHideThumbnail}
        >
          {part}
        </a>
      );
    }
    // 長文を途中改行できるように <wbr> を埋め込む
    if (part.length > 35) {
      const chunks: React.ReactNode[] = [];
      for (let i = 0; i < part.length; i += 35) {
        chunks.push(part.slice(i, i + 35));
        if (i + 35 < part.length) {
          chunks.push(<wbr key={`${idx}-w-${i}`} />);
        }
      }
      return <React.Fragment key={idx}>{chunks}</React.Fragment>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export const CommentTab: React.FC<CommentTabProps> = ({
  active,
  onOpenContextMenu,
  onShowThumbnail,
  onHideThumbnail,
}) => {
  const [casterCommand, setCasterCommand] = useState('');
  const [listenerCommand, setListenerCommand] = useState('');
  const [commentInput, setCommentInput] = useState('');
  const commentViewRef = useRef<HTMLDivElement>(null);
  const firstRowRef = useRef<HTMLTableRowElement>(null);
  const prevTopUidRef = useRef<number | null>(null);

  const isListenerComment = NicoLiveComment.commentType === 1;
  const comments = NicoLiveComment.displayedComments;
  const topComment = comments[0];

  useLayoutEffect(() => {
    if (!topComment) return;
    if (
      prevTopUidRef.current !== null &&
      topComment._uid !== prevTopUidRef.current &&
      topComment.date >= NicoLiveHelper.connecttime
    ) {
      const container = commentViewRef.current;
      const firstRow = firstRowRef.current;
      if (container && firstRow && container.scrollTop !== 0) {
        container.scrollTop += firstRow.clientHeight;
      }
    }
    prevTopUidRef.current = topComment._uid;
  }, [topComment]);

  const handleSend = () => {
    if (!commentInput) return;
    NicoLiveComment.sendCommentCore(
      commentInput,
      isListenerComment ? listenerCommand : casterCommand
    );
    NicoLiveComment.recordAutocomplete(commentInput);
    setCommentInput('');
  };

  return (
    <div className={`tab-pane ${active ? 'active' : ''}`} id="tab-comment" role="tabpanel">
      <div id="tab-comment-body" className="flex flex-col h-full">
        <div className="flex items-center gap-1.5 px-2 py-0.5 bg-white border-b border-slate-200/80 shrink-0">
          <select
            id="type-of-comment"
            className="field-select h-6 shrink-0"
            value={NicoLiveComment.commentType}
            onChange={(ev) => NicoLiveComment.setCommentType(Number(ev.target.value) as 0 | 1)}
          >
            <option value={0}>運営</option>
            <option value={1}>視聴者</option>
          </select>
          <div className="flex items-center flex-1 min-w-0">
            {isListenerComment ? (
              <ListenerCommandPicker value={listenerCommand} onChange={setListenerCommand} />
            ) : (
              <input
                id="comment-command"
                className="field-input h-6 rounded-r-none border-r-0 w-24 shrink-0"
                type="text"
                autoComplete="on"
                list="comment-command-autocomplete"
                placeholder="コマンド"
                value={casterCommand}
                onChange={(ev) => setCasterCommand(ev.target.value)}
              />
            )}
            <input
              id="txt-input-comment"
              className="field-input h-6 rounded-none border-r-0 flex-1 min-w-0"
              name="comment"
              maxLength={1024}
              autoComplete="on"
              list="comment-autocomplete"
              placeholder="コメントを入力してください..."
              value={commentInput}
              onChange={(ev) => setCommentInput(ev.target.value)}
              onKeyDown={(ev) => {
                if (ev.key === 'Enter') handleSend();
              }}
            />
            <button
              id="btn-send-comment"
              className="btn btn-xs btn-primary rounded-l-none shrink-0"
              type="button"
              onClick={handleSend}
            >
              送信
            </button>
          </div>
          <datalist id="comment-command-autocomplete">
            <option value="" />
            <option value="">--- 放送者 ---</option>
            <option value="se1">se1</option>
            <option value="se2">se2</option>
            <option value="hidden">hidden</option>
            <option value="">--- 通常 ---</option>
            <option value="cyan big">cyan big</option>
            <option value="shita">shita</option>
            <option value="green shita small">green shita small</option>
            <option value="orange">orange</option>
            <option value="">--- プレミアム ---</option>
            <option value="marineblue">marineblue</option>
            <option value="passionorange">passionorange</option>
            <option value="elementalgreen ue">elementalgreen ue</option>
            <option value="truered shita small">truered shita small</option>
            <option value="niconicowhite big">niconicowhite big</option>
          </datalist>
          <datalist id="comment-autocomplete">
            {NicoLiveComment.autocompleteHistory.map((item, idx) => (
              <option key={`${item}-${idx}`} value={item} />
            ))}
          </datalist>
        </div>
        <div id="comment-view" ref={commentViewRef} className="flex1 bg-white">
          <table id="comment-table" className="w-full border-collapse">
            <tbody>
              {comments.map((comment, idx) => {
                const displayName =
                  comment.name ||
                  NicoLiveComment.getKotehan(comment.user_id) ||
                  comment.user_id;
                const ngColor = getNgScoreColor(comment.score);
                const isCasterComment =
                  comment.premium === 2 || comment.premium === 3 || comment.premium === 7;
                const userColor = isCasterComment
                  ? ''
                  : NicoLiveComment.getUserColor(comment.user_id);
                const userColorOption = userColor ? getUserColorOption(userColor) : undefined;
                const rowClassName = userColorOption?.commentBg ? '' : comment.rowClassName;
                const rowBgColor = userColorOption?.commentBg ?? comment.rowBgColor;

                return (
                  <tr
                    key={comment._uid}
                    ref={idx === 0 ? firstRowRef : undefined}
                    className={rowClassName}
                    style={{
                      color: ngColor,
                      backgroundColor: rowBgColor,
                    }}
                  >
                    <td
                      style={
                        userColorOption?.accent
                          ? { borderLeft: `3px solid ${userColorOption.accent}` }
                          : undefined
                      }
                    >
                      {comment.no}
                    </td>
                    <td className={comment.yourpost ? 'nico_yourpost' : undefined}>
                      <span
                        className="comment_username cursor-default"
                        title={displayName}
                        onContextMenu={(ev) => {
                          ev.preventDefault();
                          const isNumericUser = Number(comment.user_id) > 0;
                          onOpenContextMenu({
                            x: ev.clientX,
                            y: ev.clientY,
                            items: [
                              {
                                type: 'header',
                                key: 'user_id',
                                label: `${comment.no}. ID=${comment.user_id}`,
                              },
                              { type: 'item', key: 'set_kotehan', label: 'コテハン設定' },
                              {
                                type: 'item',
                                key: 'profile',
                                label: 'プロフィールを開く',
                                disabled: !isNumericUser,
                              },
                              {
                                type: 'item',
                                key: 'set_reflection',
                                label: 'コメントリフレクション登録',
                              },
                            ],
                            onSelect: (key) => {
                              void NicoLiveComment.contextMenu(comment.user_id, key);
                            },
                          });
                        }}
                      >
                        {displayName}
                      </span>
                    </td>
                    <td style={{ width: '100%' }}>
                      {renderCommentBody(comment, onShowThumbnail, onHideThumbnail)}
                    </td>
                    <td>{GetDateTimeString(comment.date * 1000)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
