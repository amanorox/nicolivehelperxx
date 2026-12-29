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

let extensionVersion = '';

export function setExtensionVersion(version: string): void {
  extensionVersion = version;
}

export function getExtensionVersion(): string {
  return extensionVersion;
}

/**
 * 指定のミリ秒待つ
 */
export function Wait(ms: number): Promise<boolean> {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(true);
    }, ms);
  });
}

/**
 * オブジェクトを複製する.
 */
export function CopyObject<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj)) as T;
}

export function htmlspecialchars(ch: string): string {
  ch = ch.replace(/&/g, '&amp;');
  ch = ch.replace(/"/g, '&quot;');
  ch = ch.replace(/</g, '&lt;');
  ch = ch.replace(/>/g, '&gt;');
  return ch;
}

export function restorehtmlspecialchars(ch: string): string {
  ch = ch.replace(/&quot;/g, '"');
  ch = ch.replace(/&amp;/g, '&');
  ch = ch.replace(/&lt;/g, '<');
  ch = ch.replace(/&gt;/g, '>');
  ch = ch.replace(/&nbsp;/g, ' ');
  ch = ch.replace(/&apos;/g, "'");
  return ch;
}

/**
 * オブジェクトをマージする.
 * @param a オブジェクト1
 * @param b オブジェクト2
 * @return aにbをマージしたオブジェクトを返す
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function MergeSimpleObject<T extends Record<string, any>>(a: T, b?: Partial<T> | Record<string, any> | null): T {
  if (!b) return a;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const target = a as Record<string, any>;
  for (const k in b) {
    if (
      typeof target[k] === 'object' &&
      target[k] !== null &&
      !Array.isArray(target[k]) &&
      typeof b[k] === 'object' &&
      b[k] !== null &&
      !Array.isArray(b[k])
    ) {
      target[k] = MergeSimpleObject(target[k], b[k]);
    } else {
      target[k] = b[k];
    }
  }
  return a;
}

/**
 * min以上、max以下の範囲で乱数を返す.
 */
export function GetRandomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// LCGの疑似乱数はランダム再生専用のため、他の用途では使用禁止.
let g_randomseed = GetCurrentTime();

export function srand(seed: number): void {
  g_randomseed = seed;
}

export function rand(): number {
  g_randomseed = (g_randomseed * 214013 + 2531011) & 0x7fffffff;
  return g_randomseed;
}

// min以上、max以下の範囲で乱数を返す.
export function GetRandomIntLCG(min: number, max: number): number {
  const tmp = rand() >> 4;
  return (tmp % (max - min + 1)) + min;
}

/**
 * 現在時刻を秒で返す(UNIX時間).
 */
export function GetCurrentTime(): number {
  const d = new Date();
  return Math.floor(d.getTime() / 1000);
}

export function GetCurrentTimeMilli(): number {
  const d = new Date();
  return Math.floor(d.getTime());
}

export function GetDateString(ms: number, full?: boolean): string {
  const d = new Date(ms);
  if (full) {
    return d.toLocaleString('ja-JP');
  }
  return d.toLocaleString('ja-JP').substring(5);
}

/**
 * 指定日時を H:M:S で返す.
 * @param ms EPOCHからの経過ミリ秒
 * @param full
 */
export function GetDateTimeString(ms: number, full?: boolean | number): string {
  const d = new Date(ms);
  const tmp = d.toLocaleString('ja-JP');
  if (!full) {
    return tmp.substring(tmp.indexOf(' ') + 1);
  }
  return tmp;
}

/**
 * 秒を渡すと時:分:秒の文字列を返す
 */
export function GetTimeString(sec: number): string {
  const hour = Math.trunc(sec / 60 / 60);
  const min = Math.trunc((sec % 3600) / 60);
  const second = Math.trunc(sec % 60);

  if (sec < 0) return '---';
  return `${hour}:${min < 10 ? '0' + min : min}:${second < 10 ? '0' + second : second}`;
}

/**
 * 配列をシャッフルする.
 */
export function ShuffleArray<T>(list: T[]): void {
  let i = list.length;
  while (i) {
    const j = Math.floor(Math.random() * i);
    const t = list[--i];
    list[i] = list[j];
    list[j] = t;
  }
}

/**
 * 配列の要素同士で入れ替えをする.
 */
export function SwapArrayElements<T>(arr: T[], n1: number, n2: number): void {
  const tmp = arr[n1];
  arr[n1] = arr[n2];
  arr[n2] = tmp;
}

export function GetParameterByName(name: string, url?: string): string | null {
  if (!url) url = window.location.href;
  const escaped = name.replace(/[[\]]/g, '\\$&');
  const regex = new RegExp('[?&]' + escaped + '(=([^&#]*)|&|#|$)');
  const results = regex.exec(url);
  if (!results) return null;
  if (!results[2]) return '';
  return decodeURIComponent(results[2].replace(/\+/g, ' '));
}

export interface HttpFetchOptions {
  headers?: HeadersInit;
  body?: BodyInit | null;
}

/**
 * fetch APIを使用してHTTPリクエストを行う.
 */
export async function HttpFetch(
  method: string,
  uri: string,
  options?: HttpFetchOptions
): Promise<Response> {
  const opts = options || {};
  const headers = new Headers(opts.headers || {});
  headers.set('X-From-NicoLiveHelper-Extension', '1');

  if (extensionVersion) {
    try {
      headers.set('User-Agent', `NicoLiveHelperX/${extensionVersion}`);
    } catch {
      // Browser may disallow setting User-Agent header in fetch
    }
  }

  // 30sec timeout (旧XHR実装と同じタイムアウト時間)
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30 * 1000);
  try {
    return await fetch(uri, {
      method,
      headers,
      body: opts.body,
      credentials: 'include',
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

// 特定の DOM ノードもしくは Document オブジェクト (aNode) に対して
// XPath 式 aExpression を評価し、その結果を配列として返す。
export function EvaluateXPath(aNode: Node, aExpr: string): Node[] {
  const xpe = new XPathEvaluator();
  const docElement =
    aNode.ownerDocument == null
      ? (aNode as Document).documentElement
      : aNode.ownerDocument.documentElement;
  const nsResolver = xpe.createNSResolver(docElement);
  const result = xpe.evaluate(aExpr, aNode, nsResolver, 0, null);
  const found: Node[] = [];
  let res: Node | null;
  while ((res = result.iterateNext()) !== null) {
    found.push(res);
  }
  return found;
}

/**
 * XMLから指定のXPathの要素のテキストを返す.
 */
export function GetXmlText(xml: Document, path: string): string | null {
  try {
    const tmp = EvaluateXPath(xml, path);
    if (tmp.length <= 0) return null;
    return tmp[0].textContent;
  } catch (x) {
    console.log(x);
    return null;
  }
}

/**
 * 指定の要素を削除する.
 */
export function RemoveElement(elem: Node | null): void {
  if (elem && elem.parentNode) {
    elem.parentNode.removeChild(elem);
  }
}

/**
 * 指定の要素の子要素を全削除する.
 */
export function RemoveChildren(elem: Node): void {
  while (elem.hasChildNodes()) {
    if (elem.childNodes[0]) {
      elem.removeChild(elem.childNodes[0]);
    }
  }
}

/**
 * 指定タグを持つ親要素を探す.
 */
export function FindParentElement(elem: Node | null, tag: string): HTMLElement | null {
  let current: Node | null = elem;
  while (
    current &&
    current.parentNode &&
    (!('tagName' in current) ||
      (current as HTMLElement).tagName.toUpperCase() !== tag.toUpperCase())
  ) {
    current = current.parentNode;
  }
  return current as HTMLElement | null;
}

/**
 * 全角文字を半角文字にする
 */
export function ZenToHan(str: string): string {
  return str.replace(/[ａ-ｚＡ-Ｚ０-９－（）＠]/g, (s) =>
    String.fromCharCode(s.charCodeAt(0) - 65248)
  );
}

/**
 * ひらがなをカタカナにする
 */
export function HiraToKana(str: string): string {
  return str.replace(/[\u3041-\u3094]/g, (s) =>
    String.fromCharCode(s.charCodeAt(0) + 0x60)
  );
}

/**
 * 3桁ごとにカンマを打つ
 */
export function FormatCommas(str: string | number): string {
  try {
    return str.toString().replace(/(\d)(?=(?:\d{3})+$)/g, '$1,');
  } catch {
    return String(str);
  }
}

/**
 * テキストデータをファイルに保存する
 */
export function SaveText(name: string, text: string): void {
  // Aタグの download 属性でDLできないので仕方なくこちらを使う.
  const blob = new Blob([text], { type: 'text/plain' });
  const dl = window.URL.createObjectURL(blob);
  browser.downloads
    .download({
      url: dl,
      filename: name,
      saveAs: true,
    })
    .then(
      (id) => {
        console.log(`download: ${id}`);
      },
      () => {
        console.log('download failed.');
      }
    );
}

export function OpenLink(url: string): void {
  console.log(`Open: ${url}`);
  const link = document.createElement('a');
  link.setAttribute('target', '_blank');
  link.setAttribute('href', url);

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function CopyToClipboard(text: string): void {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    navigator.clipboard.writeText(text).catch(() => {
      copyToClipboardFallback(text);
    });
    return;
  }
  copyToClipboardFallback(text);
}

function copyToClipboardFallback(text: string): void {
  const textarea = document.createElement('textarea');
  document.body.appendChild(textarea);
  textarea.value = text;
  textarea.select();
  document.execCommand('Copy');
  document.body.removeChild(textarea);
}

/**
 * 通知を表示する.
 */
export function Notification(title: string, text: string): void {
  browser.notifications.create({
    type: 'basic',
    iconUrl: browser.runtime.getURL('/icons/icon-48.png'),
    title,
    message: text,
  });
}
