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
import type { ContextMenuClickEvent } from '../libs/components/ContextMenu';
import { CopyObject, CopyToClipboard, GetCurrentTime, OpenLink } from '../libs/utils';
import type { VideoInformation } from './datastruct';
import { NicoLiveMylist } from './mylist';
import { NicoLiveHelper } from './nicolivehelper';
import { NicoLiveStock } from './stock';

type Listener = () => void;

export const NicoLiveHistory = {
  history: [] as VideoInformation[], // 再生済み動画のリスト
  historyText: '',
  displayType: 0 as 0 | 1,
  _listeners: new Set<Listener>(),

  subscribe: function (listener: Listener): () => void {
    this._listeners.add(listener);
    return () => {
      this._listeners.delete(listener);
    };
  },

  emit: function (): void {
    this._listeners.forEach((fn) => fn());
  },

  /**
   * 再生履歴に指定の動画があるかチェックする.
   * 複数同じ動画がある場合は最近再生した方を返す。
   */
  isExists: function (video_id: string): VideoInformation | false {
    const n = this.history.length;
    for (let i = n - 1; i >= 0; i--) {
      const v = this.history[i];
      if (v.video_id === video_id) return v;
    }
    return false;
  },

  /**
   * 再生履歴に動画を追加する.
   */
  addHistory: function (vinfo: VideoInformation): void {
    const str = vinfo.video_id + '\t' + vinfo.title + '\n';
    this.historyText = this.historyText + str;

    const cloned = CopyObject(vinfo);
    cloned.play_time = GetCurrentTime();
    this.history = [...this.history, cloned];

    this.save();
    this.emit();

    NicoLiveStock.setPlayed(cloned.video_id);
  },

  /**
   * 再生履歴テキストに任意のテキストを追加する。
   */
  addHistoryText: function (text: string): void {
    this.historyText += text;
    this.save();
    this.emit();
  },

  setHistoryText: function (text: string): void {
    this.historyText = text;
    this.save();
    this.emit();
  },

  setDisplayType: function (type: 0 | 1): void {
    this.displayType = type;
    this.emit();
  },

  clearHistory: function (): void {
    this.history = [];
    this.historyText = '';
    this.save();
    this.emit();
    NicoLiveStock.clearAllPlayed();
  },

  save: function (): void {
    if (!NicoLiveHelper.isCaster()) return;

    browser.storage.local.set({
      history: this.historyText,
      history_list: this.history,
    });
  },

  contextMenu: function (index: number, key: string, options: ContextMenuClickEvent): void {
    const item = this.history[index];
    if (!item) return;

    switch (key) {
      case 'play':
        void NicoLiveHelper.playVideo(item);
        break;

      case 'pin_next':
        NicoLiveHelper.togglePinnedNext('history', item);
        break;

      case 'copy':
        CopyToClipboard(item.video_id);
        break;

      case 'copy_all': {
        let str = '';
        for (const h of this.history) {
          str += h.video_id + ' ';
        }
        CopyToClipboard(str);
        break;
      }

      case 'profile':
        OpenLink('http://www.nicovideo.jp/user/' + item.user_id);
        break;

      case 'clear_stock_flag':
        NicoLiveStock.clearPlayedFlag(item.video_id);
        break;

      default: {
        const match = key.match(/^\d+_(.*)/);
        if (!match) break;
        const mylist_id = match[1];
        const video_id = item.video_id;
        let additional_msg = `${NicoLiveHelper.getLiveId()} ${NicoLiveHelper.getLiveTitle()} から登録`;
        if (options.metaKey || options.ctrlKey) {
          additional_msg =
            window.prompt('マイリストコメントを入力してください', additional_msg) || '';
        }
        void NicoLiveMylist.addMylist(mylist_id, video_id, additional_msg);
        break;
      }
    }
  },

  copySelectedVideoIdsFromText: function (selectedText: string): void {
    if (selectedText.length >= 3) {
      const video_ids = selectedText.match(/^(sm|nm|ze|so)\d+|\d{10}/gm);
      if (video_ids) {
        CopyToClipboard(video_ids.join(' '));
      }
    }
  },

  init: async function (): Promise<void> {
    if (NicoLiveHelper.isCaster()) {
      const obj = await browser.storage.local.get('history');
      this.historyText = (obj.history as string | undefined) || '';

      const obj2 = await browser.storage.local.get('history_list');
      if (Array.isArray(obj2.history_list)) {
        this.history = obj2.history_list as VideoInformation[];
      }
      this.emit();
    }
  },
};
