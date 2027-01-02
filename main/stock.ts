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

import type { ContextMenuClickEvent } from '../libs/components/ContextMenu';
import { NicoApi } from '../libs/nicoapi';
import { CopyToClipboard, OpenLink, SaveText } from '../libs/utils';
import { Config } from './config';
import type { VideoInformation } from './datastruct';
import { NicoLiveMylist } from './mylist';
import { NicoLiveHelper } from './nicolivehelper';
import { NicoLiveRequest } from './request';
import { VideoListHelper } from './videolisthelper';

type Listener = () => void;

export const NicoLiveStock = {
  stock: [] as VideoInformation[],
  _queue: [] as Array<{ video_id: string }>,
  _cancelRequested: false,
  _timer: undefined as ReturnType<typeof setTimeout> | undefined,
  setNo: 0,
  setNames: {} as Record<number, string>,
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

  getQueueRemaining: function (): number {
    return this._queue.length;
  },

  /**
   * ストック登録のキューを処理する.
   */
  _runQueue: async function (): Promise<void> {
    const q = this._queue[0];
    if (!q) return;

    try {
      const vinfo = await NicoLiveHelper.getVideoInfo(q.video_id);
      vinfo.video_id = q.video_id;

      if (!this.stock.find((s) => s.video_id === q.video_id)) {
        // 重複していないものだけ追加
        this.stock = [...this.stock, vinfo];
        this.emit();
      }
    } catch {
      // 削除済み動画などはスキップ
    }

    this._queue.shift();

    if (this._cancelRequested) {
      // 中断要求があった場合は残りのキューを破棄する
      this._queue = [];
      this._cancelRequested = false;
    }

    this.emit();

    if (this._queue.length > 0) {
      void this._runQueue();
    }

    clearTimeout(this._timer);
    this._timer = setTimeout(() => {
      void this.saveStocks();
    }, 1500);
  },

  /**
   * 実行中のキュー処理を中断する.
   * 現在処理中の1件は完了させ、残りのキューは破棄する.
   */
  cancelQueue: function (): void {
    if (this._queue.length === 0) return;
    this._cancelRequested = true;
  },

  /**
   * ストックに直接追加する.
   */
  addStockDirect: function (vinfo: VideoInformation): void {
    const cloned = JSON.parse(JSON.stringify(vinfo)) as VideoInformation;
    this.stock = [...this.stock, cloned];
    this.emit();
    void this.saveStocks();
  },

  /**
   * ストックの追加要求する.
   */
  addStock: function (video_id: string): void {
    if (Config['request-no-ngvideo'] && NicoLiveRequest.ngvideos[video_id]) {
      return;
    }
    const q = { video_id };
    const n = this._queue.length;
    this._queue.push(q);
    this.emit();
    if (n === 0) {
      void this._runQueue();
    }
  },

  /**
   * ストックを複数追加する
   */
  addStocks: async function (video_id: string): Promise<void> {
    if (video_id.length < 3) return;
    const videoMatches = video_id.match(/(sm|nm|ss)\d+|\d{10}/g);
    if (videoMatches) {
      for (const id of videoMatches) {
        this.addStock(id);
      }
    }

    const mylistMatches = video_id.match(/mylist\/\d+/g);
    if (mylistMatches) {
      for (const mylist of mylistMatches) {
        const idMatch = mylist.match(/mylist\/(\d+)/);
        if (!idMatch) continue;
        const result = await NicoApi.getMylist_v2(idMatch[1]);
        if (result.ok) {
          const mylistobj = JSON.parse(result.text);
          const videos: string[] = [];
          console.log(mylistobj);
          for (const item of mylistobj.data.mylist.items) {
            videos.push(item.video.id);
            NicoLiveMylist.mylist_itemdata['_' + item.video.id] = {
              pubDate: new Date(item.addedAt).getTime() / 1000,
              description: item.description,
            };
          }
          await NicoLiveStock.addStocks(videos.join(' '));
        }
      }
    }
  },

  /**
   * あとで見る（とりあえずマイリスト）からストックに追加する.
   */
  addStockFromDeflist: async function (): Promise<void> {
    const result = await NicoApi.getDeflist();
    if (!result.ok) return;
    const data = JSON.parse(result.text);
    switch (data.meta.status) {
      case 200: {
        const videos: string[] = [];
        for (let i = 0; i < data.data.watchLater.items.length; i++) {
          videos.push(data.data.watchLater.items[i].watchId);
        }
        await NicoLiveStock.addStocks(videos.join(' '));
        break;
      }
      default:
        break;
    }
  },

  /**
   * マイリストからストックに追加する.
   */
  addStockFromMylist: async function (mylist_id: string | number): Promise<void> {
    console.log(`マイリスト${mylist_id}をストックに追加します。`);
    if (mylist_id === 'deflist') {
      await this.addStockFromDeflist();
      return;
    }

    const result = await NicoApi.getMylist(mylist_id);
    if (!result.ok) return;
    const mylistobj = JSON.parse(result.text);
    const videos: string[] = [];
    console.log(mylistobj);
    for (const item of mylistobj.data.mylist.items) {
      videos.push(item.video.id);
      NicoLiveMylist.mylist_itemdata['_' + item.video.id] = {
        pubDate: new Date(item.addedAt).getTime() / 1000,
        description: item.description,
      };
    }
    await NicoLiveStock.addStocks(videos.join(' '));
  },

  loadStocks: async function (): Promise<void> {
    try {
      this.stock = await VideoListHelper.loadList(this.setNo, 'stock');
      this.emit();
    } catch (e) {
      console.log('loading stock have failed.');
      console.log(e);
    }
  },

  saveStocks: async function (): Promise<void> {
    await VideoListHelper.saveList(this.setNo, 'stock', this.stock, 'stock');
  },

  shuffleStocks: function (): void {
    const next = [...this.stock];
    VideoListHelper.shuffle(
      next,
      () => {
        this.stock = next;
        this.emit();
      },
      () => void this.saveStocks()
    );
  },

  /**
   * ストックの動画情報を最新に更新する.
   */
  updateMovieInfoAll: function (): void {
    let str = '';
    for (const item of this.stock) {
      str += item.video_id + ' ';
    }
    this.removeAllStocks(false);
    void this.addStocks(str);
  },

  sortStock: function (target: string, order: number): void {
    let type = 0;
    switch (target) {
      case '#play':
        type = 0;
        break;
      case '#comment':
        type = 1;
        break;
      case '#mylist':
        type = 2;
        break;
      case '#length':
        type = 3;
        break;
      case '#date':
        type = 4;
        break;
      case '#mylistrate':
        type = 5;
        break;
      case '#title':
        type = 6;
        break;
      case '#bitrate':
        type = 9;
        break;
      default:
        return;
    }
    const next = [...this.stock];
    NicoLiveHelper.sortVideoList(next, type, order);
    this.stock = next;
    this.emit();
    void this.saveStocks();
  },

  moveUp: function (index: number): void {
    const next = [...this.stock];
    VideoListHelper.moveUp(
      next,
      index,
      () => {
        this.stock = next;
        this.emit();
      },
      () => void this.saveStocks()
    );
  },

  moveDown: function (index: number): void {
    const next = [...this.stock];
    VideoListHelper.moveDown(
      next,
      index,
      () => {
        this.stock = next;
        this.emit();
      },
      () => void this.saveStocks()
    );
  },

  moveTop: function (index: number): void {
    const next = [...this.stock];
    VideoListHelper.moveTop(
      next,
      index,
      () => {
        this.stock = next;
        this.emit();
      },
      () => void this.saveStocks()
    );
  },

  moveBottom: function (index: number): void {
    const next = [...this.stock];
    VideoListHelper.moveBottom(
      next,
      index,
      () => {
        this.stock = next;
        this.emit();
      },
      () => void this.saveStocks()
    );
  },

  _restoreSnapshot: function (
    snapshot: VideoInformation[],
    targetSetNo: number,
    prevPinned: typeof NicoLiveHelper.pinnedNext
  ): void {
    const restored = [...snapshot];
    if (this.setNo === targetSetNo) {
      this.stock = restored;
      this.emit();
      void this.saveStocks();
    } else if (NicoLiveHelper.isCaster()) {
      void VideoListHelper.saveList(targetSetNo, 'stock', restored, 'stock');
    }
    if (prevPinned?.source === 'stock' && !NicoLiveHelper.pinnedNext) {
      NicoLiveHelper.pinnedNext = prevPinned;
      NicoLiveHelper.emit();
    }
  },

  removeStock: function (index: number): VideoInformation | undefined {
    const snapshot = [...this.stock];
    const targetSetNo = this.setNo;
    const prevPinned = NicoLiveHelper.pinnedNext;
    const next = [...this.stock];
    const removed = VideoListHelper.removeItem(
      next,
      index,
      () => {
        this.stock = next;
        this.emit();
      },
      () => void this.saveStocks()
    );
    if (
      removed &&
      NicoLiveHelper.isPinnedNext('stock', removed.video_id) &&
      !this.stock.some((v) => v.video_id === removed.video_id)
    ) {
      NicoLiveHelper.clearPinnedNext();
    }
    if (removed) {
      NicoLiveHelper.showAlert(`${removed.video_id} をストックから削除しました`, false, {
        actionLabel: '元に戻す',
        onAction: () => this._restoreSnapshot(snapshot, targetSetNo, prevPinned),
      });
    }
    return removed;
  },

  removeAllStocks: function (showUndo = true): void {
    if (this.stock.length === 0) return;
    const snapshot = [...this.stock];
    const targetSetNo = this.setNo;
    const prevPinned = NicoLiveHelper.pinnedNext;
    this.stock = [];
    this.emit();
    void this.saveStocks();
    if (NicoLiveHelper.pinnedNext?.source === 'stock') {
      NicoLiveHelper.clearPinnedNext();
    }
    if (showUndo) {
      NicoLiveHelper.showAlert(`ストックを全て削除しました（${snapshot.length}件）`, false, {
        actionLabel: '元に戻す',
        onAction: () => this._restoreSnapshot(snapshot, targetSetNo, prevPinned),
      });
    }
  },

  /**
   * 再生済み動画を削除
   */
  removePlayedStock: function (): void {
    const snapshot = [...this.stock];
    const targetSetNo = this.setNo;
    const prevPinned = NicoLiveHelper.pinnedNext;
    const next = this.stock.filter((s) => !s.is_played);
    const removedCount = snapshot.length - next.length;
    if (removedCount === 0) return;

    this.stock = next;
    this.emit();
    void this.saveStocks();
    if (
      NicoLiveHelper.pinnedNext?.source === 'stock' &&
      !this.stock.some((v) => v.video_id === NicoLiveHelper.pinnedNext?.video.video_id)
    ) {
      NicoLiveHelper.clearPinnedNext();
    }
    NicoLiveHelper.showAlert(`再生済みストックを削除しました（${removedCount}件）`, false, {
      actionLabel: '元に戻す',
      onAction: () => this._restoreSnapshot(snapshot, targetSetNo, prevPinned),
    });
  },

  /**
   * ストックを再生する.
   */
  playVideo: async function (index: number): Promise<boolean> {
    if (!NicoLiveHelper.isConnected()) return false;
    const video = this.stock[index];
    if (!video) return false;
    console.log(`${video.video_id} ${video.title}`);
    try {
      await NicoLiveHelper.playVideo(video);
      video.is_played = true;
      this.stock = [...this.stock];
      this.emit();
      void this.saveStocks();
      return true;
    } catch (e) {
      console.log(`${video.video_id} の再生に失敗しました`, e);
      video.no_live_play = 1;
      this.stock = [...this.stock];
      this.emit();
      void this.saveStocks();
      return false;
    }
  },

  getStockTime: function (): { min: number; sec: number } {
    return VideoListHelper.getPlayableTime(this.stock);
  },

  saveToFile: function (): void {
    let str = '';
    for (const item of this.stock) {
      str += item.video_id + '\t' + item.title + '\r\n';
    }
    SaveText('stock.txt', str);
  },

  setPlayed: function (video_id: string): void {
    if (!NicoLiveHelper.isCaster()) return;
    let changed = false;
    for (const vinfo of this.stock) {
      if (vinfo.video_id === video_id) {
        vinfo.is_played = true;
        changed = true;
      }
    }
    if (changed) {
      this.stock = [...this.stock];
      this.emit();
      void this.saveStocks();
    }
  },

  clearAllPlayed: function (): void {
    for (const vinfo of this.stock) {
      vinfo.is_played = false;
    }
    this.stock = [...this.stock];
    this.emit();
    void this.saveStocks();
  },

  clearPlayedFlag: function (video_id: string): void {
    for (const vinfo of this.stock) {
      if (vinfo.video_id === video_id) {
        vinfo.is_played = false;
      }
    }
    this.stock = [...this.stock];
    this.emit();
    void this.saveStocks();
  },

  contextMenu: function (n: number, key: string, options: ContextMenuClickEvent): void {
    const item = this.stock[n];
    if (!item) return;

    switch (key) {
      case 'pin_next':
        NicoLiveHelper.togglePinnedNext('stock', item);
        break;

      case 'copy':
        CopyToClipboard(item.video_id);
        break;

      case 'copy_all':
        VideoListHelper.copyAllIds(this.stock);
        break;

      case 'to_request':
        NicoLiveRequest.addRequestDirect(item);
        break;

      case 'save_all':
        this.saveToFile();
        break;

      case 'profile':
        OpenLink('http://www.nicovideo.jp/user/' + item.user_id);
        break;

      case 'reset_played':
        item.is_played = !item.is_played;
        this.stock = [...this.stock];
        this.emit();
        void this.saveStocks();
        break;

      default:
        VideoListHelper.addVideoToMylist(item.video_id, key, options);
        break;
    }
  },

  dropToStock: function (dataTransfer: DataTransfer): void {
    if (dataTransfer.files && dataTransfer.files.length > 0) {
      const file = dataTransfer.files[0];
      if (file && file.name.match(/\.txt$/i)) {
        const fileReader = new FileReader();
        fileReader.onload = (ev) => {
          const txt = String(ev.target?.result ?? '');
          void this.addStocks(txt);
        };
        fileReader.readAsText(file);
        return;
      }
    }

    const types = Array.from(dataTransfer.types || []);
    if (types.includes('text/uri-list')) {
      const uri = dataTransfer.getData('text/uri-list');
      if (uri) {
        void this.addStocks(uri);
        return;
      }
    }
    if (types.includes('text/plain')) {
      const text = dataTransfer.getData('text/plain');
      if (text) {
        void this.addStocks(text);
        return;
      }
    }
  },

  changeSet: async function (setNo: number): Promise<void> {
    this.setNo = setNo;
    localStorage.setItem('stock-setno', String(setNo));
    await this.loadStocks();
  },

  setSetName: async function (setNo: number, name: string): Promise<void> {
    this.setNames = VideoListHelper.updateSetName(this.setNames, setNo, name);
    this.emit();
    await VideoListHelper.saveSetNames('stock-set-names', this.setNames);
  },

  init: async function (): Promise<void> {
    this.setNo = Number(localStorage.getItem('stock-setno') || 0);
    this.setNames = await VideoListHelper.loadSetNames('stock-set-names');
    await this.loadStocks();
    this.emit();
  },
};
