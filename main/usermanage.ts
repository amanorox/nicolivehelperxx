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

import { NicoLiveComment } from './comment';
import { NicoLiveHelper } from './nicolivehelper';
import { NicoLiveRequest } from './request';

type Listener = () => void;

export const UserManage = {
  _listeners: new Set<Listener>(),

  subscribe: function (listener: Listener): () => void {
    this._listeners.add(listener);
    return () => {
      this._listeners.delete(listener);
    };
  },

  createTable: function (): void {
    this._listeners.forEach((fn) => fn());
  },

  collectUser: function (): string[] {
    let tmp: string[] = [];
    tmp = tmp.concat(Object.keys(NicoLiveRequest.counter));
    tmp = tmp.concat(Object.keys(NicoLiveComment.namemap));
    tmp = tmp.concat(Object.keys(NicoLiveComment.reflectionmap));
    return Array.from(new Set(tmp)).sort();
  },

  addUser: function (
    user_id: string,
    kotehan: string,
    type: string | number,
    name: string
  ): boolean {
    if (!user_id) return false;

    if (String(type) !== '0' && !name) {
      NicoLiveHelper.showAlert('表示名を入力してください');
      return false;
    }

    NicoLiveComment.reflectionmap[user_id] = {
      user_id,
      name,
      type,
      color: '',
    };
    NicoLiveComment.namemap[user_id] = {
      name: kotehan,
    };

    this.createTable();
    NicoLiveComment.emit();
    return true;
  },

  removeUser: function (user_id: string): void {
    delete NicoLiveRequest.counter[user_id];
    NicoLiveComment.removeReflection(user_id);
    NicoLiveComment.setKotehan(user_id, '');
    this.createTable();
  },

  changeReflectionType: async function (
    user_id: string,
    type: string | number,
    color: string
  ): Promise<void> {
    if (String(type) !== '0') {
      let defname = NicoLiveComment.reflectionmap[user_id]?.name || '★';
      if (Number(user_id) > 0) {
        if (!defname || defname === '★') {
          try {
            defname = await NicoLiveComment.getProfileName(user_id, '★');
          } catch {
            defname = '★';
          }
        }
      }
      const name = window.prompt('リフレクション時の表示名を入れてください', defname);
      NicoLiveComment.addReflection(user_id, name || defname, type, color);
    } else {
      const name = NicoLiveComment.reflectionmap[user_id]?.name || '';
      NicoLiveComment.addReflection(user_id, name, 0, color);
    }
  },

  changeReflectionColor: function (user_id: string, color: string): void {
    const reflection = NicoLiveComment.reflectionmap[user_id];
    if (reflection) {
      reflection.color = color;
    } else {
      NicoLiveComment.reflectionmap[user_id] = {
        user_id,
        name: '',
        type: 0,
        color,
      };
    }
    if (NicoLiveComment.namemap[user_id]) {
      NicoLiveComment.namemap[user_id].color = color || undefined;
    }
    this.createTable();
    NicoLiveComment.emit();
  },

  updateDisplayName: function (user_id: string, val: string): void {
    if (NicoLiveComment.reflectionmap[user_id]) {
      NicoLiveComment.reflectionmap[user_id].name = val;
    } else {
      NicoLiveComment.reflectionmap[user_id] = {
        user_id,
        name: val,
        type: 0,
        color: NicoLiveComment.getUserColor(user_id),
      };
    }
    this.createTable();
  },

  init: function (): void {
    this.createTable();
  },
};
