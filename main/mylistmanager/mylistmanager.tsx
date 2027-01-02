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
import '../main.css';
import './mylistmanager.css';
import { ContextMenu, type ContextMenuState } from '../../libs/components/ContextMenu';
import { NicoApi } from '../../libs/nicoapi';
import {
  CopyToClipboard,
  FormatCommas,
  SaveText,
  setExtensionVersion,
} from '../../libs/utils';
import { getOpenerBridge } from '../bridge';
import type { MylistSummary } from '../datastruct';

interface MylistVideoItem {
  itemId: string | number;
  watchId: string;
  description: string;
  addedAt: string;
  video: {
    id: string;
    title: string;
    registeredAt: string;
    duration: number;
    count: {
      view: number;
      comment: number;
      mylist: number;
    };
    thumbnail: {
      url: string;
    };
  };
}

const MyListManagerPage: React.FC = () => {
  const [folders, setFolders] = useState<MylistSummary[]>([
    { id: 'default', name: 'あとで見る' },
  ]);
  const [selectedFolderId, setSelectedFolderId] = useState<string>('');
  const [items, setItems] = useState<MylistVideoItem[]>([]);
  const [selectedIndices, setSelectedIndices] = useState<Set<number>>(new Set());
  const [statusMessage, setStatusMessage] = useState('フッター');
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);
  const [dragOverRightPane, setDragOverRightPane] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  const lastIndexRef = useRef<number>(0);
  const apiTokenRef = useRef<string>('');
  const registerQueueRef = useRef<string[]>([]);
  const registerMaxRef = useRef<number>(0);
  const selectedFolderIdRef = useRef<string>('');
  selectedFolderIdRef.current = selectedFolderId;

  useEffect(() => {
    (async () => {
      try {
        const info = await browser.management.getSelf();
        setExtensionVersion(info.version);
      } catch {
        setExtensionVersion(browser.runtime.getManifest().version);
      }

      setStatusMessage('マイリストを取得しています...');
      const result = await NicoApi.getmylistgroup();
      setStatusMessage('');
      if (!result.ok) return;

      const parsed = JSON.parse(result.text);
      if (parsed.status === 'fail') {
        setStatusMessage(parsed.error?.description || '取得に失敗しました');
        return;
      }

      const mylists: MylistSummary[] = parsed.data?.mylists || [];
      setFolders([{ id: 'default', name: 'あとで見る' }, ...mylists]);
    })();
  }, []);

  const loadMyList = async (id: string, name: string) => {
    setStatusMessage(`${name}を取得しています...`);
    console.log(`load mylist(id=${id})`);
    const result = id === 'default' ? await NicoApi.getDeflist() : await NicoApi.getmylist(id);
    setStatusMessage('');
    if (!result.ok) return;

    const parsed = JSON.parse(result.text);
    if (String(parsed.meta?.status) !== '200') {
      setStatusMessage(parsed.error?.description || '取得に失敗しました');
      return;
    }

    const listObj = parsed.data?.watchLater || parsed.data?.mylist;
    const loadedItems: MylistVideoItem[] = listObj?.items || [];
    setItems(loadedItems);
    setSelectedIndices(new Set());
  };

  const getMyListPageToken = async () => {
    const result = await NicoApi.getUserMylistPageApiToken();
    if (!result.ok) return;
    let token = result.text.match(/NicoAPI\.token\s*=\s*"(.*)";/);
    if (!token) {
      token = result.text.match(/NicoAPI\.token\s*=\s*'(.*)';/);
    }
    if (token) {
      apiTokenRef.current = token[1];
    }
  };

  const getSelectedItems = (): MylistVideoItem[] => {
    return Array.from(selectedIndices)
      .sort((a, b) => a - b)
      .map((i) => items[i])
      .filter((v): v is MylistVideoItem => Boolean(v));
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
    setStatusMessage(`選択: ${next.size}`);
  };

  const copyToClipboard = (type: 0 | 1 | 2) => {
    const selected = getSelectedItems();
    let str = '';
    for (const v of selected) {
      switch (type) {
        case 0:
          str += v.video.id + '\n';
          break;
        case 1:
          str += v.video.title + '\n';
          break;
        case 2:
          str += v.video.id + '\t' + v.video.title + '\n';
          break;
      }
    }
    CopyToClipboard(str);
  };

  const saveToFile = () => {
    let str = '';
    for (const v of items) {
      str += v.video.id + '\t' + v.video.title + '\r\n';
    }
    SaveText('mylist.txt', str);
  };

  const addToStock = () => {
    const selected = getSelectedItems();
    const str = selected.map((v) => v.video.id).join(' ') + (selected.length ? ' ' : '');
    void getOpenerBridge()?.NicoLiveStock.addStocks(str);
  };

  /* コピー・移動・削除機能は現在動作しないため無効化
  const deleteSelected = async () => {
    if (!window.confirm('選択した動画をマイリストから削除しますか?')) return;
    const selected = getSelectedItems();
    const ids = selected.map((v) => String(v.itemId)).filter(Boolean);
    if (ids.length === 0) return;

    if (!apiTokenRef.current) {
      await getMyListPageToken();
    }

    const id = selectedFolderIdRef.current;
    const result =
      id === 'default'
        ? await NicoApi.deletedeflist(ids, apiTokenRef.current)
        : await NicoApi.deletemylist(id, ids, apiTokenRef.current);
    if (!result.ok) return;

    const data = JSON.parse(result.text);
    if (data.status === 'fail') {
      setStatusMessage(`${data.error.code}: ${data.error.description}`);
    } else {
      setStatusMessage('削除しました');
      const idSet = new Set(ids);
      setItems((prev) => prev.filter((item) => !idSet.has(String(item.itemId))));
      setSelectedIndices(new Set());
    }
  };

  const handleDragStart = (ev: React.DragEvent) => {
    const selected = getSelectedItems();
    const str = selected.map((v) => String(v.itemId)).join(' ');
    if (!str) {
      ev.preventDefault();
      return;
    }
    ev.dataTransfer.effectAllowed = 'copyMove';
    ev.dataTransfer.setData('text/plain', str);
  };

  const handleDropToFolder = async (ev: React.DragEvent, targetListId: string) => {
    ev.preventDefault();
    setDragOverFolderId(null);
    const sourceListId = selectedFolderIdRef.current;
    if (!sourceListId || sourceListId === targetListId) return;

    const raw = ev.dataTransfer.getData('text/plain').trim();
    if (!raw) return;
    const ids = raw.split(/\s+/);

    if (!apiTokenRef.current) {
      await getMyListPageToken();
    }

    const effect = ev.dataTransfer.dropEffect;
    if (effect === 'copy') {
      const result =
        sourceListId === 'default'
          ? await NicoApi.copydeflist(targetListId, ids, apiTokenRef.current)
          : await NicoApi.copymylist(sourceListId, targetListId, ids, apiTokenRef.current);
      if (!result.ok) return;
      const data = JSON.parse(result.text);
      if (data.status === 'fail') {
        setStatusMessage(`${data.error.code}: ${data.error.description}`);
      } else {
        setStatusMessage('コピーしました');
      }
    } else {
      const result =
        sourceListId === 'default'
          ? await NicoApi.movedeflist(targetListId, ids, apiTokenRef.current)
          : await NicoApi.movemylist(sourceListId, targetListId, ids, apiTokenRef.current);
      if (!result.ok) return;
      const data = JSON.parse(result.text);
      if (data.status === 'fail') {
        setStatusMessage(`${data.error.code}: ${data.error.description}`);
      } else {
        try {
          const n1 = data.matches.item.length;
          const n2 = data.duplicates.item.length;
          setStatusMessage(
            `${n1} 件のうち ${n2} 件はすでに移動先に存在しているため移動できませんでした`
          );
        } catch {
          setStatusMessage(`${data.targets?.item?.length ?? ids.length} 件を移動しました`);
        }
        const movedIds = new Set(
          (data.targets?.item || []).map((t: { id: string | number }) => String(t.id))
        );
        setItems((prev) => prev.filter((item) => !movedIds.has(String(item.itemId))));
        setSelectedIndices(new Set());
      }
    }
  };
  */

  const refreshCurrentMylist = () => {
    const id = selectedFolderIdRef.current;
    const found = folders.find((f) => String(f.id) === id);
    if (id && found) {
      void loadMyList(id, found.name);
    }
  };

  const runAddingMyList = async () => {
    if (registerQueueRef.current.length === 0) {
      refreshCurrentMylist();
      return;
    }

    const mylistId = selectedFolderIdRef.current;
    const videoId = registerQueueRef.current.shift()!;
    if (!mylistId || mylistId === 'default') {
      registerQueueRef.current = [];
      setStatusMessage('現在、あとで見るにはマイリスト登録できません。');
      return;
    }

    try {
      const itemId = await NicoApi.getVideoItemId(videoId);
      if (!itemId) {
        throw new Error('Video item ID not found');
      }
      const addRes = await NicoApi.addMylist(itemId, mylistId);
      if (!addRes.ok) {
        registerQueueRef.current = [];
        setStatusMessage(`マイリスト登録に失敗しました: ${videoId}`);
        return;
      }
      const data = JSON.parse(addRes.text);
      if (data.status === 'ok') {
        const max = registerMaxRef.current;
        const processed = max - registerQueueRef.current.length;
        setStatusMessage(`${videoId}をマイリストしました。(${processed}/${max})`);
        setTimeout(() => void runAddingMyList(), 1000);
      } else if (data.status === 'fail') {
        if (data.error?.code === 'EXIST') {
          setTimeout(() => void runAddingMyList(), 1000);
        } else {
          registerQueueRef.current = [];
        }
        setStatusMessage(`${data.error?.description ?? 'エラー'}, ${videoId}`);
      }
    } catch {
      registerQueueRef.current = [];
      setStatusMessage(`マイリスト登録に失敗しました: ${videoId}`);
    }
  };

  const enqueueAddVideos = (rawText: string) => {
    const matched = rawText.match(/(sm|nm|so)\d+|\d{10}/g);
    if (!matched || matched.length === 0) return;
    registerQueueRef.current = [...matched];
    registerMaxRef.current = matched.length;
    void runAddingMyList();
  };

  const handleDropToRightPane = (ev: React.DragEvent) => {
    ev.preventDefault();
    setDragOverRightPane(false);
    if (registerQueueRef.current.length > 0) return;

    const dt = ev.dataTransfer;
    if (dt.files && dt.files.length > 0) {
      const file = dt.files[0];
      if (file && file.name.match(/\.txt$/i)) {
        const reader = new FileReader();
        reader.onload = (loadEv) => {
          enqueueAddVideos(String(loadEv.target?.result ?? ''));
        };
        reader.readAsText(file);
        return;
      }
    }

    let str = '';
    const types = Array.from(dt.types || []);
    if (types.includes('text/uri-list')) {
      const uri = dt.getData('text/uri-list');
      const m = uri.match(/((sm|nm)\d+)/);
      str = m ? m[1] : uri;
    } else if (types.includes('text/plain')) {
      str = dt.getData('text/plain');
    }

    if (str) {
      enqueueAddVideos(str);
    }
  };

  useEffect(() => {
    const handleKeyDown = (ev: KeyboardEvent) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'a') {
        ev.preventDefault();
        setSelectedIndices(new Set(items.map((_, i) => i)));
      // 削除機能は現在動作しないため無効化
      // } else if (ev.key === 'Delete') {
      //   void deleteSelected();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [items, selectedIndices]);

  return (
    <div className="h-screen overflow-hidden bg-slate-50 text-slate-900 flex flex-col">
      <div className="flex flex-1 min-h-0">
        {/* 左ペイン：マイリスト一覧 */}
        <div className="left-pane w-52 shrink-0 bg-slate-50 border-r border-slate-200 flex flex-col p-2">
          <div className="text-[9pt] font-semibold tracking-wide text-slate-400 uppercase px-1.5 pb-1.5">
            マイリスト
          </div>
          <div
            id="mylist"
            className="flex-1 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white p-1 text-[9pt] text-slate-700 shadow-2xs"
          >
            {folders.map((folder) => {
              const fid = String(folder.id);
              const isSelected = selectedFolderId === fid;
              const isDragOver = dragOverFolderId === fid;
              return (
                <div
                  key={fid}
                  onClick={() => {
                    setSelectedFolderId(fid);
                    void loadMyList(fid, folder.name);
                  }}
                  // コピー・移動機能は現在動作しないため無効化
                  // onDragEnter={() => setDragOverFolderId(fid)}
                  // onDragOver={(ev) => ev.preventDefault()}
                  // onDragLeave={() => setDragOverFolderId((cur) => (cur === fid ? null : cur))}
                  // onDrop={(ev) => void handleDropToFolder(ev, fid)}
                  className={`px-2 py-1 rounded-[5px] mb-0.5 cursor-pointer truncate select-none transition-colors ${
                    isDragOver
                      ? 'outline-2 outline-dashed outline-blue-600 bg-blue-50 font-semibold'
                      : isSelected
                        ? 'bg-blue-100 text-blue-700 font-semibold'
                        : 'hover:bg-slate-100'
                  }`}
                >
                  {folder.name}
                </div>
              );
            })}
          </div>
        </div>

        {/* 右ペイン：動画一覧 */}
        <div className="content flex-1 min-w-0 flex flex-col bg-white">
          <div className="right-pane flex-1 min-h-0 flex flex-col">
            <div className="right-menu flex items-center justify-between gap-2 px-3 py-2 bg-white border-b border-slate-200 shrink-0">
              <select id="select-sort-order" className="field-select" disabled defaultValue="1">
                <option value="1">登録が新しい順</option>
                <option value="0">登録が古い順</option>
                <option value="4">タイトル昇順</option>
                <option value="5">タイトル降順</option>
                <option value="2">マイリストコメント昇順</option>
                <option value="3">マイリストコメント降順</option>
                <option value="6">投稿が新しい順</option>
                <option value="7">投稿が古い順</option>
                <option value="8">再生が多い順</option>
                <option value="9">再生が少ない順</option>
                <option value="10">コメントが新しい順</option>
                <option value="11">コメントが古い順</option>
                <option value="12">コメントが多い順</option>
                <option value="13">コメントが少ない順</option>
                <option value="14">マイリスト登録が多い順</option>
                <option value="15">マイリスト登録が少ない順</option>
                <option value="17">時間が短い順</option>
              </select>
              <span
                id="mylist-num"
                className="text-[9pt] font-semibold text-slate-600 bg-slate-100 rounded-full px-2.5 py-0.5 tabular-nums"
              >
                {items.length} 件
              </span>
            </div>

            <div
              id="videolist"
              className={`flex-1 min-h-0 overflow-auto ${dragOverRightPane ? 'dragover' : ''}`}
              onDragEnter={(ev) => {
                setDragOverRightPane(true);
                ev.dataTransfer.effectAllowed = registerQueueRef.current.length ? 'none' : 'all';
              }}
              onDragOver={(ev) => {
                ev.preventDefault();
                ev.dataTransfer.effectAllowed = registerQueueRef.current.length ? 'none' : 'all';
              }}
              onDragLeave={() => setDragOverRightPane(false)}
              onDrop={handleDropToRightPane}
            >
              <table id="folder-item-listbox" className="w-full border-collapse">
                <tbody>
                  {items.map((item, idx) => {
                    const min = Math.trunc(item.video.duration / 60);
                    const sec = Math.trunc(item.video.duration % 60);
                    const isSelected = selectedIndices.has(idx);
                    const isDeleted = item.video.title === '削除された動画';

                    return (
                      <tr
                        key={`${item.itemId}-${idx}`}
                        // コピー・移動機能は現在動作しないため無効化
                        // draggable
                        // onDragStart={handleDragStart}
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
                              {
                                type: 'item',
                                key: 'stock',
                                label: '選択した動画をストックに追加',
                              },
                              // 削除機能は現在動作しないため無効化
                              // { type: 'separator' },
                              // {
                              //   type: 'item',
                              //   key: 'delete',
                              //   label: '選択した動画を削除',
                              //   danger: true,
                              // },
                              { type: 'separator' },
                              { type: 'item', key: 'save', label: 'マイリストをファイルに保存' },
                            ],
                            onSelect: (key) => {
                              switch (key) {
                                case 'copy_vid':
                                  copyToClipboard(0);
                                  break;
                                case 'copy_title':
                                  copyToClipboard(1);
                                  break;
                                case 'copy_vid_title':
                                  copyToClipboard(2);
                                  break;
                                case 'save':
                                  saveToFile();
                                  break;
                                case 'stock':
                                  addToStock();
                                  break;
                                // 削除機能は現在動作しないため無効化
                                // case 'delete':
                                //   void deleteSelected();
                                //   break;
                              }
                            },
                          });
                        }}
                        className={`nico-video-row border-b border-slate-200/80 hover:bg-slate-50 transition-colors cursor-default ${
                          isSelected ? 'mylist_item_selected' : ''
                        } ${isDeleted ? 'video-deleted' : ''}`}
                      >
                        <td className="p-2 w-[82px] align-top">
                          <a
                            className="open-page block"
                            target="_blank"
                            rel="noreferrer"
                            href={`http://www.nicovideo.jp/watch/${item.video.id}`}
                          >
                            <img
                              className="video-thumbnail rounded-md object-cover border border-slate-200 shadow-2xs"
                              src={item.video.thumbnail.url}
                              alt=""
                              style={{ width: '65px', height: '50px', marginRight: '8px' }}
                            />
                          </a>
                        </td>
                        <td className="py-2 pr-3 align-top">
                          <div className="video-title text-[9pt] font-semibold text-slate-800 leading-snug">
                            {item.video.id} {item.video.title}
                          </div>
                          <span className="video-details block text-[9pt] text-slate-500 tabular-nums mt-0.5 leading-relaxed">
                            投稿:{item.video.registeredAt} (登録:{item.addedAt}) 時間:{min}:
                            {sec < 10 ? `0${sec}` : sec}
                            <br />
                            再生:{FormatCommas(item.video.count.view)} コメント:
                            {FormatCommas(item.video.count.comment)} マイリスト:
                            {FormatCommas(item.video.count.mylist)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* フッター */}
      <div className="footer shrink-0 h-7 px-3 flex items-center bg-slate-50 border-t border-slate-200 text-[9pt] text-slate-600">
        <span id="message">{statusMessage}</span>
      </div>

      <ContextMenu menu={contextMenu} onClose={() => setContextMenu(null)} />
    </div>
  );
};

const container = document.getElementById('root');
if (container) {
  createRoot(container).render(<MyListManagerPage />);
}
