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

import Dexie, { type EntityTable } from 'dexie';
import browser from 'webextension-polyfill';
import { ShuffleArray } from '../../libs/utils';
import type { SearchCondition, VideoInformation } from '../datastruct';

export type NicoVideoDatabaseInstance = Dexie & {
  videodb: EntityTable<VideoInformation, 'video_id'>;
};

export function buildSearchFilters(
  conditions: SearchCondition[]
): Array<(item: VideoInformation) => boolean> {
  const filter_func: Array<(item: VideoInformation) => boolean> = [];

  for (let i = 0; i < conditions.length; i++) {
    const t = conditions[i].type as keyof VideoInformation;
    const c = conditions[i].cond;
    let v: string | number = conditions[i].value;
    if (!v) continue;

    if (t === 'length_ms') {
      v = Number(v) * 1000;
    }

    if (t === 'first_retrieve') {
      const date = String(v).match(/\d+/g);
      if (date && date.length >= 3) {
        let d: Date;
        if (date.length === 6) {
          d = new Date(
            Number(date[0]),
            Number(date[1]) - 1,
            Number(date[2]),
            Number(date[3]),
            Number(date[4]),
            Number(date[5])
          );
        } else {
          d = new Date(Number(date[0]), Number(date[1]) - 1, Number(date[2]), 0, 0, 0);
        }
        v = Math.trunc(d.getTime() / 1000);
      }
    }

    switch (c) {
      case 'include':
        filter_func.push((item) => {
          const reg = new RegExp(String(v), 'i');
          if (t === 'tags_array') {
            for (const tag of item.tags_array || []) {
              if (tag.match(reg)) {
                return true;
              }
            }
            return false;
          } else {
            return Boolean(String(item[t] ?? '').match(reg));
          }
        });
        break;
      case 'exclude':
        filter_func.push((item) => {
          const reg = new RegExp(String(v), 'i');
          if (t === 'tags_array') {
            for (const tag of item.tags_array || []) {
              if (tag.match(reg)) {
                return false;
              }
            }
            return true;
          } else {
            return !String(item[t] ?? '').match(reg);
          }
        });
        break;
      case 'greater_than':
        filter_func.push((item) => Number(item[t]) >= Number(v));
        break;
      case 'less_than':
        filter_func.push((item) => Number(item[t]) <= Number(v));
        break;
      case 'equal':
      default:
        filter_func.push((item) => String(item[t]) === String(v));
        break;
    }
  }

  return filter_func;
}

export const DB = {
  db: null as NicoVideoDatabaseInstance | null,

  initDB: function (): NicoVideoDatabaseInstance {
    const db = new Dexie('NicoVideoDatabase') as NicoVideoDatabaseInstance;
    db.version(1).stores({
      videodb:
        '&video_id,user_id,user_nickname,title,description,first_retrieve,length,view_counter,comment_num,mylist_counter,*tags_array,highbitrate,lowbitrate,movie_type,no_live_play',
    });

    this.db = db;
    return db;
  },

  put: function (vinfo: VideoInformation): void {
    console.log(`動画DBに ${vinfo.video_id} を追加更新しました`);
    this.db?.videodb.put(vinfo);
  },

  delete: function (video_id: string): void {
    console.log(`動画DBから ${video_id} を削除しました`);
    this.db?.videodb.bulkDelete([video_id]);
  },

  /**
   * 動画DBの保存した検索条件からランダムで1つ動画を選ぶ.
   */
  choice: async function (name: string): Promise<VideoInformation | null> {
    if (!this.db) {
      this.initDB();
    }
    const result = await browser.storage.local.get('saved-search');
    const saved = (result['saved-search'] as Record<string, SearchCondition[]> | undefined) || {};

    const conditions = saved[name];
    console.log(conditions);
    if (!conditions) return null;

    const filter_func = buildSearchFilters(conditions);

    const matched = await this.db!.videodb.filter((item) => {
      for (const f of filter_func) {
        if (!f(item)) return false;
      }
      return true;
    }).toArray();

    ShuffleArray(matched);
    return matched[0] || null;
  },
};
