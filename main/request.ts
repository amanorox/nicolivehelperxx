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
import { CopyToClipboard, GetCurrentTime, OpenLink } from '../libs/utils';
import { NicoLiveComment } from './comment';
import { Config, type ConfigType } from './config';
import type { VideoInformation } from './datastruct';
import { NicoLiveHistory } from './history';
import { NicoLiveHelper } from './nicolivehelper';
import { NicoLiveStock } from './stock';
import { UserManage } from './usermanage';
import { VideoListHelper } from './videolisthelper';

type Listener = () => void;

interface RequestQueueItem {
  video_id: string;
  comment_no: number;
  user_id: string;
  is_self_request: boolean;
  code: string;
}

export const NicoLiveRequest = {
  request: [] as VideoInformation[],
  _queue: [] as RequestQueueItem[],
  counter: {} as Record<string, number>, // リクエストカウンタ
  ngvideos: {} as Record<string, boolean>, // NG動画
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

  loadNGVideo: function (): void {
    const str = Config['ng-video-list'];
    const videos = str.match(/(sm|nm|ss)\d+/g);
    this.ngvideos = {};
    if (videos) {
      for (const v of videos) {
        this.ngvideos[v] = true;
      }
    } else {
      console.log('No NG-video settings');
    }
  },

  /**
   * リクエストの応答をする.
   */
  sendReply: function (msg: keyof ConfigType, vinfo: Partial<VideoInformation>): void {
    const commentNo = Number(vinfo.comment_no ?? 0);
    const template = String(Config[msg] ?? '');
    if (commentNo > 0 && Config['request-send-reply']) {
      const str = NicoLiveHelper.replaceMacros(template, vinfo as VideoInformation);
      void NicoLiveHelper.postCasterComment(str);
    }
    console.log(template);
  },

  /**
   * 動画IDを指定してリクエストを検索する.
   */
  findById: function (video_id: string): VideoInformation | null {
    for (const v of this.request) {
      if (v.video_id === video_id) return v;
    }
    return null;
  },

  /**
   * リクエストをチェックする.
   * 0: OK, 1: 生拒否, 2: 重複, 3: 再生済み, 4: NG動画, 5: リクエスト回数超過
   */
  checkRequest: function (vinfo: VideoInformation): number {
    if (Config['request-no-ngvideo'] && this.ngvideos[vinfo.video_id]) {
      console.log(`${vinfo.video_id}はNG動画`);
      return 4;
    }
    if (Config['request-no-duplicated'] && this.findById(vinfo.video_id)) {
      return 2;
    }
    if (Config['request-no-played']) {
      const v = NicoLiveHistory.isExists(vinfo.video_id);
      const now = GetCurrentTime();
      if (v && now - v.play_time < Config['request-allow-n-min-elapsed'] * 60) {
        vinfo.is_played = true;
        return 3;
      }
    }

    if (
      Config['max-request'] > 0 &&
      (this.counter[vinfo.request_user_id] || 0) >= Config['max-request']
    ) {
      return 5;
    }

    if (vinfo.no_live_play) {
      return 1;
    }

    return 0;
  },

  /**
   * リクエスト登録のキューを処理する.
   */
  _runQueue: async function (): Promise<void> {
    const q = this._queue[0];
    if (!q) return;

    try {
      const vinfo = await NicoLiveHelper.getVideoInfo(q.video_id);
      vinfo.video_id = q.video_id;
      vinfo.is_self_request = q.is_self_request;
      vinfo.comment_no = q.comment_no;
      vinfo.request_user_id = q.user_id;
      vinfo.rights_code = q.code;

      if (!vinfo.no_live_play) {
        vinfo.no_live_play = 0;
      }
      const f = await NicoLiveHelper.isAvailableInNewLive(q.video_id);
      vinfo.no_live_play = vinfo.no_live_play || !f ? 1 : 0;

      this.counter[vinfo.request_user_id] = this.counter[vinfo.request_user_id] || 0;
      let code = this.checkRequest(vinfo);
      if (code === 0 || code === 1) {
        // OKと引用不可はリストに追加する
        if (!vinfo.no_live_play) {
          this.counter[vinfo.request_user_id]++;
          vinfo.request_counter = this.counter[vinfo.request_user_id];
        } else {
          vinfo.request_counter = 0;
        }

        this.request = [...this.request, vinfo];
        this.emit();
      }

      if (vinfo.no_live_play) {
        if (code !== 4) code = 1; // 常に引用不可にする
      }

      switch (code) {
        case 0: // OK
          this.sendReply('request-accept', vinfo);
          break;
        case 1: // 引用不可
          this.sendReply('request-no-live-play', vinfo);
          break;
        case 2: // 重複リクエスト
          this.sendReply('request-duplicated', vinfo);
          break;
        case 3: // 再生済みリクエスト
          this.sendReply('request-played', vinfo);
          break;
        case 4: // NG動画
          this.sendReply('request-ngvideo', vinfo);
          break;
        case 5: // リクエスト超過
          this.sendReply('request-max-request', vinfo);
          break;
        default:
          NicoLiveHelper.showAlert(`不明なリクエストエラー:${code}`);
          break;
      }
      UserManage.createTable();
    } catch (e) {
      // 削除済み動画など
      console.log(e);
      this.sendReply('request-deleted', {
        video_id: q.video_id,
        comment_no: q.comment_no,
      });
    }

    this._queue.shift();
    if (this._queue.length > 0) {
      void this._runQueue();
    }

    void this.saveRequests();
  },

  /**
   * リクエストに直接追加する.
   */
  addRequestDirect: function (vinfo: VideoInformation): void {
    const cloned = JSON.parse(JSON.stringify(vinfo)) as VideoInformation;
    cloned.is_played = false;

    this.request = [...this.request, cloned];
    this.emit();
    void this.saveRequests();
  },

  /**
   * リクエストの追加要求する.
   */
  addRequest: function (
    video_id: string,
    comment_no = 0,
    user_id = '0',
    is_self_request = false,
    code = ''
  ): void {
    const q: RequestQueueItem = {
      video_id,
      comment_no,
      user_id,
      is_self_request,
      code,
    };

    const n = this._queue.length;
    this._queue.push(q);
    if (n === 0) {
      void this._runQueue();
    }
  },

  /**
   * リクエストを追加する
   */
  addRequests: async function (video_id: string): Promise<void> {
    console.log(video_id);
    if (video_id.length < 3) return;
    const l = video_id.match(/(sm|nm|so|ss)\d+|\d{10}/g);
    if (!l) return;

    for (const id of l) {
      const cno = 0;
      this.addRequest(id, cno, '0', false, '');
    }
  },

  loadRequests: async function (): Promise<void> {
    if (!NicoLiveHelper.isCaster()) return;
    try {
      this.request = await VideoListHelper.loadList(this.setNo, 'request');
      this.emit();
    } catch (e) {
      console.log('loading request have failed.');
      console.log(e);
    }
  },

  saveRequests: async function (): Promise<void> {
    if (!NicoLiveHelper.isCaster()) return;
    await VideoListHelper.saveList(this.setNo, 'request', this.request, 'request');
  },

  shuffleRequests: function (): void {
    const next = [...this.request];
    VideoListHelper.shuffle(
      next,
      () => {
        this.request = next;
        this.emit();
      },
      () => void this.saveRequests()
    );
  },

  // コメ番順にソート.
  sortRequestByCommentNo: function (): void {
    const order = 1;
    const next = [...this.request].sort((a, b) => {
      if (b.comment_no === undefined) return -1;
      if (a.comment_no === undefined) return 1;
      try {
        const a_cno = parseInt(('' + a.comment_no).split(',')[0], 10);
        const b_cno = parseInt(('' + b.comment_no).split(',')[0], 10);
        return (a_cno - b_cno) * order;
      } catch (x) {
        console.log(x);
        return 0;
      }
    });

    this.request = next;
    this.emit();
    void this.saveRequests();
  },

  /**
   * 重複リクエストを指定位置を起点に圧縮する.
   */
  compactRequest: function (idx: number): void {
    const newarray: VideoInformation[] = [];
    const indexlist: Record<string, number> = {};
    const len = this.request.length;
    if (len === 0) return;

    for (let i = idx; i < idx + len; i++) {
      const n = i % len;
      const vinfo = this.request[n];
      if (indexlist['_' + vinfo.video_id] !== undefined) {
        newarray[indexlist['_' + vinfo.video_id]].comment_no =
          `${newarray[indexlist['_' + vinfo.video_id]].comment_no ?? ''}, ${vinfo.comment_no ?? ''}`;
      } else {
        indexlist['_' + vinfo.video_id] = newarray.length;
        newarray.push(vinfo);
      }
    }
    this.request = newarray;
    this.emit();
    void this.saveRequests();
  },

  moveUp: function (index: number): void {
    const next = [...this.request];
    VideoListHelper.moveUp(
      next,
      index,
      () => {
        this.request = next;
        this.emit();
      },
      () => void this.saveRequests()
    );
  },

  moveDown: function (index: number): void {
    const next = [...this.request];
    VideoListHelper.moveDown(
      next,
      index,
      () => {
        this.request = next;
        this.emit();
      },
      () => void this.saveRequests()
    );
  },

  moveTop: function (index: number): void {
    const next = [...this.request];
    VideoListHelper.moveTop(
      next,
      index,
      () => {
        this.request = next;
        this.emit();
      },
      () => void this.saveRequests()
    );
  },

  moveBottom: function (index: number): void {
    const next = [...this.request];
    VideoListHelper.moveBottom(
      next,
      index,
      () => {
        this.request = next;
        this.emit();
      },
      () => void this.saveRequests()
    );
  },

  _restoreSnapshot: function (
    snapshot: VideoInformation[],
    targetSetNo: number,
    prevPinned: typeof NicoLiveHelper.pinnedNext
  ): void {
    const restored = [...snapshot];
    if (this.setNo === targetSetNo) {
      this.request = restored;
      this.emit();
      void this.saveRequests();
    } else if (NicoLiveHelper.isCaster()) {
      void VideoListHelper.saveList(targetSetNo, 'request', restored, 'request');
    }
    if (prevPinned?.source === 'request' && !NicoLiveHelper.pinnedNext) {
      NicoLiveHelper.pinnedNext = prevPinned;
      NicoLiveHelper.emit();
    }
  },

  removeRequest: function (index: number): VideoInformation | undefined {
    const snapshot = [...this.request];
    const targetSetNo = this.setNo;
    const prevPinned = NicoLiveHelper.pinnedNext;
    const next = [...this.request];
    const removed = VideoListHelper.removeItem(
      next,
      index,
      () => {
        this.request = next;
        this.emit();
      },
      () => void this.saveRequests()
    );
    if (
      removed &&
      NicoLiveHelper.isPinnedNext('request', removed.video_id) &&
      !this.request.some((v) => v.video_id === removed.video_id)
    ) {
      NicoLiveHelper.clearPinnedNext();
    }
    if (removed) {
      NicoLiveHelper.showAlert(`${removed.video_id} をリクエストから削除しました`, false, {
        actionLabel: '元に戻す',
        onAction: () => this._restoreSnapshot(snapshot, targetSetNo, prevPinned),
      });
    }
    return removed;
  },

  removeAllRequests: function (): void {
    if (this.request.length === 0) return;
    const snapshot = [...this.request];
    const targetSetNo = this.setNo;
    const prevPinned = NicoLiveHelper.pinnedNext;
    this.request = [];
    this.emit();
    void this.saveRequests();
    if (NicoLiveHelper.pinnedNext?.source === 'request') {
      NicoLiveHelper.clearPinnedNext();
    }
    NicoLiveHelper.showAlert(`リクエストを全て削除しました（${snapshot.length}件）`, false, {
      actionLabel: '元に戻す',
      onAction: () => this._restoreSnapshot(snapshot, targetSetNo, prevPinned),
    });
  },

  /**
   * リクエストを再生する.
   * @returns 成功したらtrue, 失敗はfalse
   */
  playVideo: async function (index: number): Promise<boolean> {
    if (!NicoLiveHelper.isConnected()) return false;
    const video = this.request[index];
    if (!video) return false;
    console.log(`${video.video_id} ${video.title}`);
    try {
      await NicoLiveHelper.playVideo(video);
      this.request = this.request.filter((_, i) => i !== index);
      this.emit();
      void this.saveRequests();
      return true;
    } catch (e) {
      const err = e as { meta?: { errorMessage?: string } } | null | undefined;
      if (err && err.meta) {
        const text = `${video.video_id}: ${err.meta.errorMessage ?? ''}`;
        void NicoLiveHelper.postCasterComment(text, '', '', false);
        if (VideoListHelper.isNoLivePlayError(err)) {
          video.no_live_play = 1;
          this.request = [...this.request];
          this.emit();
          void this.saveRequests();
        }
      }
      return false;
    }
  },

  getRequestTime: function (): { min: number; sec: number } {
    return VideoListHelper.getPlayableTime(this.request);
  },

  addCommentReflection: async function (n: number): Promise<void> {
    const vinfo = this.request[n];
    if (!vinfo) return;
    await NicoLiveComment.addCommentReflection(vinfo.request_user_id);
  },

  openJwidSearch: async function (n: number): Promise<void> {
    const item = this.request[n];
    if (!item) return;
    await browser.storage.local.set({
      jwid: {
        code: item.rights_code,
        title: '',
      },
    });
    OpenLink('http://www2.jasrac.or.jp/eJwid/main.jsp?trxID=F00100');
  },

  contextMenu: function (n: number, key: string, options: ContextMenuClickEvent): void {
    const item = this.request[n];
    if (!item) return;

    switch (key) {
      case 'pin_next':
        NicoLiveHelper.togglePinnedNext('request', item);
        break;

      case 'copy':
        CopyToClipboard(item.video_id);
        break;

      case 'copy_all':
        VideoListHelper.copyAllIds(this.request);
        break;

      case 'to_stock':
        NicoLiveStock.addStockDirect(item);
        break;

      case 'compaction':
        this.compactRequest(n);
        break;

      case 'profile':
        OpenLink('http://www.nicovideo.jp/user/' + item.user_id);
        break;

      case 'reflection':
        void this.addCommentReflection(n);
        break;

      default:
        VideoListHelper.addVideoToMylist(item.video_id, key, options);
        break;
    }
  },

  changeSet: async function (setNo: number): Promise<void> {
    this.setNo = setNo;
    localStorage.setItem('request-setno', String(setNo));
    await this.loadRequests();
  },

  setSetName: async function (setNo: number, name: string): Promise<void> {
    this.setNames = VideoListHelper.updateSetName(this.setNames, setNo, name);
    this.emit();
    await VideoListHelper.saveSetNames('request-set-names', this.setNames);
  },

  init: async function (): Promise<void> {
    this.setNo = Number(localStorage.getItem('request-setno') || 0);
    this.setNames = await VideoListHelper.loadSetNames('request-set-names');
    await this.loadRequests();
    this.loadNGVideo();
    this.emit();
  },
};
