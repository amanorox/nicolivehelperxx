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

import browser from 'webextension-polyfill';
import type { ContextMenuClickEvent, ContextMenuItem } from '../libs/components/ContextMenu';
import { CopyToClipboard, ShuffleArray, SwapArrayElements } from '../libs/utils';
import type { VideoInformation } from './datastruct';
import { NicoLiveMylist } from './mylist';
import { NicoLiveHelper } from './nicolivehelper';

/**
 * リクエスト・ストック間で共通の動画リスト操作・ストレージヘルパー.
 */
export const VideoListHelper = {
  /**
   * 再生可能な動画の件数を数える.
   */
  countPlayable: function (list: VideoInformation[]): number {
    let n = 0;
    list.forEach((item) => {
      if (!item.is_played && !item.no_live_play) n++;
    });
    return n;
  },

  /**
   * 再生可能な動画の合計時間（分・秒）を計算する.
   */
  getPlayableTime: function (list: VideoInformation[]): { min: number; sec: number } {
    let length = 0;
    list.forEach((item) => {
      if (!item.no_live_play && !item.is_played) {
        length += item.length_ms;
      }
    });
    length = Math.trunc(length / 1000);
    return { min: Math.trunc(length / 60), sec: length % 60 };
  },

  /**
   * リストをシャッフルして再描画・保存する.
   */
  shuffle: function (list: VideoInformation[], redrawFn: () => void, saveFn: () => void): void {
    ShuffleArray(list);
    redrawFn();
    saveFn();
  },

  /**
   * 指定行を1つ上に移動する.
   */
  moveUp: function (
    list: VideoInformation[],
    index: number,
    updateFn: () => void,
    saveFn: () => void
  ): void {
    if (index <= 0 || index >= list.length) return;
    SwapArrayElements(list, index, index - 1);
    updateFn();
    saveFn();
  },

  /**
   * 指定行を1つ下に移動する.
   */
  moveDown: function (
    list: VideoInformation[],
    index: number,
    updateFn: () => void,
    saveFn: () => void
  ): void {
    if (index < 0 || index >= list.length - 1) return;
    SwapArrayElements(list, index, index + 1);
    updateFn();
    saveFn();
  },

  /**
   * 指定行を先頭に移動する.
   */
  moveTop: function (
    list: VideoInformation[],
    index: number,
    updateFn: () => void,
    saveFn: () => void
  ): void {
    if (index <= 0 || index >= list.length) return;
    const t = list.splice(index, 1);
    if (t.length > 0) {
      list.unshift(t[0]);
    }
    updateFn();
    saveFn();
  },

  /**
   * 指定行を末尾に移動する.
   */
  moveBottom: function (
    list: VideoInformation[],
    index: number,
    updateFn: () => void,
    saveFn: () => void
  ): void {
    if (index < 0 || index >= list.length - 1) return;
    const t = list.splice(index, 1);
    if (t.length > 0) {
      list.push(t[0]);
    }
    updateFn();
    saveFn();
  },

  /**
   * 指定行を削除する.
   */
  removeItem: function (
    list: VideoInformation[],
    index: number,
    updateFn: () => void,
    saveFn: () => void
  ): VideoInformation | undefined {
    const removeditem = list.splice(index, 1);
    updateFn();
    saveFn();
    return removeditem[0];
  },

  /**
   * 引用再生不可エラーかどうかを判定する.
   */
  isNoLivePlayError: function (err: unknown): boolean {
    const e = err as { meta?: { errorMessage?: string } } | null | undefined;
    return Boolean(
      e && e.meta && e.meta.errorMessage && e.meta.errorMessage.match(/引用再生できない動画/)
    );
  },

  /**
   * リスト内の全動画IDをスペース区切りでクリップボードへコピーする.
   */
  copyAllIds: function (list: VideoInformation[]): void {
    let str = list.map((item) => item.video_id).join(' ');
    if (str) str += ' ';
    CopyToClipboard(str);
  },

  /**
   * コンテキストメニュー用のマイリスト項目を生成する.
   */
  buildMylistMenuItems: function (): ContextMenuItem[] {
    const items: ContextMenuItem[] = [{ type: 'item', key: '0_default', label: 'あとで見る' }];
    try {
      const groups = NicoLiveMylist.getMylistList();
      groups.forEach((item, i) => {
        items.push({
          type: 'item',
          key: `${i + 1}_${item.id}`,
          label: item.name,
        });
      });
    } catch {
      // ignore
    }
    return items;
  },

  /**
   * コンテキストメニューからマイリストへ動画を追加する.
   */
  addVideoToMylist: function (
    video_id: string,
    key: string,
    options: ContextMenuClickEvent
  ): void {
    const match = key.match(/^\d+_(.*)/);
    if (!match) return;
    const mylist_id = match[1];
    // lvxxx xxx から登録
    let additional_msg = `${NicoLiveHelper.getLiveId()} ${NicoLiveHelper.getLiveTitle()} から登録`;
    if (options.metaKey || options.ctrlKey) {
      additional_msg = window.prompt('マイリストコメントを入力してください', additional_msg) || '';
    }
    void NicoLiveMylist.addMylist(mylist_id, video_id, additional_msg);
  },

  /**
   * storage.local からリストを読み込む.
   */
  loadList: async function (setNo: number, storagePrefix: string): Promise<VideoInformation[]> {
    const key = `${storagePrefix}${setNo || ''}`;
    const result = await browser.storage.local.get(key);
    console.log(result);

    const stored = result[key] as VideoInformation[] | undefined;
    if (Array.isArray(stored)) {
      return [...stored];
    }
    return [];
  },

  /**
   * リストを storage.local へ保存する.
   */
  saveList: async function (
    setNo: number,
    storagePrefix: string,
    list: VideoInformation[],
    logLabel: string
  ): Promise<void> {
    try {
      const key = `${storagePrefix}${setNo || ''}`;
      await browser.storage.local.set({ [key]: list });
      console.log(`${logLabel} saved.`);
    } catch {
      // ignore
    }
  },

  /**
   * セット名マップを更新した新しいオブジェクトを返す（空文字の場合は削除）.
   */
  updateSetName: function (
    names: Record<number, string>,
    setNo: number,
    name: string
  ): Record<number, string> {
    const next: Record<number, string> = { ...names };
    const trimmed = name.trim();
    if (trimmed) {
      next[setNo] = trimmed;
    } else {
      delete next[setNo];
    }
    return next;
  },

  /**
   * storage.local からセット名マップを読み込む.
   */
  loadSetNames: async function (storageKey: string): Promise<Record<number, string>> {
    try {
      const result = await browser.storage.local.get(storageKey);
      const raw = result[storageKey];
      const names: Record<number, string> = {};
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
        for (let i = 0; i <= 9; i++) {
          const val = (raw as Record<string, unknown>)[String(i)];
          if (typeof val === 'string') {
            const trimmed = val.trim();
            if (trimmed) names[i] = trimmed;
          }
        }
      }
      return names;
    } catch {
      return {};
    }
  },

  /**
   * セット名マップを storage.local へ保存する.
   */
  saveSetNames: async function (
    storageKey: string,
    names: Record<number, string>
  ): Promise<void> {
    try {
      await browser.storage.local.set({ [storageKey]: names });
    } catch {
      // ignore
    }
  },
};
