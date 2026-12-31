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

import { HttpFetch } from './utils';

export interface NicoApiResult {
  ok: boolean;
  status: number;
  text: string;
}

export const NicoApi = {
  // niconico.comで生放送するときにアクセスする先のドメイン
  live_base_uri_en: 'http://watch.live.niconico.com/api/',
  live_base_uri_jp: 'http://watch.live.nicovideo.jp/api/',
  live_base_uri: 'http://watch.live.nicovideo.jp/api/',
  base_uri_jp: 'http://www.nicovideo.jp/',
  base_uri_en: 'http://video.niconico.com/',
  base_uri: 'http://www.nicovideo.jp/',

  nicoapi_header: {
    'X-Frontend-Id': '6',
    'X-Frontend-Version': '0',
    'X-Niconico-Language': 'ja-jp',
  } as Record<string, string>,

  /**
   * fetchを使用してAPIを呼び出す.
   */
  callApi: async function (
    url: string,
    postdata?: string[] | null,
    extra_header?: Record<string, string>
  ): Promise<NicoApiResult> {
    const headers: Record<string, string> = extra_header ? { ...extra_header } : {};
    const method = postdata ? 'POST' : 'GET';
    let body: string | undefined;
    if (postdata) {
      headers['Content-type'] = 'application/x-www-form-urlencoded; charset=UTF-8';
      body = postdata.join('&');
    }

    try {
      const res = await HttpFetch(method, url, { headers, body });
      const text = await res.text();
      if (!res.ok) {
        console.log(url + ' failed.' + res.status);
        return { ok: false, status: res.status, text };
      }
      return { ok: true, status: res.status, text };
    } catch (x) {
      console.log(url + ' failed.' + x);
      return { ok: false, status: 0, text: '' };
    }
  },

  // ニコニコ動画のAPIトークンを取得する
  getApiToken: async function (url: string): Promise<string | null> {
    const result = await this.callApi(url);
    if (!result.ok) return null;
    try {
      let token = result.text.match(/NicoAPI\.token\s*=\s*"(.*)";/);
      if (!token) {
        token = result.text.match(/NicoAPI\.token\s*=\s*'(.*)';/);
      }
      if (!token) return null;
      console.log('Token:' + token[1]);
      return token[1];
    } catch (x) {
      console.log(x);
      return null;
    }
  },

  getpostkey: async function (
    thread: string | number,
    block_no: string | number,
    uselc: string | number,
    lang_flag: string | number,
    locale_flag: string | number,
    seat_flag: string | number
  ): Promise<NicoApiResult> {
    const url =
      this.live_base_uri +
      'getpostkey?thread=' +
      thread +
      '&block_no=' +
      block_no +
      '&uselc=' +
      uselc +
      '&lang_flag=' +
      lang_flag +
      '&locale_flag=' +
      locale_flag +
      '&seat_flag=' +
      seat_flag;
    return this.callApi(url);
  },

  /**
   * 動画のサムネイル情報(XML)を取得する.
   */
  getthumbinfo: async function (video_id: string): Promise<Document | null> {
    const url = 'http://ext.nicovideo.jp/api/getthumbinfo/' + video_id;
    const result = await this.callApi(url);
    if (!result.ok) return null;
    return new DOMParser().parseFromString(result.text, 'text/xml');
  },

  heartbeat: async function (postdata: string[]): Promise<NicoApiResult> {
    const url = this.live_base_uri + 'heartbeat';
    return this.callApi(url, postdata);
  },

  getremainpoint: async function (): Promise<NicoApiResult> {
    const url = this.live_base_uri + 'getremainpoint';
    return this.callApi(url);
  },

  usepoint: async function (postdata: string[]): Promise<NicoApiResult> {
    const url = this.live_base_uri + 'usepoint';
    return this.callApi(url, postdata);
  },

  /**
   * マイリストのRSS(XML)を取得する.
   */
  mylistRSS: async function (mylist_id: string | number): Promise<Document | null> {
    const url = `https://www.nicovideo.jp/mylist/${mylist_id}?rss=2.0&lang=ja-jp&special_chars_decode=1`;
    const result = await this.callApi(url);
    if (!result.ok) return null;
    return new DOMParser().parseFromString(result.text, 'text/xml');
  },

  /**
   * 自身のマイリストの内容を取得する
   */
  getMylist: async function (mylist_id: string | number): Promise<NicoApiResult> {
    const url = `https://nvapi.nicovideo.jp/v1/users/me/mylists/${mylist_id}?pageSize=500&page=1`;
    return this.callApi(url, null, this.nicoapi_header);
  },

  getMylist_v2: async function (mylist_id: string | number): Promise<NicoApiResult> {
    const url = `https://nvapi.nicovideo.jp/v2/mylists/${mylist_id}?pageSize=500&page=1`;
    return this.callApi(url, null, this.nicoapi_header);
  },

  addDeflist: async function (
    watch_id: string,
    additional_msg: string
  ): Promise<NicoApiResult> {
    const url = 'https://nvapi.nicovideo.jp/v1/users/me/watch-later';
    const reqstr = [
      'watchId=' + encodeURIComponent(watch_id),
      'memo=' + encodeURIComponent(additional_msg),
    ];
    return this.callApi(url, reqstr, {
      ...this.nicoapi_header,
      'X-Request-With': 'https://www.nicovideo.jp',
    });
  },

  addMylist: async function (
    item_id: string,
    mylist_id: string | number
  ): Promise<NicoApiResult> {
    const url = `https://nvapi.nicovideo.jp/v1/users/me/mylists/${mylist_id}/items?itemId=${item_id}`;
    return this.callApi(url, [], {
      ...this.nicoapi_header,
      'X-Request-With': 'https://www.nicovideo.jp',
    });
  },

  getVideoItemId: async function (video_id: string): Promise<string | null> {
    const url = `https://www.nicovideo.jp/watch/${encodeURIComponent(video_id)}`;
    const result = await this.callApi(url);
    if (!result.ok) return null;

    try {
      const document = new DOMParser().parseFromString(result.text, 'text/html');
      const content = document
        .querySelector('meta[name="server-response"]')
        ?.getAttribute('content');
      if (!content) {
        throw new Error('server-response meta not found');
      }

      type ServerResponse = {
        data?: {
          response?: {
            $watchV4?: {
              data?: {
                comment?: {
                  threads?: Array<{ id?: unknown }>;
                };
              };
            };
          };
        };
      };

      const response = JSON.parse(content) as ServerResponse;
      const id =
        response.data?.response?.$watchV4?.data?.comment?.threads?.[0]?.id;
      if (typeof id !== 'string' && typeof id !== 'number') {
        throw new Error('Video item ID not found in server-response');
      }
      return String(id);
    } catch (error) {
      console.log(error);
      return null;
    }
  },

  /**
   * あとで見る（とりあえずマイリスト）に登録してある動画一覧を得る.
   */
  getDeflist: async function (): Promise<NicoApiResult> {
    const url =
      'https://nvapi.nicovideo.jp/v1/users/me/watch-later?sortKey=addedAt&sortOrder=desc&pageSize=500&page=1';
    return this.callApi(url, null, this.nicoapi_header);
  },

  /**
   * マイリストの一覧を得る.
   */
  getmylistgroup: async function (): Promise<NicoApiResult> {
    const url = 'https://nvapi.nicovideo.jp/v1/users/me/mylists?sampleItemCount=3';
    return this.callApi(url, null, this.nicoapi_header);
  },

  /**
   * マイリストに登録してある動画一覧を得る.
   */
  getmylist: async function (item_id: string | number): Promise<NicoApiResult> {
    const url = `https://nvapi.nicovideo.jp/v1/users/me/mylists/${item_id}?pageSize=500&page=1`;
    return this.callApi(url, null, this.nicoapi_header);
  },

  /**
   * マイリストからマイリストへコピー
   */
  copymylist: async function (
    from_id: string | number,
    to_id: string | number,
    ids: string[],
    token: string
  ): Promise<NicoApiResult> {
    const url = this.base_uri + 'api/mylist/copy';
    const data = ['group_id=' + from_id, 'target_group_id=' + to_id, 'token=' + token];
    for (let i = 0; i < ids.length; i++) {
      data.push('id_list[0][]=' + ids[i]);
    }
    return this.callApi(url, data);
  },

  /**
   * とりマイからマイリストへコピー
   */
  copydeflist: async function (
    to_id: string | number,
    ids: string[],
    token: string
  ): Promise<NicoApiResult> {
    const url = this.base_uri + 'api/deflist/copy';
    const data = ['target_group_id=' + to_id, 'token=' + token];
    for (let i = 0; i < ids.length; i++) {
      data.push('id_list[0][]=' + ids[i]);
    }
    return this.callApi(url, data);
  },

  /**
   * マイリストからマイリストへ移動
   */
  movemylist: async function (
    from_id: string | number,
    to_id: string | number,
    ids: string[],
    token: string
  ): Promise<NicoApiResult> {
    const url = this.base_uri + 'api/mylist/move';
    const data = ['group_id=' + from_id, 'target_group_id=' + to_id, 'token=' + token];
    for (let i = 0; i < ids.length; i++) {
      data.push('id_list[0][]=' + ids[i]);
    }
    return this.callApi(url, data);
  },

  /**
   * とりマイからマイリストへ移動
   */
  movedeflist: async function (
    to_id: string | number,
    ids: string[],
    token: string
  ): Promise<NicoApiResult> {
    const url = this.base_uri + 'api/deflist/move';
    const data = ['target_group_id=' + to_id, 'token=' + token];
    for (let i = 0; i < ids.length; i++) {
      data.push('id_list[0][]=' + ids[i]);
    }
    return this.callApi(url, data);
  },

  /**
   * マイリストの動画を削除
   */
  deletemylist: async function (
    from_id: string | number,
    ids: string[],
    token: string
  ): Promise<NicoApiResult> {
    const url = this.base_uri + 'api/mylist/delete';
    const data = ['group_id=' + from_id, 'token=' + token];
    for (let i = 0; i < ids.length; i++) {
      data.push('id_list[0][]=' + ids[i]);
    }
    return this.callApi(url, data);
  },

  /**
   * とりマイの動画を削除
   */
  deletedeflist: async function (ids: string[], token: string): Promise<NicoApiResult> {
    const url = this.base_uri + 'api/deflist/delete';
    const data = ['token=' + token];
    for (let i = 0; i < ids.length; i++) {
      data.push('id_list[0][]=' + ids[i]);
    }
    return this.callApi(url, data);
  },

  getUserMylistPageApiToken: async function (): Promise<NicoApiResult> {
    return this.callApi(this.base_uri + 'my/mylist');
  },
};
