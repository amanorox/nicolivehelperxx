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

export interface ConfigType {
  'play-default-volume': number;
  'autoplay-interval': number;
  'startup-comment': string;
  'play-in-time': boolean;
  'startup-comment-by-community': boolean;
  'auto-extend': boolean;
  'auto-start': boolean;
  'auto-open': boolean;
  'auto-close': boolean;
  'auto-create-next': boolean;
  'auto-close-livepage': boolean;

  'videoinfo-interval': number;
  'vinfo-command-1': string;
  'vinfo-comment-1': string;
  'vinfo-command-2': string;
  'vinfo-comment-2': string;
  'vinfo-command-3': string;
  'vinfo-comment-3': string;
  'vinfo-command-4': string;
  'vinfo-comment-4': string;
  'pname-whitelist': string;

  'comment-184': boolean;
  'auto-kotehan': boolean;
  // 後方互換のため既存キー名の綴りをそのまま維持する
  'comment-dispay-lines': number;
  'comment-backlog-num': number;
  'enable-chatbot': boolean;

  'max-request': number;
  'request-send-reply': boolean;
  'request-no-duplicated': boolean;
  'request-no-played': boolean;
  'request-allow-n-min-elapsed': number;
  'request-no-ngvideo': boolean;
  'request-accept': string;
  'request-not-allow': string;
  'request-no-live-play': string;
  'request-deleted': string;
  'request-duplicated': string;
  'request-played': string;
  'request-ngvideo': string;
  'ng-video-list': string;
  'request-max-request': string;

  'do-speech': boolean;
  'do-speech-caster-comment': boolean;
  'webspeech-select-voice': number | string;
  'webspeech-volume': number;
  'webspeech-speed': number;

  notice?: {
    time?: number;
  };
}

export const DEFAULT_CONFIG: ConfigType = {
  'play-default-volume': 50,
  'autoplay-interval': 10,
  'startup-comment': '',
  'play-in-time': false,
  'startup-comment-by-community': false,
  'auto-extend': false,
  'auto-start': false,
  'auto-open': false,
  'auto-close': false,
  'auto-create-next': false,
  'auto-close-livepage': false,

  'videoinfo-interval': 7,
  'vinfo-command-1': '',
  'vinfo-comment-1': '♪時間:{length} 再生数:{view} コメント:{comment} マイリスト:{mylist}',
  'vinfo-command-2': '',
  'vinfo-comment-2': '♪{id} {title} 投稿日:{date}',
  'vinfo-command-3': '',
  'vinfo-comment-3': '',
  'vinfo-command-4': '',
  'vinfo-comment-4': '',
  'pname-whitelist': '',

  'comment-184': false,
  'auto-kotehan': false,
  'comment-dispay-lines': 500,
  'comment-backlog-num': 50,
  'enable-chatbot': false,

  'max-request': 0,
  'request-send-reply': false,
  'request-no-duplicated': false,
  'request-no-played': false,
  'request-allow-n-min-elapsed': 9999,
  'request-no-ngvideo': false,
  'request-accept': '>>{comment_no} リクエストを受け付けました',
  'request-not-allow': '>>{comment_no} 現在リクエストを受け付けていません',
  'request-no-live-play': '>>{comment_no} 生放送で引用できない動画です',
  'request-deleted': '>>{comment_no} その動画は削除されているか、見つかりません',
  'request-duplicated': '>>{comment_no} リクエスト済みの動画です',
  'request-played': '>>{comment_no} 再生済みの動画です',
  'request-ngvideo': '>>{comment_no} NG動画です',
  'ng-video-list': '',
  'request-max-request': '>>{comment_no} リクエスト回数超過しています',

  'do-speech': false,
  'do-speech-caster-comment': false,
  'webspeech-select-voice': 0,
  'webspeech-volume': 1.0,
  'webspeech-speed': 1.0,
};

export function createDefaultConfig(): ConfigType {
  return { ...DEFAULT_CONFIG };
}

export const Config: ConfigType = createDefaultConfig();
