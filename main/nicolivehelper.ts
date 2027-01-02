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
import { NicoApi } from '../libs/nicoapi';
import {
  ChunkedEntry,
  ChunkedMessage,
  ProtobufReader,
  type ChunkedMessageData,
  type ProtobufDecoder,
} from '../libs/protobuf-schema';
import {
  CopyObject,
  CopyToClipboard,
  FormatCommas,
  GetCurrentTime,
  GetDateString,
  GetDateTimeString,
  GetParameterByName,
  GetRandomInt,
  GetTimeString,
  GetXmlText,
  HttpFetch,
  MergeSimpleObject,
  ShuffleArray,
  Wait,
  ZenToHan,
  restorehtmlspecialchars,
  setExtensionVersion,
} from '../libs/utils';
import { Talker } from '../libs/webspeech';
import { CCDB } from './cc/ccdb';
import { Comm } from './comm';
import { NicoLiveComment } from './comment';
import { Config, type ConfigType } from './config';
import { Comment, VideoInformation, type ChatbotRule, type LiveProp } from './datastruct';
import { DB } from './db/initdb';
import { NicoLiveHistory } from './history';
import { NicoLiveMylist } from './mylist';
import { NicoLiveRequest } from './request';
import { NicoLiveStock } from './stock';
import { UserManage } from './usermanage';

type Listener = () => void;

export type PinnedNextSource = 'request' | 'stock' | 'history';

export interface PinnedNextVideo {
  source: PinnedNextSource;
  video: VideoInformation;
}

export type NextPlayPreview =
  | { kind: 'pinned'; source: PinnedNextSource; video: VideoInformation }
  | { kind: 'video'; source: 'request' | 'stock'; video: VideoInformation }
  | { kind: 'random'; source: 'request' | 'stock' }
  | { kind: 'none' };

export const pname_whitelist: Record<string, boolean> = {};

export function getPullNotificationText(message: ChunkedMessageData['message']): string {
  const nicoad = message?.nicoad;
  if (nicoad?.v1) {
    return nicoad.v1.message || '';
  }
  if (nicoad?.v0?.latest) {
    const latest = nicoad.v0.latest;
    const advertiser = latest.advertiser ? `${latest.advertiser}さん` : '';
    const messageText = latest.message ? `「${latest.message}」` : '';
    return `提供：${advertiser}${messageText}（${latest.point ?? 0}pt）`;
  }

  const simpleNotificationV2 = message?.simpleNotificationV2;
  if (simpleNotificationV2?.message) {
    return simpleNotificationV2.message;
  }

  const simpleNotification = message?.simpleNotification;
  if (!simpleNotification) return '';

  switch (simpleNotification.message) {
    case 'ichiba':
      return simpleNotification.ichiba || '';
    case 'quote':
      return simpleNotification.quote || '';
    case 'emotion':
      return simpleNotification.emotion || '';
    case 'cruise':
      return simpleNotification.cruise || '';
    case 'programExtended':
      return simpleNotification.programExtended || '';
    case 'rankingIn':
      return simpleNotification.rankingIn || '';
    case 'rankingUpdated':
      return simpleNotification.rankingUpdated || '';
    case 'visited':
      return simpleNotification.visited || '';
    case 'supporterRegistered':
      return simpleNotification.supporterRegistered || '';
    case 'userLevelUp':
      return simpleNotification.userLevelUp || '';
    default:
      return (
        simpleNotification.ichiba ||
        simpleNotification.quote ||
        simpleNotification.emotion ||
        simpleNotification.cruise ||
        simpleNotification.programExtended ||
        simpleNotification.rankingIn ||
        simpleNotification.rankingUpdated ||
        simpleNotification.visited ||
        simpleNotification.supporterRegistered ||
        simpleNotification.userLevelUp ||
        ''
      );
  }
}

/**
 * 動画情報のXMLをJavascriptオブジェクトにする.
 * @throws {string} エラーコード
 */
export function extractVideoInfo(xml: Document | null): VideoInformation {
  if (!xml) throw 'no xml';
  const info = new VideoInformation();

  const error = GetXmlText(xml, '/nicovideo_thumb_response/error/code');
  if (error) {
    // COMMUNITY or NOT_FOUND or DELETED
    throw error;
  }

  const root = xml.getElementsByTagName('thumb')[0];
  if (!root) throw 'no thumb tag';

  let tagscnt = 0;
  for (let i = 0; i < root.childNodes.length; i++) {
    const node = root.childNodes[i];
    if (node.nodeType !== Node.ELEMENT_NODE) continue;
    const elem = node as Element;
    const textContent = elem.textContent || '';

    switch (elem.tagName) {
      case 'user_id':
        info.user_id = textContent;
        break;
      case 'user_nickname':
        info.user_nickname = textContent;
        break;
      case 'video_id':
        info.video_id = textContent;
        break;
      case 'title':
        info.title = restorehtmlspecialchars(textContent);
        break;
      case 'description':
        info.description = restorehtmlspecialchars(textContent).replace(/　/g, ' ');
        info.description = info.description.replace(/<.*?>/g, '');
        break;
      case 'thumbnail_url':
        info.thumbnail_url = textContent;
        break;
      case 'first_retrieve': {
        const d = new Date(textContent);
        info.first_retrieve = d.getTime() / 1000;
        break;
      }
      case 'length': {
        info.length = textContent;
        const len = info.length.match(/\d+/g);
        if (len && len.length >= 2) {
          info.length_ms = (parseInt(len[0], 10) * 60 + parseInt(len[1], 10)) * 1000;
        }
        break;
      }
      case 'view_counter':
        info.view_counter = parseInt(textContent, 10);
        break;
      case 'comment_num':
        info.comment_num = parseInt(textContent, 10);
        break;
      case 'mylist_counter':
        info.mylist_counter = parseInt(textContent, 10);
        break;
      case 'tags': {
        let domain = elem.getAttribute('domain') || 'jp';
        const tagNodes = elem.getElementsByTagName('tag');
        if (!info.tags) {
          info.tags = {};
          info.tags_locked = {};
        }
        if (!info.tags[domain]) {
          info.tags[domain] = [];
          info.tags_locked[domain] = [];
        } else {
          domain = 'tag' + tagscnt;
          info.tags[domain] = [];
          info.tags_locked[domain] = [];
        }
        if (!info.tags_array) info.tags_array = [];
        for (let j = 0; j < tagNodes.length; j++) {
          const item = tagNodes[j];
          const tag = restorehtmlspecialchars(ZenToHan(item.textContent || ''));
          info.tags[domain].push(tag);
          info.tags_array.push(tag);

          const tmp = item.getAttribute('lock');
          info.tags_locked[domain].push(Boolean(tmp));
        }
        tagscnt++;
        break;
      }
      case 'size_high': {
        const sizeVal = parseInt(textContent, 10);
        info.filesize = sizeVal;
        info.highbitrate = ((sizeVal * 8) / (info.length_ms / 1000) / 1000).toFixed(2);
        break;
      }
      case 'size_low': {
        const sizeVal = parseInt(textContent, 10);
        info.lowbitrate = ((sizeVal * 8) / (info.length_ms / 1000) / 1000).toFixed(2);
        break;
      }
      case 'movie_type':
        info.movie_type = textContent;
        break;
      case 'no_live_play':
        info.no_live_play = parseInt(textContent, 10);
        break;
      default:
        break;
    }
  }

  if (!info.video_id) {
    throw 'no video id.';
  }

  try {
    info.mylistcomment = NicoLiveMylist.mylist_itemdata['_' + info.video_id].description;
  } catch {
    info.mylistcomment = '';
  }

  return info;
}

/**
 * 動画情報を取得する.
 */
export async function getVideoInfo(video_id: string): Promise<VideoInformation> {
  const xml = await NicoApi.getthumbinfo(video_id);
  try {
    const vinfo = extractVideoInfo(xml);
    vinfo.video_id = video_id;
    return vinfo;
  } catch (e) {
    console.log('extract failed:' + e + ' ' + video_id);
    throw e;
  }
}

/**
 * 配列をソートする.
 * @param queue ソートする配列
 * @param type ソート方法
 * @param order 昇順(1) or 降順(-1)
 */
export function sortVideoList(queue: VideoInformation[], type: number, order: number): void {
  queue.sort((a, b) => {
    let tmpa = 0;
    let tmpb = 0;
    switch (type) {
      case 0: // 再生数.
        tmpa = a.view_counter;
        tmpb = b.view_counter;
        break;
      case 1: // コメ.
        tmpa = a.comment_num;
        tmpb = b.comment_num;
        break;
      case 2: // マイリス.
        tmpa = a.mylist_counter;
        tmpb = b.mylist_counter;
        break;
      case 3: // 時間.
        tmpa = a.length_ms;
        tmpb = b.length_ms;
        break;
      case 4: // 投稿日.
      default:
        tmpa = a.first_retrieve;
        tmpb = b.first_retrieve;
        break;
      case 5: // マイリス率.
        tmpa = a.mylist_counter / a.view_counter;
        tmpb = b.mylist_counter / b.view_counter;
        break;
      case 6: // タイトル.
        if (a.title < b.title) {
          return -order;
        } else {
          return order;
        }
      case 7: // マイリス登録日.
        tmpa = a.registerDate || 0;
        tmpb = b.registerDate || 0;
        break;
      case 8: // 宣伝ポイント.
        tmpa = a.uadp || 0;
        tmpb = b.uadp || 0;
        break;
      case 9: // ビットレート
        tmpa = Number(a.highbitrate);
        tmpb = Number(b.highbitrate);
        break;
    }
    return (tmpa - tmpb) * order;
  });
}

/**
 * 与えられたstrがP名かどうか.
 */
export function isPName(str: string): boolean {
  if (pname_whitelist['_' + str]) {
    return true;
  }

  if (
    str.match(
      /(PSP|アイドルマスターSP|m[a@]shup|drop|step|overlap|vocaloid_map|mikunopop|mikupop|ship|dump|sleep)$/i
    )
  )
    return false;
  if (
    str.match(
      /(M[A@]D|joysound|MMD|HD|2D|3D|4D|vocaloud|world|頭文字D|イニシャルD|(吸血鬼|バンパイア)ハンターD|TOD|oid|clannad|2nd|3rd|second|third|append|CD|DVD|solid|vivid|hard)$/i
    )
  )
    return false;
  const t = str.match(/.*([^jO][pP]|jP)[)]?$/);
  if (t) {
    return true;
  }
  // D名
  return Boolean(str.match(/.*[^E][D]$/));
}

/**
 * P名を取得する
 */
export function getPName(item: VideoInformation): string {
  const pname: string[] = [];
  try {
    for (const tag of item.tags['jp'] || []) {
      if (isPName(tag)) {
        pname.push(tag);
      }
    }
  } catch {
    // ignore
  }
  if (pname.length) {
    const n = pname.length;
    for (let i = 0; i < n; i++) {
      if (!pname[i]) continue;
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        if (pname[j].indexOf('(' + pname[i] + ')') !== -1) {
          pname[j] = '';
        }
      }
    }
    return pname.filter(Boolean).join(', ');
  }
  return '';
}

/**
 * コメント送信待ち時間のミリ秒を返す.
 */
export function calcBackoffTime(c: number): number {
  let count = c;
  if (count > 5) count = 5;
  if (count <= 1) count = 2;
  const k = GetRandomInt(1, Math.pow(2, count) - 1);
  return 250 + k * 0.25 * 1000;
}

export const NicoLiveHelper = {
  version: '',
  liveProp: null as LiveProp | null, // 生放送情報(ニコ生から取得する)
  connecttime: 0, // 生放送への接続時刻
  nico_user_id: '', // ニコニコ動画のユーザーID

  live_begintime: 0, // 放送開始時刻(UNIX時間)
  live_endtime: 0, // 放送終了時刻(UNIX時間)
  currentVideo: null as VideoInformation | null, // 現在再生中の動画

  chatbot_config: [] as ChatbotRule[],

  _autoplay_timer: null as ReturnType<typeof setTimeout> | null,
  _seat_interval: undefined as ReturnType<typeof setInterval> | undefined,
  _alert_timer: undefined as ReturnType<typeof setTimeout> | undefined,
  _update_interval: undefined as ReturnType<typeof setInterval> | undefined,
  _comm: null as Comm | null,
  _lock: false,
  _remain_timer_format_type: 0, // 0:残り時間, 1:経過時間, 2:動画再生終了時の枠残り時間

  endpointUrl: 'https://services-eapi.spi.nicovideo.jp',

  // UI 状態（React コンポーネントが購読）
  playStyle: 0 as 0 | 1 | 2,
  allowRequest: 0 as 0 | 1,
  stockRandom: false,
  volumeSliderValue: 5, // 0..10 (実音量は / 10)
  micVolumeSliderValue: 0, // 0..10 (実音量は / 10)
  isAutoplaying: false,
  listenersText: '0',
  liveProgressText: '0:00',
  liveProgressTitle: '放送経過時間',
  videoProgressText: '---(-0:00)',
  videoProgressPercent: 0,
  alertMessage: '',
  alertVisible: false,
  alertActionLabel: null as string | null,
  alertAction: null as (() => void) | null,
  needsHostPermission: false,
  communityLabel: '',
  liveTitle: '[オフライン]',
  liveCaster: '---',
  pinnedNext: null as PinnedNextVideo | null,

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

  isConnected: function (): boolean {
    return Boolean(this.connecttime);
  },

  isCaster: function (): boolean {
    try {
      if (!this.liveProp) return true;
      return this.liveProp.user.isBroadcaster;
    } catch {
      return true;
    }
  },

  getPlayStyle: function (): number {
    return this.playStyle;
  },

  setPlayStyle: function (style: 0 | 1 | 2): void {
    this.playStyle = style;
    if (style === 0) {
      this.setAutoplayIndicator(false);
    } else {
      this.setAutoplayIndicator(Boolean(this._autoplay_timer));
    }
    browser.storage.local.set({ playstyle: style });
    this.emit();
  },

  getRequestAllowedStatus: function (): number {
    return this.allowRequest;
  },

  setRequestAllowedStatus: function (status: 0 | 1): void {
    this.allowRequest = status;
    this.emit();
  },

  setStockRandom: function (flg: boolean): void {
    this.stockRandom = flg;
    localStorage.setItem('stock-random', String(flg));
    this.emit();
  },

  getLiveTitle: function (): string {
    try {
      return this.liveProp?.program.title || '';
    } catch {
      return '';
    }
  },

  getLiveId: function (): string {
    try {
      return this.liveProp?.program.nicoliveProgramId || '';
    } catch {
      return '';
    }
  },

  getCommunityId: function (): string | null {
    try {
      return this.liveProp?.community?.id || null;
    } catch {
      return null;
    }
  },

  getVolume: function (): number {
    return this.volumeSliderValue / 10;
  },

  setVolumeSliderValue: function (val: number): void {
    this.volumeSliderValue = val;
    this.emit();
  },

  getMicrophoneVolume: function (): number {
    return this.micVolumeSliderValue / 10;
  },

  setMicVolumeSliderValue: function (val: number): void {
    this.micVolumeSliderValue = val;
    this.emit();
  },

  setProgressMain: function (p: number): void {
    this.videoProgressPercent = p;
    this.emit();
  },

  setAutoplayIndicator: function (flg: boolean): void {
    this.isAutoplaying = flg;
    this.emit();
  },

  cycleRemainTimerFormat: function (): void {
    this._remain_timer_format_type = (this._remain_timer_format_type + 1) % 3;
    this.updateVideoProgress(GetCurrentTime());
  },

  /**
   * アンケートする.
   */
  enquete: async function (
    q: string,
    a1?: string,
    a2?: string,
    a3?: string,
    a4?: string,
    a5?: string,
    a6?: string,
    a7?: string,
    a8?: string,
    a9?: string
  ): Promise<void> {
    if (!q || !a1 || !a2) return;
    const url = `http://live2.nicovideo.jp/unama/api/v3/programs/${this.getLiveId()}/enquete`;
    const items = [a1, a2, a3, a4, a5, a6, a7, a8, a9].filter((v): v is string => Boolean(v));
    const data = { question: q, items };

    try {
      const res = await HttpFetch('POST', url, {
        headers: {
          'Content-type': 'application/json;charset=utf-8',
          'X-Public-Api-Token': this.liveProp?.site.relive.csrfToken || '',
        },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        console.log(`${res.status} ${await res.text()}`);
      }
    } catch (e) {
      console.log(e);
    }
  },

  enqueteShowResult: async function (): Promise<void> {
    const url = `http://live2.nicovideo.jp/unama/api/v3/programs/${this.getLiveId()}/enquete/show_result`;
    try {
      const res = await HttpFetch('POST', url, {
        headers: { 'X-Public-Api-Token': this.liveProp?.site.relive.csrfToken || '' },
      });
      if (!res.ok) {
        console.log(`${res.status} ${await res.text()}`);
      }
    } catch (e) {
      console.log(e);
    }
  },

  enqueteEnd: async function (): Promise<void> {
    const url = `http://live2.nicovideo.jp/unama/api/v3/programs/${this.getLiveId()}/enquete/end`;
    try {
      const res = await HttpFetch('POST', url, {
        headers: { 'X-Public-Api-Token': this.liveProp?.site.relive.csrfToken || '' },
      });
      if (!res.ok) {
        console.log(`${res.status} ${await res.text()}`);
      }
    } catch (e) {
      console.log(e);
    }
  },

  /**
   * 動画情報をコメント
   */
  sendVideoInfo: async function (_vinfo?: VideoInformation | null): Promise<void> {
    const vinfo_command: Array<keyof ConfigType> = [
      'vinfo-command-1',
      'vinfo-command-2',
      'vinfo-command-3',
      'vinfo-command-4',
    ];
    const vinfo_comment: Array<keyof ConfigType> = [
      'vinfo-comment-1',
      'vinfo-comment-2',
      'vinfo-comment-3',
      'vinfo-comment-4',
    ];

    for (let i = 0; i < vinfo_comment.length; i++) {
      const cmd = String(Config[vinfo_command[i]] || '');
      const txt = String(Config[vinfo_comment[i]] || '');
      if (!txt) break;
      void this.postCasterComment(txt, cmd, '', false);
      await Wait(Config['videoinfo-interval'] * 1000);
    }
  },

  /**
   * 動画再生を停止する.
   */
  stopVideo: async function (): Promise<boolean> {
    if (!this.isConnected() || !this.isCaster()) {
      throw null;
    }

    const url = `${this.endpointUrl}/v1/tools/live/contents/${this.getLiveId()}/quotation`;
    const res = await HttpFetch('DELETE', url, { body: '{}' });
    if (!res.ok) {
      const text = await res.text();
      console.log(`${res.status} ${text}`);
      const err = JSON.parse(text);
      this.showAlert(`${err.meta.errorMessage}`);
      throw err;
    }
    this.currentVideo = null;
    this.setProgressMain(0);
    this.setAutoplayIndicator(false);
    if (this._autoplay_timer) {
      clearTimeout(this._autoplay_timer);
      this._autoplay_timer = null;
    }
    this.updateVideoProgress(GetCurrentTime());
    return true;
  },

  /**
   * 次の動画を再生するタイマーを設定する.
   */
  setNextPlayTimer: function (next: number): void {
    if (this._autoplay_timer) {
      clearTimeout(this._autoplay_timer);
    }

    this._autoplay_timer = setTimeout(() => {
      if (this.getPlayStyle() !== 0) {
        void this.playNext();
      } else {
        this.setAutoplayIndicator(false);
        if (this._autoplay_timer) {
          clearTimeout(this._autoplay_timer);
          this._autoplay_timer = null;
        }
      }
    }, next * 1000);

    console.log(`次動画再生: ${Math.trunc(next)}秒後`);
    this.setAutoplayIndicator(this.getPlayStyle() !== 0);
  },

  /**
   * 動画IDを直接指定して動画を再生する.
   */
  playVideoDirect: async function (video_id: string): Promise<void> {
    try {
      const vinfo = await this.getVideoInfo(video_id);
      await this.playVideo(vinfo);
    } catch {
      this.showAlert(`${video_id} を再生できませんでした`);
    }
  },

  /**
   * 動画を再生する.
   */
  playVideo: async function (vinfo: VideoInformation, is_change_volume?: boolean): Promise<boolean> {
    const current = await HttpFetch(
      'GET',
      `${this.endpointUrl}/v1/tools/live/contents/${this.getLiveId()}/quotation`
    );

    if (!this.isConnected() || !this.isCaster()) {
      throw null;
    }
    if (GetCurrentTime() >= this.live_endtime) {
      this.showAlert('放送終了時刻を過ぎたため再生できません');
      throw null;
    }

    const video_id = vinfo.video_id;
    const newplay_url = `${this.endpointUrl}/v1/tools/live/contents/${this.getLiveId()}/quotation`;
    const changeurl = `${this.endpointUrl}/v1/tools/live/contents/${this.getLiveId()}/quotation/contents`;
    const newplay = current.status === 404;

    const volume = this.getVolume();
    const micvolume = this.getMicrophoneVolume();
    const data: Record<string, unknown> = {
      contents: [
        {
          id: video_id,
          type: 'video',
        },
      ],
    };
    if (newplay) {
      data.layout = {
        main: {
          source: 'quote',
          volume,
        },
        sub: {
          isSoundOnly: true,
          source: 'self',
          volume: micvolume,
        },
      };
      data.repeat = false;
      data.enableAddViewCount = true;
    }

    const res = await HttpFetch(newplay ? 'POST' : 'PATCH', newplay ? newplay_url : changeurl, {
      headers: { 'Content-type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      const text = await res.text();
      console.log(`${res.status} ${text}`);

      let err: { meta?: { errorMessage?: string } } | null = null;
      try {
        err = JSON.parse(text);
      } catch {
        this.showAlert(`${vinfo.video_id}: 再生に失敗しました (${res.status})`);
        throw null;
      }
      this.showAlert(`${vinfo.video_id}: ${err?.meta?.errorMessage ?? res.status}`);
      throw err;
    }

    this.currentVideo = CopyObject(vinfo);
    if (!is_change_volume) {
      if (this.pinnedNext?.video.video_id === vinfo.video_id) {
        this.pinnedNext = null;
      }
      NicoLiveHistory.addHistory(vinfo);
      void this.sendVideoInfo(vinfo);

      const now = GetCurrentTime();
      this.currentVideo.play_begin = now;
      this.currentVideo.play_end = now + Math.trunc(this.currentVideo.length_ms / 1000);

      const next = Math.trunc(this.currentVideo.length_ms / 1000 + Config['autoplay-interval']);
      this.setNextPlayTimer(next);
    }
    this.updateVideoProgress(GetCurrentTime());
    return true;
  },

  /**
   * 次に再生する動画を1曲ピン留めする.
   */
  setPinnedNext: function (source: PinnedNextSource, video: VideoInformation): void {
    if (video.no_live_play) return;
    this.pinnedNext = {
      source,
      video: CopyObject(video),
    };
    this.emit();
  },

  /**
   * 次に再生する動画のピン留めを解除する.
   */
  clearPinnedNext: function (): void {
    if (!this.pinnedNext) return;
    this.pinnedNext = null;
    this.emit();
  },

  /**
   * 指定動画がピン留め中かどうかを返す.
   */
  isPinnedNext: function (source: PinnedNextSource, videoId: string): boolean {
    return Boolean(
      this.pinnedNext &&
        this.pinnedNext.source === source &&
        this.pinnedNext.video.video_id === videoId
    );
  },

  /**
   * 次に再生する動画のピン留めをトグルする.
   */
  togglePinnedNext: function (source: PinnedNextSource, video: VideoInformation): void {
    if (this.isPinnedNext(source, video.video_id)) {
      this.clearPinnedNext();
    } else {
      this.setPinnedNext(source, video);
    }
  },

  /**
   * 現在のルールとピン留め状態から次に再生される動画のプレビュー情報を返す.
   */
  getNextPlayPreview: function (): NextPlayPreview {
    if (this.pinnedNext) {
      return {
        kind: 'pinned',
        source: this.pinnedNext.source,
        video: this.pinnedNext.video,
      };
    }

    const checkInTime = Boolean(Config['play-in-time'] && this.live_endtime > 0);
    const remain = checkInTime ? (this.live_endtime - GetCurrentTime()) * 1000 : Infinity;

    const nextRequest = NicoLiveRequest.request.find(
      (v) => v && !v.no_live_play && (!checkInTime || v.length_ms <= remain)
    );
    if (nextRequest) {
      if (this.getPlayStyle() === 2) {
        return { kind: 'random', source: 'request' };
      }
      return { kind: 'video', source: 'request', video: nextRequest };
    }

    const nextStock = NicoLiveStock.stock.find(
      (v) => v && !v.no_live_play && !v.is_played && (!checkInTime || v.length_ms <= remain)
    );
    if (nextStock) {
      if (this.getPlayStyle() === 2 || this.stockRandom) {
        return { kind: 'random', source: 'stock' };
      }
      return { kind: 'video', source: 'stock', video: nextStock };
    }

    return { kind: 'none' };
  },

  _playPinnedVideo: async function (pinned: PinnedNextVideo): Promise<boolean> {
    if (pinned.source === 'request') {
      const idx = NicoLiveRequest.request.findIndex((v) => v.video_id === pinned.video.video_id);
      if (idx >= 0) {
        return await NicoLiveRequest.playVideo(idx);
      }
    } else if (pinned.source === 'stock') {
      const idx = NicoLiveStock.stock.findIndex((v) => v.video_id === pinned.video.video_id);
      if (idx >= 0) {
        return await NicoLiveStock.playVideo(idx);
      }
    }
    try {
      return await this.playVideo(pinned.video);
    } catch {
      return false;
    }
  },

  /**
   * 次の動画を再生する.
   */
  playNext: async function (): Promise<void> {
    if (!this.isConnected()) return;
    if (this._lock) {
      console.log('次の動画の再生処理中です');
      this.showAlert('次の動画の再生待機中です');
      return;
    }
    this._lock = true;
    try {
      await this._playNext();
    } catch {
      // ignore
    }
    this._lock = false;
  },

  _playNext: async function (): Promise<void> {
    const ps = this.getPlayStyle();
    const is_random = this.stockRandom;
    let play_count = 0;
    let failedPinned: { source: PinnedNextSource; videoId: string } | null = null;

    if (this.pinnedNext) {
      const pinned = this.pinnedNext;
      this.pinnedNext = null;
      this.emit();

      if (play_count < 5 && !pinned.video.no_live_play) {
        play_count++;
        const result = await this._playPinnedVideo(pinned);
        if (result) return;
        failedPinned = { source: pinned.source, videoId: pinned.video.video_id };
        if (play_count < 5) await Wait(2500);
      }
    }

    const request = NicoLiveRequest.request;
    const stock = NicoLiveStock.stock;

    const ridx = request.map((_, i) => i);
    const sidx = stock.map((_, i) => i);

    if (ps === 2) {
      ShuffleArray(ridx);
    }
    if (ps === 2 || is_random) {
      ShuffleArray(sidx);
    }

    for (let i = 0; i < ridx.length; i++) {
      const vinfo = request[ridx[i]];
      if (
        failedPinned &&
        failedPinned.source === 'request' &&
        vinfo?.video_id === failedPinned.videoId
      ) {
        continue;
      }
      if (play_count < 5 && vinfo && !vinfo.no_live_play) {
        if (Config['play-in-time']) {
          const remain = (this.live_endtime - GetCurrentTime()) * 1000;
          if (vinfo.length_ms > remain) continue;
        }
        play_count++;
        const result = await NicoLiveRequest.playVideo(ridx[i]);
        if (result) return;
        if (play_count < 5) await Wait(2500);
      }
    }
    for (let i = 0; i < sidx.length; i++) {
      const vinfo = stock[sidx[i]];
      if (
        failedPinned &&
        failedPinned.source === 'stock' &&
        vinfo?.video_id === failedPinned.videoId
      ) {
        continue;
      }
      if (play_count < 5 && vinfo && !vinfo.no_live_play && !vinfo.is_played) {
        if (Config['play-in-time']) {
          const remain = (this.live_endtime - GetCurrentTime()) * 1000;
          if (vinfo.length_ms > remain) continue;
        }
        play_count++;
        const result = await NicoLiveStock.playVideo(sidx[i]);
        if (result) return;
        if (play_count < 5) await Wait(2500);
      }
    }

    this.showAlert('再生できる動画がありませんでした。または、番組開始しているか確認してください。');
    this.setAutoplayIndicator(false);
  },

  /**
   * 現在再生している動画IDを返す.
   */
  getCurrentVideo: async function (): Promise<string> {
    const current = await HttpFetch(
      'GET',
      `https://services-eapi.spi.nicovideo.jp/v1/tools/live/contents/${this.getLiveId()}/quotation`
    );
    if (current.status !== 404) {
      const contents = await current.json();
      console.log(contents);
      return (contents.currentContent?.id as string | undefined) || '';
    }
    return '';
  },

  initProgressBar: async function (): Promise<void> {
    const video_id = await this.getCurrentVideo();
    console.log(`Current video: ${video_id}`);
    if (!video_id) {
      return;
    }

    const vinfo = await this.getVideoInfo(video_id);
    this.currentVideo = vinfo;
    this.currentVideo.play_begin = GetCurrentTime();
    this.currentVideo.play_end = GetCurrentTime();
    this.videoProgressText = vinfo.title;
    this.emit();
  },

  /**
   * スタートアップコメントを送信する.
   */
  sendStartupComment: async function (): Promise<void> {
    if (!this.isCaster()) return;
    const liveprogress = GetCurrentTime() - this.live_begintime;
    // 3分経過したらスタートアップコメントしない
    if (liveprogress > 180) return;

    const db = CCDB.initDB();

    const keys: string[] = [];
    const by_community = Config['startup-comment-by-community'];
    if (by_community) {
      const cid = this.getCommunityId();
      if (cid) keys.push(cid);
    }
    if (Config['startup-comment']) {
      keys.push(Config['startup-comment']);
    }

    let text: string | undefined;
    for (const k of keys) {
      const file = await db.ccfile.get(k);
      text = file && file.text;
      if (text) break;
    }
    if (!text) return;

    const text_array = text.split(/\n|\r|\r\n/);
    for (const line of text_array) {
      await Wait(5000);
      console.log(line);
      void this.postCasterComment(line, '', '', false);
    }
  },

  /**
   * 文字列のマクロ展開を行う.
   */
  replaceMacros: function (str: string, info: VideoInformation | null): string {
    const replacefunc = (s: string, p: string): string => {
      let tmp: string | number = s;
      if (p.match(/^=/)) {
        return '';
      }
      switch (p) {
        default: {
          const reqstatMatch = p.match(/^reqstat:(.*?):(.*?)$/);
          if (reqstatMatch) {
            const msgs = [reqstatMatch[1], reqstatMatch[2]];
            tmp = msgs[NicoLiveHelper.getRequestAllowedStatus()] ?? '';
          }
          break;
        }
        case 'id':
          if (!info?.video_id) break;
          tmp = info.video_id;
          break;
        case 'title':
          if (!info?.title) break;
          tmp = info.title;
          break;
        case 'date':
          if (!info?.first_retrieve) break;
          tmp = GetDateString(info.first_retrieve * 1000, true);
          break;
        case 'length':
          if (!info?.length) break;
          tmp = info.length;
          break;
        case 'view':
          if (!info || (!info.view_counter && typeof info.view_counter !== 'number')) break;
          tmp = FormatCommas(info.view_counter);
          break;
        case 'comment':
          if (!info || (!info.comment_num && typeof info.comment_num !== 'number')) break;
          tmp = FormatCommas(info.comment_num);
          break;
        case 'mylist':
          if (!info || (!info.mylist_counter && typeof info.mylist_counter !== 'number')) break;
          tmp = FormatCommas(info.mylist_counter);
          break;
        case 'mylistrate':
          if (!info) break;
          if (!info.mylist_counter && typeof info.mylist_counter !== 'number') break;
          if (!info.view_counter && typeof info.view_counter !== 'number') break;
          if (info.view_counter === 0) {
            tmp = '0.0%';
          } else {
            tmp = ((100 * info.mylist_counter) / info.view_counter).toFixed(1) + '%';
          }
          break;
        case 'tags':
          if (!info?.tags?.['jp']) break;
          tmp = info.tags['jp'].join('　');
          tmp = tmp.replace(/(.{35,}?)　/g, '$1<br>');
          break;
        case 'username':
          tmp = info?.user_nickname || '';
          break;
        case 'pname':
          if (!info || info.video_id == null || info.tags?.['jp'] == null) break;
          tmp = getPName(info);
          break;
        case 'additional':
          break;
        case 'description': {
          const descMatch = info?.description?.match(/.{1,40}/);
          tmp = descMatch ? descMatch[0] : '';
          break;
        }
        case 'comment_no':
          tmp = info?.comment_no || 0;
          break;
        case 'requestnum': {
          let remainrequest = 0;
          NicoLiveRequest.request.forEach((item) => {
            if (!item.is_played && !item.no_live_play) remainrequest++;
          });
          tmp = remainrequest;
          break;
        }
        case 'requesttime': {
          const reqtime = NicoLiveRequest.getRequestTime();
          tmp = GetTimeString(reqtime.min * 60 + reqtime.sec);
          break;
        }
        case 'stocknum': {
          let remainstock = 0;
          NicoLiveStock.stock.forEach((item) => {
            if (!item.is_played && !item.no_live_play) remainstock++;
          });
          tmp = remainstock;
          break;
        }
        case 'stocktime': {
          const stocktime = NicoLiveStock.getStockTime();
          tmp = GetTimeString(stocktime.min * 60 + stocktime.sec);
          break;
        }
        case 'mylistcomment':
          tmp = info?.mylistcomment || '';
          break;
        case 'pref:min-ago':
          tmp = Config.notice?.time ?? '';
          break;
        case 'end-time':
          tmp = GetDateString(NicoLiveHelper.live_endtime * 1000, true);
          break;
        case 'live-id':
          tmp = NicoLiveHelper.getLiveId();
          break;
        case 'live-title':
          tmp = NicoLiveHelper.getLiveTitle();
          break;
      }
      return String(tmp);
    };

    // String.replace()だとネストが処理できないので自前で置換
    let r = '';
    let token = '';
    let nest = 0;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charAt(i);
      switch (nest) {
        case 0:
          if (ch === '{') {
            nest++;
            token += ch;
            break;
          }
          r += ch;
          break;
        default:
          token += ch;
          if (ch === '{') nest++;
          if (ch === '}') {
            nest--;
            if (nest <= 0) {
              try {
                r += replacefunc(token, token.substring(1, token.length - 1));
              } catch {
                // ignore
              }
              token = '';
            }
          }
          break;
      }
    }
    return r;
  },

  isPName,
  getPName,
  calcBackoffTime,
  extractVideoInfo,
  getVideoInfo,
  sortVideoList,

  /**
   * 特殊コマンドの実行
   */
  commandComment: async function (text: string, mail: string, name: string): Promise<void> {
    const match = text.match(/^\/(\w+)\s+(.*)$/);
    if (!match) return;

    const cmd = match[1];
    const body = match[2];

    switch (cmd) {
      case 'choice': {
        const video_ids = body.split(/\s+/);
        let choice: string | undefined = video_ids[GetRandomInt(0, video_ids.length - 1)];
        console.log(`play:${choice}`);
        if (choice.indexOf('db:') === 0) {
          const picked = await DB.choice(choice.substring(3));
          console.log(picked);
          if (!picked) {
            return;
          }
          choice = picked.video_id;
        }
        await this.playVideoDirect(choice);
        break;
      }

      case 'perm':
        await this.postCasterComment(body, mail, name, true);
        break;
    }
  },

  /**
   * 新配信で運営コメント送信をする.
   */
  postCasterComment: async function (
    text: string,
    mail = '',
    name = '',
    isPerm = false,
    cnt = 0
  ): Promise<void> {
    if (text === '') return;
    if (!this.isCaster()) return;

    if (text.indexOf('/') === 0) {
      await this.commandComment(text, mail, name);
      return;
    }

    const url = `https://live2.nicovideo.jp/unama/api/v3/programs/${this.getLiveId()}/broadcaster_comment`;
    let expanded = this.replaceMacros(text, this.currentVideo);
    expanded = expanded.replace(/<br>/gi, '\n');

    const form = new FormData();
    form.append('text', expanded);
    form.append('command', mail);
    form.append('name', name);
    form.append('isPermanent', String(Boolean(isPerm)));

    const res = await HttpFetch('PUT', url, {
      headers: { 'X-Public-Api-Token': this.liveProp?.site.relive.csrfToken || '' },
      body: form,
    });
    if (!res.ok) {
      const text2 = await res.text();
      console.log(`${res.status} ${text2}`);
      const error = JSON.parse(text2);
      const errMsg: string = error.meta.errorMessage || error.meta.errorCode || '';
      console.log(`コメント送信: ${errMsg}`);
      if (errMsg.match(/リクエスト間隔が短/)) {
        const ms = this.calcBackoffTime(cnt + 1);
        console.log(`${ms}ミリ 秒待機します(${cnt + 1})`);
        await Wait(ms);
        await this.postCasterComment(expanded, mail, name, isPerm, cnt + 1);
      } else {
        this.showAlert(`コメント送信: ${errMsg}`);
      }
      return;
    }
    console.log(`Comment posted: ${await res.text()}`);
  },

  /**
   * 視聴者コメントをする.
   */
  sendComment: function (mail: string, text: string): void {
    if (!text) return;
    // JASRACコードの-を=に変換
    let body = text.replace(/((...)[-](....)[-](.))/g, '$2=$3=$4');
    body = body.replace(/<br>/gi, '\n');

    const t = this.liveProp?.program.vposBaseTime || 0;
    const vpos = Math.floor((GetCurrentTime() - t) * 100);

    const colorMatch = mail.match(
      /(white2|red2|pink2|orange2|yellow2|green2|cyan2|blue2|purple2|black2|white|red|pink|orange|yellow|green|cyan|blue|purple|black|#[0-9A-Fa-f]+)/
    );
    const sizeMatch = mail.match(/(medium|big|small)/);
    const posMatch = mail.match(/(ue|naka|shita)/);

    const chatData: Record<string, unknown> = {
      text: body,
      vpos,
      color: colorMatch ? colorMatch[0] : 'white',
      size: sizeMatch ? sizeMatch[0] : 'medium',
      position: posMatch ? posMatch[0] : 'naka',
    };
    if (Config['comment-184']) {
      chatData.isAnonymous = true;
    }

    this._comm?.send(
      JSON.stringify({
        type: 'postComment',
        data: chatData,
      })
    );
  },

  /**
   * 視聴者コメントを処理する.
   */
  processListenersComment: function (chat: Comment): void {
    const text = chat.text_notag;
    const vidMatch = text.match(/((sm|nm|ss)\d+)/);
    if (vidMatch) {
      const video_id = vidMatch[1];
      const is_self_request = Boolean(text.match(/[^他](貼|張)|自|関/));
      let code = '';
      try {
        const codeMatch = chat.text.match(/(...[-+=/]....[-+=/].)/);
        if (codeMatch) {
          code = codeMatch[1].replace(/[-+=/]/g, '-'); // JWID用作品コード.
        }
      } catch {
        // ignore
      }

      if (this.getRequestAllowedStatus() === 0) {
        NicoLiveRequest.addRequest(video_id, chat.comment_no, chat.user_id, is_self_request, code);
      } else {
        NicoLiveRequest.sendReply('request-not-allow', {
          video_id,
          comment_no: chat.comment_no,
        });
      }
    }
  },

  processChatbot: function (chat: Comment): void {
    if (!this.isCaster()) return;
    if (!Config['enable-chatbot']) return;
    for (const conf of this.chatbot_config || []) {
      const from = conf.msg_from;
      const keyword = conf.keyword;
      const reply = conf.reply;
      const regexp = conf.regexp;

      if (!keyword) continue;
      let matched = false;
      try {
        matched = regexp
          ? Boolean(chat.text_notag.match(new RegExp(keyword)))
          : chat.text_notag.indexOf(keyword) >= 0;
      } catch {
        matched = false;
      }

      if (matched) {
        // 視聴者コメントの場合
        if (String(from) === '0' && (chat.premium === 0 || chat.premium === 1)) {
          void this.postCasterComment(reply, '', '', false);
          break;
        }
        // それ以外の場合
        if (String(from) === '1' && chat.premium !== 0 && chat.premium !== 1) {
          if (chat.user_id === this.nico_user_id) break;
          void this.postCasterComment(reply, '', '', false);
          break;
        }
      }
    }
  },

  /**
   * 受信したコメントを処理する.
   */
  processComment: async function (chat: Comment): Promise<void> {
    NicoLiveComment.addComment(chat);

    switch (chat.premium) {
      case 2:
      case 3:
      case 7:
        if (chat.text.match(/^\/disconnect/)) {
          this.showAlert('放送が終了しました', true);
          this.live_endtime = 0;
          if (this._autoplay_timer) {
            clearTimeout(this._autoplay_timer);
            this._autoplay_timer = null;
          }
          this.setAutoplayIndicator(false);

          if (this.isCaster() && Config['auto-create-next']) {
            browser.tabs.create({
              active: true,
              url: `https://live2.nicovideo.jp/create?reuse_id=${this.getLiveId()}`,
            });
          }

          if (Config['auto-close-livepage']) {
            const tabs = await browser.tabs.query({ url: 'https://*.nicovideo.jp/watch/lv*' });
            for (const tab of tabs) {
              if (tab.url && tab.url.indexOf(this.getLiveId()) >= 0 && tab.id !== undefined) {
                await browser.tabs.remove(tab.id);
              }
            }
          }

          if (Config['auto-close']) {
            window.close();
          }
        }
        if (chat.date < this.connecttime) return;
        this.processChatbot(chat);

        if (this.isCaster()) return;

        if (Config['do-speech'] && Config['do-speech-caster-comment']) {
          if (chat.date > this.connecttime) {
            if (chat.text_notag.indexOf('/') !== 0) {
              Talker.speech2(
                chat.text_notag,
                Config['webspeech-select-voice'],
                Config['webspeech-volume'],
                Config['webspeech-speed']
              );
            }
          }
        }
        break;

      case 1:
      case 0:
        if (this.isCaster() && chat.date < this.connecttime) return;
        this.processListenersComment(chat);
        NicoLiveComment.reflection(chat);

        if (Config['do-speech']) {
          if (chat.date > this.connecttime) {
            Talker.speech2(
              chat.text_notag,
              Config['webspeech-select-voice'],
              Config['webspeech-volume'],
              Config['webspeech-speed']
            );
          }
        }
        this.processChatbot(chat);
        break;

      default:
        break;
    }
  },

  // forward方向メッセージ受信して表示
  pull_messages: async function (uri: string): Promise<void> {
    for await (const msg of this.messageRetriever(uri, ChunkedMessage)) {
      console.log(msg);

      const op_message = msg?.state?.marquee?.display?.operatorComment?.content;
      const user_message = msg?.message?.chat;
      const notificationText = getPullNotificationText(msg?.message);

      const rawSeconds = msg?.meta?.at?.seconds;
      const seconds =
        typeof rawSeconds === 'object' && rawSeconds !== null && 'toNumber' in rawSeconds
          ? rawSeconds.toNumber()
          : Number(rawSeconds ?? 0);

      const rawUid = user_message?.rawUserId;
      const userId =
        rawUid !== undefined && rawUid !== null
          ? String(rawUid)
          : user_message?.hashedUserId || msg?.meta?.id || '0';

      const chat = new Comment();
      chat.premium = op_message ? 2 : notificationText ? 3 : 0;
      chat.date = seconds;
      chat.text = op_message || user_message?.content || notificationText;
      chat.text_notag = chat.text;
      chat.name = user_message?.name || (notificationText ? 'システム' : '');
      chat.user_id = notificationText ? 'system' : userId;
      chat.no = user_message?.no || 0;
      chat.comment_no = user_message?.no || 0;

      if (op_message || user_message) {
        void this.processComment(chat);
      } else if (notificationText) {
        NicoLiveComment.addComment(chat);
      }
    }
  },

  connectCommentServer: async function (room: { viewUri: string }): Promise<void> {
    let next: number | string | null = GetCurrentTime() - 5 * 60; // 5分前から取得する
    let init_phase = true;
    while (next) {
      const current_next: number | string = next;
      next = null;
      for await (const entry of this.messageRetriever(
        `${room.viewUri}?at=${current_next}`,
        ChunkedEntry
      )) {
        console.log(entry);

        if (entry.backward != null && init_phase) {
          console.log('backward');
        } else if (entry.previous != null && init_phase) {
          console.log('previous');
        } else if (entry.segment != null) {
          console.log('segment');
          init_phase = false;
          void this.pull_messages(entry.segment.uri);
        } else if (entry.next != null) {
          next = entry.next.at;
        }
      }
    }
  },

  messageRetriever: async function* <T>(
    uri: string,
    decoder: ProtobufDecoder<T>
  ): AsyncGenerator<T, void, unknown> {
    const res = await fetch(uri);
    if (res.ok && res.body) {
      const tmp = res.body.getReader();
      const stream: AsyncIterable<Uint8Array | undefined> = {
        [Symbol.asyncIterator]() {
          return {
            next: () => tmp.read() as Promise<IteratorResult<Uint8Array | undefined, undefined>>,
          };
        },
      };
      let unread: Uint8Array = new Uint8Array(0);
      for await (const chunk of stream) {
        if (!chunk) continue;
        const merged = new Uint8Array(unread.length + chunk.length);
        merged.set(unread, 0);
        merged.set(chunk, unread.length);
        const buffer = new ProtobufReader(merged);
        unread = new Uint8Array(0);
        while (buffer.pos < buffer.len) {
          const current_pos = buffer.pos;
          try {
            yield decoder.decodeDelimited(buffer);
          } catch (e) {
            if (e instanceof RangeError) {
              console.log({ err: 'Range', current_pos, unread: buffer.len - current_pos, uri });
              unread = buffer.buf.slice(current_pos, buffer.len);
              break;
            } else {
              console.log({ 'decode error': uri, reason: e });
            }
          }
        }
      }
    } else {
      console.log({ status: res.status, 'fetch error': uri });
    }
  },

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onWatchCommandReceived: function (data: { type: string; data?: any }): void {
    console.log(data);
    const body = data.data;
    switch (data.type) {
      case 'messageServer':
        this.connecttime = GetCurrentTime();
        void this.connectCommentServer(body);
        (async () => {
          await this.initProgressBar();
          if (!this.currentVideo) {
            void this.sendStartupComment();
          }
        })();
        break;

      case 'statistics':
        this.listenersText = FormatCommas(body.viewers);
        this.emit();
        console.log(`Now ${body.viewers} listener(s).`);
        break;

      case 'schedule':
        console.log(body.begin);
        this.live_begintime = Math.trunc(new Date(body.begin).getTime() / 1000);
        this.live_endtime = Math.trunc(new Date(body.end).getTime() / 1000);
        this.liveProgressTitle = `終了日時: ${GetDateTimeString(this.live_endtime * 1000, 1)}`;
        this.emit();
        break;

      case 'ping':
        this._comm?.send('{"type":"pong"}');
        break;

      case 'seat':
        clearInterval(this._seat_interval);
        this._seat_interval = setInterval(() => {
          this._comm?.send('{"type":"keepSeat"}');
        }, body.keepIntervalSec * 1000);
        break;

      case 'postCommentResult':
        break;
    }
  },

  /**
   * ニコ生に接続開始する.
   */
  connectServer: function (): void {
    if (!this.liveProp) return;
    console.log('connect websocket');
    const ws =
      this.liveProp.site.relive.webSocketUrl + `&frontend_id=${this.liveProp.site.frontendId}`;

    this._comm = new Comm(ws);
    this._comm.connect();
    this._comm.onConnect(() => {
      console.log(`websocket connected. ${this.liveProp?.program.nicoliveProgramId}`);
      setTimeout(() => {
        const initmsg = { type: 'startWatching', data: {} };
        this._comm?.send(JSON.stringify(initmsg));
      }, 100);
    });
    this._comm.onReceive((ev) => {
      const data = JSON.parse(ev.data);
      this.onWatchCommandReceived(data);
    });
  },

  /**
   * 新配信で再生できる動画かどうかを返す.
   */
  isAvailableInNewLive: async function (video_id: string): Promise<boolean> {
    const url = `${this.endpointUrl}/v1/tools/live/quote/services/video/contents/${video_id}`;
    const response = await HttpFetch('GET', url);
    if (!response.ok) {
      return false;
    }
    const res = await response.json();
    if (res.meta.status === 200) {
      return Boolean(res.data.quotable);
    }
    return false;
  },

  /**
   * ウィンドウ下部にアラートメッセージを表示する.
   */
  showAlert: function (
    text: string,
    nohide?: boolean,
    options?: {
      actionLabel: string;
      onAction: () => void;
      durationMs?: number;
    }
  ): void {
    this.alertMessage = text;
    this.alertVisible = true;
    this.alertActionLabel = options?.actionLabel ?? null;
    this.alertAction = options?.onAction ?? null;
    this.emit();

    clearTimeout(this._alert_timer);
    if (!nohide) {
      const duration = options?.durationMs ?? (options ? 6000 : 4000);
      this._alert_timer = setTimeout(() => {
        this.alertVisible = false;
        this.alertActionLabel = null;
        this.alertAction = null;
        this.emit();
      }, duration);
    }
  },

  runAlertAction: function (): void {
    const action = this.alertAction;
    this.dismissAlert();
    if (action) {
      action();
    }
  },

  dismissAlert: function (): void {
    clearTimeout(this._alert_timer);
    this.alertVisible = false;
    this.alertActionLabel = null;
    this.alertAction = null;
    this.emit();
  },

  updateVideoProgress: function (now: number): void {
    try {
      const current = this.currentVideo;
      if (!current || current.play_end === undefined || current.play_begin === undefined) {
        this.videoProgressText = '---(-0:00)';
        this.emit();
        return;
      }
      let remain = current.play_end - now;
      if (remain < 0) remain = 0;

      let text = `${current.title}(-${GetTimeString(remain)})`;
      switch (this._remain_timer_format_type) {
        case 0:
        default:
          break;
        case 1:
          text = `${current.title}(${GetTimeString(now - current.play_begin)})`;
          break;
        case 2:
          text = `${current.title}(枠残り${GetTimeString(this.live_endtime - current.play_end)})`;
          break;
      }
      this.videoProgressText = text;

      const len = Math.trunc(current.length_ms / 1000);
      const t = now - current.play_begin;
      let percent = len > 0 ? Math.trunc((t / len) * 100) : 0;
      if (percent > 100) percent = 100;
      if (percent < 0) percent = 0;
      this.videoProgressPercent = percent;
      this.emit();
    } catch {
      this.videoProgressText = '---(-0:00)';
      this.emit();
    }
  },

  /**
   * 毎秒更新処理.
   */
  update: function (): void {
    const now = GetCurrentTime();
    this.updateVideoProgress(now);

    if (this.live_begintime) {
      const liveprogress = now - this.live_begintime;
      this.liveProgressText =
        liveprogress < 0 ? `-${GetTimeString(-liveprogress)}` : GetTimeString(liveprogress);
      this.emit();
    }
  },

  progressbarContextMenu: function (key: string, options: ContextMenuClickEvent): void {
    if (!this.currentVideo) return;
    switch (key) {
      case 'copy':
        CopyToClipboard(this.currentVideo.video_id);
        break;
      case 'add_db':
        DB.put(this.currentVideo);
        break;
      case 'del_db':
        DB.delete(this.currentVideo.video_id);
        break;
      default: {
        const match = key.match(/^\d+_(.*)/);
        if (!match) break;
        const mylist_id = match[1];
        const video_id = this.currentVideo.video_id;
        let additional_msg = `${this.getLiveId()} ${this.getLiveTitle()} から登録`;
        if (options.metaKey || options.ctrlKey) {
          additional_msg =
            window.prompt('マイリストコメントを入力してください', additional_msg) || '';
        }
        void NicoLiveMylist.addMylist(mylist_id, video_id, additional_msg);
        break;
      }
    }
  },

  addCurrentVideoToDeflist: function (ev: { ctrlKey: boolean; metaKey: boolean }): void {
    if (!this.currentVideo) return;
    const video_id = this.currentVideo.video_id;
    let additional_msg = `${this.getLiveId()} ${this.getLiveTitle()} から登録`;
    if (ev.metaKey || ev.ctrlKey) {
      additional_msg = window.prompt('マイリストコメントを入力してください', additional_msg) || '';
    }
    void NicoLiveMylist.addMylist('default', video_id, additional_msg);
  },

  updatePNameWhitelist: function (): void {
    for (const key of Object.keys(pname_whitelist)) {
      delete pname_whitelist[key];
    }
    const pnames = Config['pname-whitelist'].split(/[\r\n]/gm);
    for (const pname of pnames) {
      if (pname) {
        pname_whitelist['_' + ZenToHan(pname)] = true;
      }
    }
  },

  checkHostPermissions: async function (): Promise<void> {
    if (!browser.permissions) return;
    const required = { origins: ['*://*.nicovideo.jp/*'] };
    try {
      const granted = await browser.permissions.contains(required);
      this.needsHostPermission = !granted;
      this.emit();
    } catch (e) {
      console.log(e);
    }
  },

  requestHostPermissions: async function (): Promise<void> {
    if (!browser.permissions) return;
    const required = { origins: ['*://*.nicovideo.jp/*'] };
    try {
      const ok = await browser.permissions.request(required);
      if (ok) {
        this.needsHostPermission = false;
        this.showAlert('アクセス権限を許可しました。放送ページを開いている場合は再読み込みしてください。');
      }
    } catch (e) {
      console.log(e);
    }
  },

  /**
   * 初期化
   */
  init: async function (): Promise<void> {
    try {
      const extension_info = await browser.management.getSelf();
      console.log(`New NicoLive Helper ${extension_info.version}`);
      this.version = extension_info.version;
    } catch {
      this.version = browser.runtime.getManifest().version;
    }
    setExtensionVersion(this.version);
    console.log('initialize nicolivehelper.');

    await this.checkHostPermissions();

    // 設定のロード
    const cfgRes = await browser.storage.local.get('config');
    console.log('Config loaded:');
    MergeSimpleObject(Config, cfgRes.config as Partial<ConfigType> | undefined);
    console.log(Config);
    this.updatePNameWhitelist();

    const botRes = await browser.storage.local.get('chatbot');
    this.chatbot_config = (botRes.chatbot as ChatbotRule[] | undefined) || [];

    // 設定が更新されたときの再読み込み
    browser.storage.onChanged.addListener((changes) => {
      if (changes.config) {
        MergeSimpleObject(Config, changes.config.newValue as Partial<ConfigType> | undefined);
        console.log(Config);
        NicoLiveRequest.loadNGVideo();
        this.updatePNameWhitelist();
      }
      if (changes.chatbot) {
        const newchatbot = (changes.chatbot.newValue as ChatbotRule[] | undefined) || [];
        console.log(newchatbot);
        this.chatbot_config = newchatbot;
      }
    });

    // ローカルUI設定の復元
    this.stockRandom = localStorage.getItem('stock-random') === 'true';
    const psStored = await browser.storage.local.get('playstyle');
    this.playStyle = ((psStored.playstyle as number | undefined) || 0) as 0 | 1 | 2;
    this.volumeSliderValue = Math.trunc(Config['play-default-volume'] / 10);

    const lvid = GetParameterByName('lv');
    console.log('lvid=' + lvid);
    if (lvid) {
      console.log('get liveinfo');
      const liveinfo = (await browser.runtime.sendMessage({
        cmd: 'get-liveinfo',
        request_id: lvid,
      })) as LiveProp | undefined;
      this.liveProp = liveinfo || null;
      console.log(this.liveProp);
      if (this.liveProp) {
        this.live_begintime = this.liveProp.program.beginTime;
        this.live_endtime = this.liveProp.program.endTime;
        this.nico_user_id = this.liveProp.user.id;
      }
    }

    DB.initDB();
    Talker.init();
    NicoLiveMylist.init();
    await NicoLiveRequest.init();
    await NicoLiveStock.init();
    NicoLiveComment.init();
    await NicoLiveHistory.init();
    UserManage.init();

    if (lvid && this.liveProp) {
      this.connectServer();

      if (this.liveProp.program.providerType === 'official') {
        this.communityLabel = 'OFFICIAL';
      } else {
        this.liveCaster = this.liveProp.program.supplier?.name || '---';
      }
      this.liveTitle = this.liveProp.program.title;

      if (!this.isCaster()) {
        NicoLiveComment.setCommentType(1);
      }
    }

    if (!this.isCaster()) {
      // 視聴者のときの再生履歴取得
      const handleMessage = (rawRequest: unknown) => {
        const request = (rawRequest || {}) as { cmd?: string; lvid?: string; video_id?: string };
        switch (request.cmd) {
          case 'playvideo':
            if (request.lvid === this.getLiveId() && request.video_id) {
              (async () => {
                console.log(`Now playing sm|nm ${request.video_id}`);
                let vinfo: VideoInformation | undefined;
                try {
                  vinfo = await this.getVideoInfo(`sm${request.video_id}`);
                } catch {
                  try {
                    vinfo = await this.getVideoInfo(`nm${request.video_id}`);
                  } catch {
                    // ignore
                  }
                }
                if (vinfo) {
                  NicoLiveHistory.addHistory(vinfo);
                  this.currentVideo = vinfo;
                  const now = GetCurrentTime();
                  this.currentVideo.play_begin = now;
                  this.currentVideo.play_end = now + Math.trunc(this.currentVideo.length_ms / 1000);
                  this.videoProgressText = vinfo.title;
                  this.emit();
                }
              })();
            }
            break;
          default:
            break;
        }
      };
      browser.runtime.onMessage.addListener(handleMessage);
    }

    clearInterval(this._update_interval);
    this._update_interval = setInterval(() => {
      try {
        this.update();
      } catch {
        // ignore
      }
    }, 1000);

    this.emit();
  },
};
