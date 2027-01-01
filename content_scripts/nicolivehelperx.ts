/*
 Copyright (c) 2018-2026 amano <amano@miku39.jp>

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
import type { ConfigType } from '../main/config';
import type { LiveProp } from '../main/datastruct';

console.log('load content-script.');

interface MylistRequest {
  cmd?: string;
  video_id?: string;
  additional_msg?: string;
  mylist_id?: string | number;
}

interface ContentScriptApiResult {
  ok: boolean;
  status: number;
  text: string;
}

function requestNicoApi(
  method: 'GET' | 'POST',
  url: string,
  body?: string,
  headers: Record<string, string> = {}
): Promise<ContentScriptApiResult> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;

      const status = xhr.status;
      let text = '';
      try {
        text = xhr.responseText;
      } catch (error) {
        console.log('Failed to read watch later response', error);
      }
      resolve({
        ok: status >= 200 && status < 300,
        status,
        text,
      });
    };

    xhr.addEventListener('load', finish);
    xhr.addEventListener('error', finish);
    xhr.addEventListener('abort', finish);
    xhr.addEventListener('timeout', finish);

    try {
      xhr.open(method, url);
      xhr.withCredentials = true;
      for (const [name, value] of Object.entries(headers)) {
        xhr.setRequestHeader(name, value);
      }
      xhr.timeout = 30000;
      xhr.send(body);
    } catch (error) {
      console.log(`Failed to send ${method} request to ${url}`, error);
      finish();
    }
  });
}

const nicoApiHeaders = {
  'X-Frontend-Id': '6',
  'X-Frontend-Version': '0',
  'X-Niconico-Language': 'ja-jp',
  'X-Request-With': 'https://www.nicovideo.jp',
};

async function addDeflist(
  videoId: string,
  additionalMessage: string
): Promise<ContentScriptApiResult> {
  const body = new URLSearchParams({
    watchId: videoId,
    memo: additionalMessage,
  });

  return requestNicoApi(
    'POST',
    'https://nvapi.nicovideo.jp/v1/users/me/watch-later',
    body.toString(),
    {
      ...nicoApiHeaders,
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
    }
  );
}

async function getVideoItemId(videoId: string): Promise<string | null> {
  const result = await requestNicoApi(
    'GET',
    `https://www.nicovideo.jp/watch/${encodeURIComponent(videoId)}`
  );
  if (!result.ok) return null;

  try {
    const watchDocument = new DOMParser().parseFromString(result.text, 'text/html');
    const content = watchDocument
      .querySelector('meta[name="server-response"]')
      ?.getAttribute('content');
    if (!content) throw new Error('server-response meta not found');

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
    const id = response.data?.response?.$watchV4?.data?.comment?.threads?.[0]?.id;
    if (typeof id !== 'string' && typeof id !== 'number') {
      throw new Error('Video item ID not found in server-response');
    }
    return String(id);
  } catch (error) {
    console.log(error);
    return null;
  }
}

async function addMylist(
  videoId: string,
  mylistId: string | number
): Promise<ContentScriptApiResult> {
  const itemId = await getVideoItemId(videoId);
  if (!itemId) {
    return { ok: false, status: 0, text: '' };
  }

  return requestNicoApi(
    'POST',
    `https://nvapi.nicovideo.jp/v1/users/me/mylists/${encodeURIComponent(
      String(mylistId)
    )}/items?itemId=${encodeURIComponent(itemId)}`,
    '',
    {
      ...nicoApiHeaders,
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
    }
  );
}

browser.runtime.onMessage.addListener(async (rawRequest: unknown) => {
  const request = (rawRequest || {}) as MylistRequest;
  if (!request.video_id) return;

  switch (request.cmd) {
    case 'add-deflist':
      return addDeflist(request.video_id, request.additional_msg || '');
    case 'add-mylist':
      if (request.mylist_id === undefined) return;
      return addMylist(request.video_id, request.mylist_id);
    default:
      return;
  }
});

const embeddedEl = document.querySelector('#embedded-data');
const rawProps = embeddedEl?.getAttribute('data-props');

if (rawProps) {
  const data = JSON.parse(rawProps) as LiveProp;
  data._type = 'html5';
  console.log('html5 nicolive player detected.');
  console.log(data);

  // アドオンをリロードしたときにbackground-scriptのロードより先に来てしまうので適当に待つ
  setTimeout(() => {
    browser.runtime
      .sendMessage({
        cmd: 'put-liveinfo',
        liveinfo: data,
      })
      .then(
        () => {},
        (failed) => {
          console.log(failed);
        }
      );
  }, 100);

  (async () => {
    const result = await browser.storage.local.get('config');
    const config = (result.config as Partial<ConfigType> | undefined) || {};
    console.log('Config loaded');
    console.log(config);

    if (config['auto-extend']) {
      setTimeout(() => {
        const auto_extend_button = document.querySelector<HTMLButtonElement>(
          'button[aria-label="現在OFF"]'
        );
        if (auto_extend_button) auto_extend_button.click();
      }, 2000);
    }

    const start_button = document.querySelector<HTMLButtonElement>(
      'button[class*="__button"][value="番組開始"]'
    );
    if (start_button) {
      start_button.addEventListener('click', () => {
        console.log('start button clicked');
      });
    }
    if (config['auto-start']) {
      // 放送開始ボタン
      setTimeout(() => {
        if (start_button) start_button.click();
      }, 2000);
    }

    if (config['auto-open']) {
      setTimeout(() => {
        const lvid = data.program.nicoliveProgramId;
        browser.runtime
          .sendMessage({
            cmd: 'open-nicolivehelper',
            request_id: lvid,
          })
          .catch((e) => console.log(e));
      }, 1000);
    }
  })();

  // DOMの変更監視して再生された動画を得る
  const callback: MutationCallback = (mutationsList) => {
    for (const mutation of mutationsList) {
      if (mutation.type === 'childList') {
        for (const node of mutation.addedNodes) {
          if (!(node instanceof Element)) continue;
          const images =
            node instanceof HTMLImageElement
              ? [node]
              : Array.from(node.querySelectorAll('img'));
          for (const img of images) {
            const match = img.src.match(
              /nicovideo\.cdn\.nimg\.jp\/thumbnails\/\d+\/(\d+)/
            );
            if (match) {
              const vid = match[1];
              console.log(`sm${vid}`);
              browser.runtime
                .sendMessage({
                  cmd: 'playvideo',
                  video_id: vid,
                  lvid: data.program.nicoliveProgramId,
                })
                .then(
                  () => {},
                  (failed) => {
                    console.log(failed);
                  }
                );
            }
          }
        }
      }
    }
  };
  const observer = new MutationObserver(callback);

  // class に ___program-neta-button を部分一致で含む要素
  const observerConfig: MutationObserverInit = {
    attributes: false,
    childList: true,
    subtree: true,
  };
  const elem = document.querySelector('[class*="___program-neta-button"]');
  if (elem) {
    observer.observe(elem, observerConfig);
  }
}
