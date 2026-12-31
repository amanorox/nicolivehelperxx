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

interface AddDeflistRequest {
  cmd?: string;
  video_id?: string;
  additional_msg?: string;
}

async function addDeflist(
  videoId: string,
  additionalMessage: string
): Promise<{ ok: boolean; status: number; text: string }> {
  const body = new URLSearchParams({
    watchId: videoId,
    memo: additionalMessage,
  });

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
      xhr.open('POST', 'https://nvapi.nicovideo.jp/v1/users/me/watch-later');
      xhr.withCredentials = true;
      xhr.setRequestHeader(
        'Content-Type',
        'application/x-www-form-urlencoded; charset=UTF-8'
      );
      xhr.setRequestHeader('X-Frontend-Id', '6');
      xhr.setRequestHeader('X-Frontend-Version', '0');
      xhr.setRequestHeader('X-Niconico-Language', 'ja-jp');
      xhr.setRequestHeader('X-Request-With', 'https://www.nicovideo.jp');
      xhr.timeout = 30000;
      xhr.send(body.toString());
    } catch (error) {
      console.log('Failed to send watch later request', error);
      finish();
    }
  });
}

browser.runtime.onMessage.addListener(async (rawRequest: unknown) => {
  const request = (rawRequest || {}) as AddDeflistRequest;
  if (request.cmd !== 'add-deflist' || !request.video_id) return;

  return addDeflist(request.video_id, request.additional_msg || '');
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
          const img = node.querySelector('img');
          const match = img?.src.match(/nicovideo\.cdn\.nimg\.jp\/thumbnails\/\d+\/(\d+)/);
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
  };
  const observer = new MutationObserver(callback);

  // div.class = ___lock-item-area___2VlUz
  const observerConfig: MutationObserverInit = {
    attributes: false,
    childList: true,
    subtree: true,
  };
  const elem = document.querySelector('div[class*="___lock-item-area"]');
  if (elem) {
    observer.observe(elem, observerConfig);
  }
}
