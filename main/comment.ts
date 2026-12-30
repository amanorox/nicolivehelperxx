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

import {
  GetCurrentTime,
  GetDateString,
  GetRandomInt,
  HttpFetch,
  OpenLink,
  SaveText,
} from '../libs/utils';
import { Config } from './config';
import type { ColorMapEntry, Comment, KotehanEntry, UserReflection } from './datastruct';
import { NicoLiveHelper } from './nicolivehelper';
import { UserManage } from './usermanage';

type Listener = () => void;

export interface UserColorOption {
  value: string;
  label: string;
  bg: string;
  text: string;
  commentBg?: string;
  accent?: string;
}

export const USER_COLOR_OPTIONS: readonly UserColorOption[] = [
  { value: '', label: '自動', bg: '#ffffff', text: '#334155' },
  {
    value: 'white',
    label: 'white',
    bg: '#ffffff',
    text: '#0f172a',
    commentBg: '#ffffff',
    accent: '#cbd5e1',
  },
  {
    value: 'red',
    label: 'red',
    bg: '#ff0000',
    text: '#ffffff',
    commentBg: '#ffe4e6',
    accent: '#ef4444',
  },
  {
    value: 'green',
    label: 'green',
    bg: '#008000',
    text: '#ffffff',
    commentBg: '#dcfce7',
    accent: '#22c55e',
  },
  {
    value: 'blue',
    label: 'blue',
    bg: '#0000ff',
    text: '#ffffff',
    commentBg: '#dbeafe',
    accent: '#3b82f6',
  },
  {
    value: 'cyan',
    label: 'cyan',
    bg: '#00ffff',
    text: '#0f172a',
    commentBg: '#cffafe',
    accent: '#06b6d4',
  },
  {
    value: 'yellow',
    label: 'yellow',
    bg: '#ffff00',
    text: '#0f172a',
    commentBg: '#fef9c3',
    accent: '#eab308',
  },
  {
    value: 'purple',
    label: 'purple',
    bg: '#800080',
    text: '#ffffff',
    commentBg: '#f3e8ff',
    accent: '#a855f7',
  },
  {
    value: 'pink',
    label: 'pink',
    bg: '#ffc0cb',
    text: '#0f172a',
    commentBg: '#fce7f3',
    accent: '#ec4899',
  },
  {
    value: 'orange',
    label: 'orange',
    bg: '#ffa500',
    text: '#0f172a',
    commentBg: '#ffedd5',
    accent: '#f97316',
  },
  {
    value: 'niconicowhite',
    label: 'niconicowhite',
    bg: '#cccc99',
    text: '#0f172a',
    commentBg: '#f3f3dc',
    accent: '#a8a868',
  },
];

export function getUserColorOption(color: string): UserColorOption {
  return USER_COLOR_OPTIONS.find((opt) => opt.value === color) ?? USER_COLOR_OPTIONS[0];
}

export interface DisplayedComment extends Comment {
  _uid: number;
  rowClassName: string;
  rowBgColor?: string;
}

let commentUidSeq = 1;

export const NicoLiveComment = {
  commentlog: [] as Comment[], // コメントのログ(受信したもの全て記録)
  displayedComments: [] as DisplayedComment[], // 表示中コメント（先頭が最新）
  colormap: {} as Record<string, ColorMapEntry>, // 配色マップ
  namemap: {} as Record<string, KotehanEntry>, // コテハンマップ
  reflectionmap: {} as Record<string, UserReflection>,
  commentType: 0 as 0 | 1, // 0: 運営, 1: 視聴者
  autocompleteHistory: [] as string[],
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

  setCommentType: function (type: 0 | 1): void {
    this.commentType = type;
    this.emit();
  },

  saveFile: function (): void {
    let str = '';
    for (const item of this.commentlog) {
      const datestr = GetDateString(item.date * 1000, true);
      str += item.no + '\t' + item.user_id + '\t' + item.text + '\t' + datestr + '\r\n';
    }
    const name = `${NicoLiveHelper.getLiveId() || 'comments'}.txt`;
    SaveText(name, str);
  },

  addReflection: function (
    user_id: string,
    name: string,
    type: string | number,
    color?: string
  ): void {
    const resolvedColor =
      color !== undefined
        ? color
        : (this.reflectionmap[user_id]?.color ?? this.namemap[user_id]?.color ?? '');
    console.log(`${user_id}をリフレクション登録 type=${type} color=${resolvedColor}`);
    this.reflectionmap[user_id] = {
      user_id,
      name,
      type,
      color: resolvedColor,
    };
    if (this.namemap[user_id]) {
      this.namemap[user_id].color = resolvedColor || undefined;
    }
    this.emit();
    UserManage.createTable();
  },

  removeReflection: function (user_id: string): void {
    console.log(`${user_id}をリフレクション解除しました`);
    delete this.reflectionmap[user_id];
    this.emit();
    UserManage.createTable();
  },

  /**
   * 指定ユーザーの表示色（視聴者管理で設定した色）を返す.
   * 未設定の場合は空文字を返す.
   */
  getUserColor: function (user_id: string): string {
    return this.reflectionmap[user_id]?.color || this.namemap[user_id]?.color || '';
  },

  /**
   * 指定ユーザーのコメントリフレクション登録をする.
   */
  addCommentReflection: async function (user_id: string): Promise<void> {
    if (!NicoLiveHelper.isCaster()) return;

    let name = '★';
    if (Number(user_id) > 0) {
      try {
        name = await this.getProfileName(user_id, '★');
      } catch {
        name = '★';
      }
    }

    const newname = window.prompt(`ユーザー:${user_id}の表示名を入力してください`, name);
    if (newname) {
      this.addReflection(user_id, newname, 1);
      UserManage.createTable();
    }
  },

  /**
   * 指定のユーザーIDのコテハンを返す.
   * コテハン設定がなければ空文字を返す.
   */
  getKotehan: function (user_id: string): string {
    return (this.namemap[user_id] && this.namemap[user_id].name) || '';
  },

  /**
   * コテハンを設定する。
   */
  setKotehan: function (user_id: string, name: string | null): void {
    const resolvedName = !name ? user_id : name;

    if (resolvedName !== user_id) {
      const prevColor = this.namemap[user_id]?.color || this.reflectionmap[user_id]?.color;
      this.namemap[user_id] = {
        name: resolvedName,
        time: GetCurrentTime(),
        ...(prevColor ? { color: prevColor } : {}),
      };
    } else {
      delete this.namemap[user_id];
    }
    console.log(`Kotehan(${user_id})=${resolvedName}`);

    this.emit();
    UserManage.createTable();
  },

  /**
   * プロフィールの名前を取得.
   */
  getProfileName: async function (user_id: string, _defname?: string): Promise<string> {
    let res: Response;
    try {
      res = await HttpFetch(
        'GET',
        `https://api.live2.nicovideo.jp/api/v1/user/nickname?userId=${user_id}`
      );
    } catch {
      throw '[Unknown]';
    }
    if (!res.ok) {
      throw '[Unknown]';
    }
    try {
      const data = await res.json();
      return data.data.nickname as string;
    } catch {
      throw '[Unknown]';
    }
  },

  /**
   * 自動コテハン登録
   */
  autoKotehan: async function (chat: Comment): Promise<void> {
    if (!Config['auto-kotehan']) return;
    if (chat.premium === 2 || chat.premium === 3) return;
    if (chat.date < NicoLiveHelper.connecttime) return; // 過去ログ無視.

    const current_kotehan = this.getKotehan(chat.user_id);
    if (current_kotehan) return;

    // ＠コテハン
    const dat = chat.text.match(/[@＠]([^0-9０-９\s@＠][^\s@＠]*?)$/);
    if (dat) {
      const name = dat[1];
      if (
        name === '初見' ||
        name === '確認' ||
        name === 'アンケート' ||
        name === '削除' ||
        name === '代理'
      )
        return;
      if (name === '○' || name === '×' || name === '△' || name === '□' || name === '◎') return;
      this.setKotehan(chat.user_id, name);
      return;
    }

    if (chat.user_id.match(/^\d+$/)) {
      try {
        const name = await this.getProfileName(chat.user_id, chat.user_id);
        this.setKotehan(chat.user_id, name);
      } catch {
        // ignore profile lookup error
      }
    }
  },

  /**
   * コメントリフレクションを実行する.
   */
  reflection: function (comment: Comment): void {
    if (!NicoLiveHelper.isCaster()) return;
    if (comment.date < NicoLiveHelper.connecttime) return;
    const entry = this.reflectionmap[comment.user_id];
    if (!entry) return;

    const name = entry.name;
    const type = entry.type;
    const color = entry.color || '';
    const str = comment.text_notag.replace(/{=/g, '{-');
    switch (parseInt(String(type), 10)) {
      case 0:
        break;
      case 1:
        void NicoLiveHelper.postCasterComment(`${name}:${str}`, color, '', false);
        break;
    }
  },

  /**
   * コメント表示欄にコメントを追加する.
   */
  addComment: function (comment: Comment): void {
    this.commentlog.push(comment);

    let rowClassName = '';
    let rowBgColor: string | undefined;

    if (!this.colormap[comment.user_id]) {
      const sel = GetRandomInt(1, 8);
      const col = 'color' + sel;
      rowClassName = col;
      this.colormap[comment.user_id] = { color: col, date: GetCurrentTime() };
    } else {
      const col = this.colormap[comment.user_id].color;
      if (col.indexOf('color') === 0) {
        rowClassName = col;
      } else {
        rowBgColor = col;
      }
    }
    if (comment.premium === 2 || comment.premium === 3 || comment.premium === 7) {
      rowClassName = 'color_caster';
      rowBgColor = undefined;
    }

    const displayed: DisplayedComment = {
      ...comment,
      _uid: commentUidSeq++,
      rowClassName,
      rowBgColor,
    };

    const maxLines = Math.max(1, Number(Config['comment-dispay-lines']) || 500);
    const nextList = [displayed, ...this.displayedComments];
    if (nextList.length > maxLines) {
      nextList.length = maxLines;
    }
    this.displayedComments = nextList;

    // 自動コテハン
    void this.autoKotehan(comment);
    this.emit();
  },

  /**
   * コメントを送信する
   */
  sendCommentCore: function (comment: string, mail = ''): void {
    if (!comment) return;
    console.log(`送信: ${comment} ${mail}`);

    const isPerm = false;
    switch (this.commentType) {
      case 0: // 主コメ
        if (comment.match(/^sm\d+$/)) {
          void NicoLiveHelper.playVideoDirect(comment);
        } else {
          void NicoLiveHelper.postCasterComment(comment, mail, '', isPerm);
        }
        break;

      case 1: // リスナーコメ
        NicoLiveHelper.sendComment(mail, comment);
        break;
    }
  },

  recordAutocomplete: function (comment: string): void {
    if (!comment) return;
    this.autocompleteHistory = [comment, ...this.autocompleteHistory].slice(0, 5);
    this.emit();
  },

  contextMenu: async function (user_id: string, key: string): Promise<void> {
    switch (key) {
      case 'profile':
        OpenLink(`http://www.nicovideo.jp/user/${user_id}`);
        break;

      case 'set_reflection':
        await this.addCommentReflection(user_id);
        break;

      case 'set_kotehan': {
        let defvalue = '';
        try {
          defvalue = await this.getProfileName(user_id, this.getKotehan(user_id));
        } catch {
          defvalue = this.getKotehan(user_id);
        }
        const name = window.prompt(`${user_id}のコテハンを設定`, defvalue);
        if (name !== null) {
          this.setKotehan(user_id, name);
        }
        break;
      }

      default:
        break;
    }
  },

  init: function (): void {
    try {
      this.namemap =
        (JSON.parse(localStorage.getItem('kotehan') || 'null') as Record<string, KotehanEntry>) ||
        {};
    } catch {
      this.namemap = {};
    }
    this.emit();
  },

  destroy: function (): void {
    const now = GetCurrentTime();
    for (const id in this.namemap) {
      if (Number(id) > 0) continue;
      // 1週間経った匿名ユーザーのものは削除.
      const entryTime = this.namemap[id]?.time;
      if (entryTime !== undefined && now - entryTime > 7 * 24 * 60 * 60) {
        delete this.namemap[id];
      }
    }
    localStorage.setItem('kotehan', JSON.stringify(this.namemap));
  },
};
