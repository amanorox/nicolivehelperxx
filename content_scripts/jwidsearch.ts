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
import { EvaluateXPath } from '../libs/utils';

console.log(document.location.href);
const frame = document.querySelector<HTMLFrameElement>('frame');

frame?.addEventListener('load', async () => {
  const stored = await browser.storage.local.get('jwid');
  const result = (stored.jwid as { code?: string; title?: string } | undefined) || {};
  const frameDoc = frame.contentDocument;
  if (!frameDoc) return;

  const code = result.code || '';
  console.log(code);
  const inputCode = EvaluateXPath(frameDoc, "//input[@name='IN_WORKS_CD']")[0] as
    | HTMLInputElement
    | undefined;
  if (inputCode) {
    inputCode.value = code;
  }

  const title = result.title || '';
  console.log(title);
  const inputTitle = EvaluateXPath(frameDoc, "//input[@name='IN_WORKS_TITLE_NAME1']")[0] as
    | HTMLInputElement
    | undefined;
  if (inputTitle) {
    inputTitle.value = title;
  }

  if (code || title) {
    const submit = EvaluateXPath(frameDoc, "//input[@name='CMD_SEARCH']")[0] as
      | HTMLInputElement
      | undefined;
    submit?.click();

    // clear
    browser.storage.local.set({ jwid: {} });
  }
});
