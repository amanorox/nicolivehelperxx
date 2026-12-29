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

export type MainTabId =
  | '#tab-request'
  | '#tab-stock'
  | '#tab-comment'
  | '#tab-history'
  | '#tab-user-manage';

const VALID_TABS: MainTabId[] = [
  '#tab-request',
  '#tab-stock',
  '#tab-comment',
  '#tab-history',
  '#tab-user-manage',
];

export const WindowManage = {
  getSavedActiveTab: function (): MainTabId {
    const saved = localStorage.getItem('active_tab') as MainTabId | null;
    if (saved && VALID_TABS.includes(saved)) {
      return saved;
    }
    return '#tab-request';
  },

  saveActiveTab: function (tabId: MainTabId): void {
    localStorage.setItem('active_tab', tabId);
  },

  saveWindowPosition: function (): void {
    const window_position = {
      x: window.screenX,
      y: window.screenY,
      w: window.outerWidth,
      h: window.outerHeight,
    };
    localStorage.setItem('window_position', JSON.stringify(window_position));
  },

  restoreWindowPosition: async function (): Promise<void> {
    try {
      // Macだとウィンドウ開いた直後に画面が表示されないので
      // ちょっとサイズを変更して再描画がかかるようにする
      const x = window.screenX;
      const y = window.screenY;
      const w = window.outerWidth;
      const h = window.outerHeight;
      const win = await browser.windows.getCurrent();
      if (win.id !== undefined) {
        await browser.windows.update(win.id, {
          left: x,
          top: y,
          width: w + 1,
          height: h,
        });

        const tmp = localStorage.getItem('window_position');
        if (tmp) {
          const pos = JSON.parse(tmp) as { x?: number; y?: number; w?: number; h?: number } | null;
          if (pos) {
            const left = (pos.x ?? x) < 0 ? 0 : (pos.x ?? x);
            const top = (pos.y ?? y) < 0 ? 0 : (pos.y ?? y);
            await browser.windows.update(win.id, {
              left,
              top,
              width: pos.w || w,
              height: pos.h || h,
            });
          }
        }
      }
    } catch (e) {
      console.log(e);
    }
  },
};
