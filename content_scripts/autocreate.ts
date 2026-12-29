/*
 Copyright (c) 2020-2026 amano <amano@miku39.jp>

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

const elem = document.querySelector('div[class*="___page-title"]');

if (elem && elem.parentElement) {
  const newelem = document.createElement('label');
  const inp = document.createElement('input');
  inp.setAttribute('type', 'checkbox');
  newelem.appendChild(inp);
  newelem.appendChild(
    document.createTextNode('10秒経過後に自動で放送を開始[NicoLive Helper] - ')
  );
  const countdown = document.createTextNode('');
  newelem.appendChild(countdown);
  newelem.setAttribute('style', 'margin:32px auto 0;');

  elem.parentElement.insertBefore(newelem, elem.nextSibling);

  let _timer: ReturnType<typeof setTimeout> | undefined;
  let _countdown: ReturnType<typeof setInterval> | undefined;

  const startAutoCreateTimer = () => {
    clearTimeout(_timer);
    clearInterval(_countdown);
    countdown.textContent = '10';
    _countdown = setInterval(() => {
      countdown.textContent = String(parseInt(countdown.textContent || '0', 10) - 1);
    }, 1000);
    _timer = setTimeout(() => {
      document.querySelector<HTMLButtonElement>('button[class*="__submit-button"]')?.click();
    }, 10 * 1000);
  };

  (async () => {
    const result = await browser.storage.local.get('autocreate');
    if (result.autocreate) {
      const title = document.querySelector<HTMLInputElement>(
        'div[class*="__program-title-field"] > input[type="text"]'
      );
      if (title) {
        const vals = title.value.match(/^(.*?)(part.*?)(\d+)(.*?)$/i);
        if (vals) {
          title.value = vals[1] + vals[2] + (parseInt(vals[3], 10) + 1) + vals[4];
        }
      }

      console.log('autocreate enabled.');
      inp.checked = true;
      startAutoCreateTimer();
    } else {
      inp.checked = false;
    }

    inp.addEventListener('change', () => {
      if (inp.checked) {
        console.log('autocreate enabled.');
        browser.storage.local.set({ autocreate: true });
        startAutoCreateTimer();
      } else {
        console.log('autocreate disabled.');
        browser.storage.local.set({ autocreate: false });
        clearTimeout(_timer);
        clearInterval(_countdown);
        countdown.textContent = '';
      }
    });
  })();
}
