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

export class VideoInformation {
  user_id = '';
  user_nickname = '';
  video_id = '';
  title = '';
  description = '';
  thumbnail_url = '';
  first_retrieve = 0;
  length = '0:00';
  length_ms = 0;
  view_counter = 0;
  comment_num = 0;
  mylist_counter = 0;
  tags: Record<string, string[]> = {};
  tags_locked: Record<string, boolean[]> = {};
  tags_array: string[] = [];
  filesize = 0;
  highbitrate: string | number = 0;
  lowbitrate: string | number = 0;
  movie_type = '';
  no_live_play: number | boolean = 0;
  mylistcomment = '';
  classify = '';

  is_played = false; // 再生済みフラグ
  play_time = 0; // 再生時刻
  self_request = false; // 自貼り
  is_self_request?: boolean; // リクエストキュー経由の自貼りフラグ
  request_comment_no = 0; // リクエストのコメント番号
  comment_no?: number | string; // コメント番号（コンパクション時はカンマ区切り文字列）
  request_user_id = ''; // リク主のユーザーID
  request_counter?: number; // リク主のリクエスト回数
  rights_code = ''; // JWIDの作品コードなど権利関係処理用のもの

  play_begin?: number; // 再生開始時刻(UNIX秒)
  play_end?: number; // 再生終了予定時刻(UNIX秒)
  registerDate?: number; // マイリス登録日
  uadp?: number; // 宣伝ポイント
  deleted?: number; // 動画DB用削除フラグ
}

export class Comment {
  anonimity = 0;

  comment_no = 0;
  no = 0;

  content = '';
  text = '';
  text_notag = '';

  date = 0; // 秒
  date_usec = 0; // マイクロ秒
  locale = '';
  mail = '';
  name = '';
  premium = 0;
  score = 0;
  thread = 0;
  user_id = '';
  vpos = 0;
  yourpost = 0;
}

export interface ChatbotRule {
  msg_from: string | number;
  keyword: string;
  reply: string;
  regexp: boolean;
}

export interface UserReflection {
  user_id: string;
  name: string;
  type: string | number;
  color?: string;
}

export interface KotehanEntry {
  name?: string;
  time?: number;
  color?: string;
}

export interface ColorMapEntry {
  color: string;
  date: number;
}

export interface SearchCondition {
  type: string;
  cond: string;
  value: string;
}

export interface LiveProp {
  _type?: string;
  program: {
    nicoliveProgramId: string;
    title: string;
    beginTime: number;
    endTime: number;
    vposBaseTime: number;
    providerType?: string;
    supplier?: {
      name: string;
    };
    broadcasterComment?: {
      postApiUrl?: string;
    };
  };
  user: {
    id: string;
    isBroadcaster: boolean;
    isOperator?: boolean;
  };
  community?: {
    id: string;
  };
  site: {
    frontendId: string | number;
    relive: {
      webSocketUrl: string;
      csrfToken: string;
    };
  };
}

export interface MylistSummary {
  id: string | number;
  name: string;
  default_sort?: number;
}

export interface MylistGroupResponse {
  status?: string;
  error?: {
    code?: string;
    description: string;
  };
  data?: {
    mylists: MylistSummary[];
  };
  mylistgroup?: MylistSummary[];
}

export interface MylistItemMeta {
  pubDate: number;
  description: string;
}
