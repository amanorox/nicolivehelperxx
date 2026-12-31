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
import { NicoApi } from '../libs/nicoapi';
import type { MylistGroupResponse, MylistItemMeta, MylistSummary } from './datastruct';
import { NicoLiveHelper } from './nicolivehelper';

type Listener = () => void;

export const NicoLiveMylist = {
  mylists: null as MylistGroupResponse | null, // マイリストグループ
  mylist_itemdata: {} as Record<string, MylistItemMeta>, // 動画のマイリスト登録日とマイリストコメント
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

  getMylistList: function (): MylistSummary[] {
    if (this.mylists?.data?.mylists) {
      return this.mylists.data.mylists;
    }
    if (this.mylists?.mylistgroup) {
      return this.mylists.mylistgroup;
    }
    return [];
  },

  getName: function (mylist_id: string | number): string | undefined {
    const groups = this.getMylistList();
    for (const item of groups) {
      if (String(item.id) === String(mylist_id)) {
        return item.name;
      }
    }
    return undefined;
  },

  /**
   * とりマイに追加する(本処理)
   */
  addDeflistExec: async function (
    video_id: string,
    additional_msg: string
  ): Promise<void> {
    let result: { ok: boolean; status: number; text: string };
    try {
      result = (await browser.runtime.sendMessage({
        cmd: 'add-deflist',
        request_id: NicoLiveHelper.getLiveId(),
        video_id,
        additional_msg,
      })) as typeof result;
    } catch (error) {
      console.log(error);
      NicoLiveHelper.showAlert('あとで見るに追加に失敗しました');
      return;
    }
    if (!result.ok) {
      NicoLiveHelper.showAlert('あとで見るに追加に失敗しました');
      return;
    }
    try {
      const data = JSON.parse(result.text);
      const responseStatus = Number(data.meta?.status ?? result.status);
      if (
        (responseStatus >= 200 && responseStatus < 300) ||
        data.status === 'ok'
      ) {
        NicoLiveHelper.showAlert(`${video_id}を"あとで見る"しました`);
      } else {
        NicoLiveHelper.showAlert(
          data.error?.description || data.meta?.message || 'あとで見るに追加に失敗しました'
        );
      }
    } catch {
      NicoLiveHelper.showAlert(`${video_id}を"あとで見る"しました`);
    }
  },

  /**
   * とりマイに登録する.
   */
  addDeflist: async function (video_id: string, additional_msg: string): Promise<void> {
    if (!video_id) return;
    await NicoLiveMylist.addDeflistExec(video_id, additional_msg);
  },

  /**
   * マイリストに登録する(本処理)
   */
  addMyListExec: async function (
    item_id: string,
    mylist_id: string | number,
    token: string,
    video_id: string,
    additional_msg: string
  ): Promise<void> {
    const result = await NicoApi.addMylist(item_id, mylist_id, token, additional_msg);
    if (!result.ok) return;
    const data = JSON.parse(result.text);
    switch (data.status) {
      case 'ok':
        NicoLiveHelper.showAlert(
          `${video_id}を「${NicoLiveMylist.getName(mylist_id) ?? mylist_id}」にマイリストしました`
        );
        break;
      case 'fail':
        NicoLiveHelper.showAlert(data.error.description);
        break;
      default:
        break;
    }
  },

  /**
   * マイリストに追加する.
   */
  addMylist: async function (
    mylist_id: string | number,
    video_id: string,
    additional_msg: string
  ): Promise<void> {
    console.log(`Add mylist: ${mylist_id}, ${video_id}`);

    if (mylist_id === 'default') {
      await this.addDeflist(video_id, additional_msg);
    } else {
      const result = await NicoApi.getMylistToken(video_id);
      if (!result.ok) return;
      try {
        let tokenMatch = result.text.match(/NicoAPI\.token\s*=\s*"(.*)";/);
        if (!tokenMatch) {
          tokenMatch = result.text.match(/NicoAPI\.token\s*=\s*'(.*)';/);
        }
        const itemIdMatch = result.text.match(/item_id"\s*value="(.*)">/);
        if (!tokenMatch || !itemIdMatch) {
          throw new Error('Token or item_id not found');
        }
        await NicoLiveMylist.addMyListExec(
          itemIdMatch[1],
          mylist_id,
          tokenMatch[1],
          video_id,
          additional_msg
        );
      } catch (x) {
        console.log(x);
        NicoLiveHelper.showAlert('マイリスト追加に失敗しました');
      }
    }
  },

  /**
   * マイリストグループを取得してメニュー用に通知する
   */
  loadMylist: async function (): Promise<void> {
    const result = await NicoApi.getmylistgroup();
    if (!result.ok) return;
    try {
      NicoLiveMylist.mylists = JSON.parse(result.text) as MylistGroupResponse;
      this.emit();
    } catch {
      if (NicoLiveMylist.mylists?.status === 'fail' && NicoLiveMylist.mylists.error) {
        NicoLiveHelper.showAlert(NicoLiveMylist.mylists.error.description);
      }
      return;
    }

    if (NicoLiveMylist.mylists?.status === 'fail' && NicoLiveMylist.mylists.error) {
      NicoLiveHelper.showAlert(NicoLiveMylist.mylists.error.description);
    }
  },

  init: function (): void {
    void this.loadMylist();
  },

  destroy: function (): void {},
};
