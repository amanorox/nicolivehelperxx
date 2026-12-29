/*
 Copyright (c) 2017-2026 amano <amano@miku39.jp>

 Permission is hereby granted, free of charge, to any person obtaining a copy
 of this software and associated documentation files (the "Software"), to deal
 in the Software without restriction, including without limitation the rights
 to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 copies of the Software, and to permit persons to whom the Software is
 furnished to do so, subject to the following conditions:

 The above copyright notice and this permission notice shall be included in
 all copies or substantial portions of the Software.

 THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 THE SOFTWARE.
 */

import React, { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import browser from 'webextension-polyfill';
import '../../styles/input.css';
import './videodb.css';
import { ContextMenu, type ContextMenuState } from '../../libs/components/ContextMenu';
import { Dropdown } from '../../libs/components/Dropdown';
import { NicoApi } from '../../libs/nicoapi';
import {
  CopyToClipboard,
  FormatCommas,
  GetDateString,
  SaveText,
  ShuffleArray,
} from '../../libs/utils';
import { getOpenerBridge } from '../bridge';
import type { SearchCondition, VideoInformation } from '../datastruct';
import { getVideoInfo, sortVideoList } from '../nicolivehelper';
import { DB, buildSearchFilters, type NicoVideoDatabaseInstance } from './initdb';

interface CondLine extends SearchCondition {
  _uid: number;
}

let condUidSeq = 1;
const createCondLine = (cond?: Partial<SearchCondition>): CondLine => ({
  _uid: condUidSeq++,
  type: cond?.type ?? 'title',
  cond: cond?.cond ?? 'include',
  value: cond?.value ?? '',
});

const VideoDBPage: React.FC = () => {
  const dbRef = useRef<NicoVideoDatabaseInstance | null>(null);
  const abortedRef = useRef(false);
  const lastIndexRef = useRef<number>(0);

  const [inputVideo, setInputVideo] = useState('');
  const [adding, setAdding] = useState(false);
  const [conditions, setConditions] = useState<CondLine[]>(() => [createCondLine()]);
  const [displayNum, setDisplayNum] = useState(10);
  const [sortType, setSortType] = useState(6);
  const [sortOrder, setSortOrder] = useState(1);
  const [savedSearchNames, setSavedSearchNames] = useState<string[]>([]);
  const [selectedSavedSearch, setSelectedSavedSearch] = useState('');
  const [searchResult, setSearchResult] = useState<VideoInformation[]>([]);
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());
  const [infoText, setInfoText] = useState('');
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  const loadSavedSearch = async () => {
    const result = await browser.storage.local.get('saved-search');
    const saved = (result['saved-search'] as Record<string, SearchCondition[]> | undefined) || {};
    setSavedSearchNames(Object.keys(saved));
  };

  useEffect(() => {
    console.log('Video database init.');
    const db = DB.initDB();
    dbRef.current = db;
    void loadSavedSearch();
    void db.videodb.count().then((n) => {
      setInfoText(`動画DBには${n}件あります`);
    });
  }, []);

  const addVideosFromString = async (rawInput: string) => {
    if (rawInput.length < 3 || !dbRef.current) return;

    abortedRef.current = false;
    setAdding(true);

    let ids: string[] = [];
    const matchedIds = rawInput.match(/(sm|nm|so)\d+|\d{10}/g);
    if (matchedIds) {
      ids = ids.concat(matchedIds);
    }

    const mylists = rawInput.match(/mylist\/\d+/g);
    if (mylists) {
      setInfoText('マイリストを取得しています...');
      for (const mylist of mylists) {
        if (abortedRef.current) break;
        const idMatch = mylist.match(/mylist\/(\d+)/);
        if (!idMatch) continue;

        const result = await NicoApi.getMylist_v2(idMatch[1]);
        if (result.ok) {
          const mylistobj = JSON.parse(result.text);
          console.log(mylistobj);
          for (const item of mylistobj.data.mylist.items) {
            ids.push(item.video.id);
          }
        }
      }
    }

    const total = ids.length;
    let count = 0;
    let success = 0;
    let failed = 0;

    for (const id of ids) {
      if (abortedRef.current) {
        setInfoText(
          `中断しました (${count}/${total}件処理 / 成功:${success} 失敗:${failed})`
        );
        break;
      }

      count++;
      setInfoText(`動画を追加/更新しています... (${count}/${total})`);
      try {
        const vinfo = await getVideoInfo(id);
        await dbRef.current.videodb.put(vinfo);
        success++;
        console.log(`${id}を追加しました`);
      } catch {
        failed++;
        console.log(`動画DBに追加失敗: ${id}`);
      }
    }

    if (!abortedRef.current) {
      setInfoText(`DB追加/更新完了しました (${total}件中 成功:${success} 失敗:${failed})`);
      setInputVideo('');
    }

    setAdding(false);
  };

  const handleAbort = () => {
    abortedRef.current = true;
    setInfoText('中断しています...');
  };

  const runSearch = async (
    condsToUse: SearchCondition[] = conditions,
    limitVal = displayNum,
    sortTypeVal = sortType,
    sortOrderVal = sortOrder
  ) => {
    if (!dbRef.current) return;
    setInfoText('検索しています...');

    const filter_func = buildSearchFilters(condsToUse);
    let result = await dbRef.current.videodb
      .filter((item) => {
        for (const f of filter_func) {
          if (!f(item)) return false;
        }
        return true;
      })
      .toArray();

    if (sortOrderVal !== 0) {
      sortVideoList(result, sortTypeVal, sortOrderVal);
    } else {
      ShuffleArray(result);
    }

    result = result.slice(0, limitVal);
    console.log(result);
    setInfoText(`${result.length}件見つかりました。`);
    setSearchResult(result);
    setSelectedIndices(new Set());
  };

  const handleSaveSearchCondition = async () => {
    const name = window.prompt('検索条件に名前を指定してください');
    if (!name) return;

    const toSave: SearchCondition[] = conditions.map(({ type, cond, value }) => ({
      type,
      cond,
      value,
    }));

    const result = await browser.storage.local.get('saved-search');
    const saved = (result['saved-search'] as Record<string, SearchCondition[]> | undefined) || {};
    saved[name] = toSave;
    await browser.storage.local.set({ 'saved-search': saved });
    await loadSavedSearch();
  };

  const handleRemoveSavedSearch = async () => {
    if (!selectedSavedSearch) return;
    const result = await browser.storage.local.get('saved-search');
    const saved = (result['saved-search'] as Record<string, SearchCondition[]> | undefined) || {};
    delete saved[selectedSavedSearch];
    await browser.storage.local.set({ 'saved-search': saved });
    setSelectedSavedSearch('');
    await loadSavedSearch();
  };

  const handleExecSavedSearch = async (key: string) => {
    setSelectedSavedSearch(key);
    if (!key) return;
    const result = await browser.storage.local.get('saved-search');
    const saved = (result['saved-search'] as Record<string, SearchCondition[]> | undefined) || {};
    const savedConds = saved[key];
    if (!savedConds || savedConds.length === 0) return;
    const nextConds = savedConds.map((c) => createCondLine(c));
    setConditions(nextConds);
    await runSearch(savedConds);
  };

  const handleRowClick = (ev: React.MouseEvent, index: number) => {
    let next: Set<number>;
    if (ev.metaKey || ev.ctrlKey) {
      next = new Set(selectedIndices);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
        lastIndexRef.current = index;
      }
    } else if (ev.shiftKey) {
      next = new Set(selectedIndices);
      const start = Math.min(lastIndexRef.current, index);
      const end = Math.max(lastIndexRef.current, index);
      for (let i = start; i <= end; i++) {
        next.add(i);
      }
    } else {
      next = new Set([index]);
      lastIndexRef.current = index;
    }
    setSelectedIndices(next);
    setInfoText(`選択: ${next.size}`);
  };

  const getSelectedOrdered = (): VideoInformation[] => {
    return Array.from(selectedIndices)
      .sort((a, b) => a - b)
      .map((i) => searchResult[i])
      .filter((v): v is VideoInformation => Boolean(v));
  };

  const copySelected = (type: 0 | 1 | 2) => {
    const selected = getSelectedOrdered();
    let str = '';
    for (const v of selected) {
      switch (type) {
        case 0:
          str += v.video_id + '\n';
          break;
        case 1:
          str += v.title + '\n';
          break;
        case 2:
          str += v.video_id + '\t' + v.title + '\n';
          break;
      }
    }
    CopyToClipboard(str);
  };

  const saveToFile = () => {
    let str = '';
    for (const v of searchResult) {
      str += v.video_id + '\t' + v.title + '\r\n';
    }
    SaveText('videodb.txt', str);
  };

  const addToStock = () => {
    const selected = getSelectedOrdered();
    const str = selected.map((v) => v.video_id).join(' ') + (selected.length ? ' ' : '');
    void getOpenerBridge()?.NicoLiveStock.addStocks(str);
  };

  const deleteSelected = async () => {
    if (!window.confirm('選択した動画を動画DBから削除しますか?')) return;
    if (!dbRef.current) return;
    const selected = getSelectedOrdered();
    const ids = selected.map((v) => v.video_id);
    await dbRef.current.videodb.bulkDelete(ids);
    const idSet = new Set(ids);
    setSearchResult((prev) => prev.filter((v) => !idSet.has(v.video_id)));
    setSelectedIndices(new Set());
  };

  const handleDropResult = (ev: React.DragEvent) => {
    ev.preventDefault();
    const dt = ev.dataTransfer;
    if (dt.items) {
      for (let i = 0; i < dt.items.length; i++) {
        const item = dt.items[i];
        if (item.kind === 'string' && item.type === 'text/plain') {
          item.getAsString((str) => {
            setInputVideo(str);
            void addVideosFromString(str);
          });
        } else if (item.kind === 'file') {
          const file = item.getAsFile();
          if (file && file.name.match(/\.txt$/i)) {
            const reader = new FileReader();
            reader.onload = (loadEv) => {
              const txt = String(loadEv.target?.result ?? '');
              setInputVideo(txt);
              void addVideosFromString(txt);
            };
            reader.readAsText(file);
          }
        }
      }
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-50 text-slate-900">
      {/* トップ登録バー */}
      <div className="bg-white border-b border-slate-200 px-3 py-2 flex flex-col gap-2 shrink-0">
        <div className="flex items-center gap-1.5">
          <input
            id="input-video"
            className="field-input flex-1 min-w-0"
            type="text"
            placeholder="動画ID または mylist/xxx を入力してDBへ追加／更新..."
            disabled={adding}
            value={inputVideo}
            onChange={(ev) => setInputVideo(ev.target.value)}
          />
          <button
            id="btn-add-db"
            type="button"
            disabled={adding}
            onClick={() => void addVideosFromString(inputVideo)}
            className="btn btn-sm btn-primary"
          >
            追加／更新
          </button>
          {adding && (
            <button
              id="btn-abort-db"
              type="button"
              onClick={handleAbort}
              className="btn btn-sm btn-danger"
            >
              中断
            </button>
          )}
        </div>

        {/* 検索条件ビルダ */}
        <div id="db-condition" className="flex flex-col gap-1.5">
          {conditions.map((line, idx) => (
            <div key={line._uid} className="cond-line flex items-center gap-1.5">
              <select
                className="search-type field-select"
                value={line.type}
                onChange={(ev) => {
                  const val = ev.target.value;
                  setConditions((prev) =>
                    prev.map((c, i) => (i === idx ? { ...c, type: val } : c))
                  );
                }}
              >
                <option value="title">タイトル</option>
                <option value="length_ms">時間(秒)</option>
                <option value="view_counter">再生数</option>
                <option value="comment_num">コメント数</option>
                <option value="mylist_counter">マイリスト数</option>
                <option value="tags_array">タグ</option>
                <option value="first_retrieve">投稿日</option>
                <option value="video_id">動画ID</option>
                <option value="description">詳細</option>
              </select>

              <select
                className="search-cond field-select"
                value={line.cond}
                onChange={(ev) => {
                  const val = ev.target.value;
                  setConditions((prev) =>
                    prev.map((c, i) => (i === idx ? { ...c, cond: val } : c))
                  );
                }}
              >
                <option value="include">含む</option>
                <option value="exclude">含まない</option>
                <option value="greater_than">以上(以後)</option>
                <option value="equal">同じ</option>
                <option value="less_than">以下(以前)</option>
              </select>

              <input
                className="search-value field-input flex-1 min-w-0"
                type="text"
                placeholder="検索値..."
                value={line.value}
                onChange={(ev) => {
                  const val = ev.target.value;
                  setConditions((prev) =>
                    prev.map((c, i) => (i === idx ? { ...c, value: val } : c))
                  );
                }}
                onKeyDown={(ev) => {
                  if (ev.key === 'Enter') void runSearch();
                }}
              />

              <button
                type="button"
                className="btn-add-cond btn btn-sm btn-secondary w-7 px-0"
                title="条件を追加"
                onClick={() => setConditions((prev) => [...prev, createCondLine()])}
              >
                +
              </button>
              <button
                type="button"
                className="btn-remove-cond btn btn-sm btn-danger-soft w-7 px-0"
                title="条件を削除"
                onClick={() => {
                  if (conditions.length <= 1) return;
                  setConditions((prev) => prev.filter((_, i) => i !== idx));
                }}
              >
                -
              </button>
            </div>
          ))}
        </div>

        {/* 検索・並び替えコントロール */}
        <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
          <select
            id="display-num"
            className="field-select"
            value={displayNum}
            onChange={(ev) => setDisplayNum(Number(ev.target.value))}
          >
            <option value={10}>10件</option>
            <option value={50}>50件</option>
            <option value={100}>100件</option>
            <option value={500}>500件</option>
            <option value={1000}>1000件</option>
            <option value={99999999}>すべて</option>
          </select>
          <select
            id="sort-type"
            className="field-select"
            value={sortType}
            onChange={(ev) => setSortType(Number(ev.target.value))}
          >
            <option value={6}>タイトル</option>
            <option value={3}>再生時間</option>
            <option value={0}>再生数</option>
            <option value={1}>コメント数</option>
            <option value={2}>マイリスト数</option>
            <option value={4}>投稿日</option>
          </select>
          <select
            id="sort-order"
            className="field-select"
            value={sortOrder}
            onChange={(ev) => setSortOrder(Number(ev.target.value))}
          >
            <option value={1}>昇順</option>
            <option value={-1}>降順</option>
            <option value={0}>ランダム</option>
          </select>
          <button
            id="btn-search"
            type="button"
            onClick={() => void runSearch()}
            className="btn btn-sm btn-primary"
          >
            <svg
              className="w-3.5 h-3.5 pointer-events-none"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.25"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            検索
          </button>

          <Dropdown
            className="btn-group"
            renderTrigger={({ open, toggle }) => (
              <>
                <button
                  id="btn-save"
                  type="button"
                  onClick={() => void handleSaveSearchCondition()}
                  className="btn btn-sm btn-secondary"
                >
                  検索条件を保存
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-secondary px-1.5"
                  aria-haspopup="true"
                  aria-expanded={open}
                  title="保存済み検索メニュー"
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
              <button
                id="btn-remove-saved-search"
                type="button"
                className="dropdown-item dropdown-item-danger"
                onClick={() => {
                  close();
                  void handleRemoveSavedSearch();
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
                保存した検索条件を削除
              </button>
            )}
          </Dropdown>

          <select
            id="saved-search"
            className="field-select flex-1 min-w-[130px]"
            value={selectedSavedSearch}
            onChange={(ev) => void handleExecSavedSearch(ev.target.value)}
          >
            <option value="">保存された検索</option>
            {savedSearchNames.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 結果テーブル */}
      <div
        id="db-result"
        className="flex-1 min-h-0 overflow-auto bg-white"
        onDragEnter={(ev) => ev.preventDefault()}
        onDragOver={(ev) => ev.preventDefault()}
        onDrop={handleDropResult}
      >
        <table id="tbl-result" className="w-full border-collapse">
          <tbody>
            {searchResult.map((item, idx) => {
              const posteddate = GetDateString(item.first_retrieve * 1000, true);
              const min = Math.trunc(item.length_ms / 1000 / 60);
              const sec = Math.trunc((item.length_ms / 1000) % 60);
              const isSelected = selectedIndices.has(idx);
              const isDeleted = item.deleted !== undefined && item.deleted !== 0;

              return (
                <tr
                  key={`${item.video_id}-${idx}`}
                  draggable
                  onClick={(ev) => handleRowClick(ev, idx)}
                  onContextMenu={(ev) => {
                    ev.preventDefault();
                    if (!selectedIndices.has(idx)) {
                      setSelectedIndices(new Set([idx]));
                      lastIndexRef.current = idx;
                    }
                    setContextMenu({
                      x: ev.clientX,
                      y: ev.clientY,
                      items: [
                        {
                          type: 'item',
                          key: 'copy',
                          label: '選択した動画をコピー',
                          children: [
                            { type: 'item', key: 'copy_vid', label: '動画ID' },
                            { type: 'item', key: 'copy_title', label: 'タイトル' },
                            { type: 'item', key: 'copy_vid_title', label: '動画ID＋タイトル' },
                          ],
                        },
                        { type: 'item', key: 'stock', label: '選択した動画をストックに追加' },
                        { type: 'separator' },
                        {
                          type: 'item',
                          key: 'delete',
                          label: '選択した動画を削除',
                          danger: true,
                        },
                        { type: 'separator' },
                        { type: 'item', key: 'save', label: 'ファイルに保存' },
                      ],
                      onSelect: (key) => {
                        switch (key) {
                          case 'copy_vid':
                            copySelected(0);
                            break;
                          case 'copy_title':
                            copySelected(1);
                            break;
                          case 'copy_vid_title':
                            copySelected(2);
                            break;
                          case 'save':
                            saveToFile();
                            break;
                          case 'stock':
                            addToStock();
                            break;
                          case 'delete':
                            void deleteSelected();
                            break;
                        }
                      },
                    });
                  }}
                  className={`nico-video-row border-b border-slate-200/80 hover:bg-slate-50 transition-colors cursor-default ${
                    isSelected ? 'item_selected' : ''
                  } ${isDeleted ? 'video-deleted' : ''}`}
                >
                  <td className="p-2 w-[82px] align-top">
                    <a
                      className="open-page block"
                      target="_blank"
                      rel="noreferrer"
                      href={`http://www.nicovideo.jp/watch/${item.video_id}`}
                    >
                      <img
                        className="video-thumbnail rounded-md object-cover border border-slate-200 shadow-2xs"
                        src={item.thumbnail_url}
                        alt=""
                        style={{ width: '65px', height: '50px', marginRight: '8px' }}
                      />
                    </a>
                  </td>
                  <td className="py-2 pr-3 align-top">
                    <div className="video-title text-[9pt] font-semibold text-slate-800 leading-snug">
                      {item.video_id} {item.title}
                    </div>
                    <span className="video-details block text-[9pt] text-slate-500 tabular-nums mt-0.5 leading-relaxed">
                      投稿:{posteddate} 時間:{min}:{sec < 10 ? `0${sec}` : sec}
                      <br />
                      再生:{FormatCommas(item.view_counter)} コメント:
                      {FormatCommas(item.comment_num)} マイリスト:
                      {FormatCommas(item.mylist_counter)}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ステータスフッター */}
      <label
        id="information"
        className="shrink-0 h-7 px-3 flex items-center bg-slate-50 border-t border-slate-200 text-[9pt] font-medium text-slate-600 tabular-nums m-0"
      >
        {infoText}
      </label>

      <ContextMenu menu={contextMenu} onClose={() => setContextMenu(null)} />
    </div>
  );
};

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(<VideoDBPage />);
}
