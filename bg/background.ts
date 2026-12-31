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

import browser, { type Runtime, type Tabs, type Windows } from 'webextension-polyfill';
import { HttpFetch } from '../libs/utils';
import type { LiveProp } from '../main/datastruct';

console.log('load background script.');

// MV3 の Service Worker はアイドル時に破棄されるため、
// windowList / liveProp はメモリ変数ではなく browser.storage.session（無ければ storage.local）に保持する。
const sessionStore = browser.storage.session ? browser.storage.session : browser.storage.local;

type WindowListMap = Record<string, Windows.Window>;
type LivePropMap = Record<string, LiveProp>;

interface BackgroundMessage {
  cmd?: string;
  liveinfo?: LiveProp;
  request_id?: string;
  video_id?: string;
  additional_msg?: string;
  mylist_id?: string | number;
}

async function getWindowList(): Promise<WindowListMap> {
  const data = await sessionStore.get('windowList');
  return (data.windowList as WindowListMap | undefined) || {};
}

async function setWindowList(windowList: WindowListMap): Promise<void> {
  await sessionStore.set({ windowList });
}

async function getLivePropAll(): Promise<LivePropMap> {
  const data = await sessionStore.get('liveProp');
  return (data.liveProp as LivePropMap | undefined) || {};
}

async function setLivePropAll(liveProp: LivePropMap): Promise<void> {
  await sessionStore.set({ liveProp });
}

browser.runtime.onInstalled.addListener(async () => {
  browser.tabs.create({
    url: 'bg/verup.html',
    active: false,
  });
  browser.action.setBadgeText({
    text: 'NEW',
  });

  // MV3 の Service Worker は再起動のたびにトップレベルコードを再実行するため、
  // contextMenus の登録は重複エラーを避けて onInstalled 内でのみ行う。
  await browser.contextMenus.removeAll();

  browser.contextMenus.create({
    id: 'menu_open_nicolivehelper_x',
    type: 'normal',
    title: 'Open New NicoLive Helper',
    contexts: ['all'],
  });

  browser.contextMenus.create({
    id: 'menu_copy_video_id',
    type: 'normal',
    title: 'ページ内の動画IDをコピー',
    contexts: ['all'],
    documentUrlPatterns: [
      '*://www.nicovideo.jp/tag/*',
      '*://www.nicovideo.jp/search/*',
      '*://com.nicovideo.jp/video/*',
      '*://www.nicovideo.jp/ranking*',
    ],
  });
});

async function OpenWindow(url: string, lvid: string): Promise<void> {
  browser.action.setBadgeText({
    text: '',
  });

  const mainURL = browser.runtime.getURL(url);
  try {
    const windowInfo = await browser.windows.create({
      url: mainURL,
      type: 'popup',
      width: 640,
      height: 480,
    });
    console.log(`Created window: ${windowInfo.id}`);
    console.log(windowInfo);
    const windowList = await getWindowList();
    windowList[lvid] = windowInfo;
    await setWindowList(windowList);
  } catch (error) {
    console.log(`create window Error: ${error}`);
  }
}

async function OpenNicoLiveHelperX2(request_id: RegExpMatchArray | string[] | null): Promise<void> {
  console.log('Open New NicoLive Helper');
  const lvid = request_id ? request_id[1] : 'lv0';

  let url = 'main/main.html';
  if (request_id) {
    url += '?lv=' + lvid;
  }

  const windowList = await getWindowList();
  if (windowList[lvid] && windowList[lvid].id !== undefined) {
    const win_id = windowList[lvid].id!;
    try {
      const windowInfo = await browser.windows.get(win_id, { populate: true });
      let found = false;
      for (const tabInfo of windowInfo.tabs || []) {
        if (tabInfo.title && tabInfo.title.indexOf('New NicoLive Helper') >= 0) {
          console.log(`window ${win_id} is already exists.`);
          browser.windows.update(win_id, { focused: true });
          found = true;
        }
      }
      if (!found) {
        await OpenWindow(url, lvid);
      }
    } catch (error) {
      console.log(`get window error: ${error}`);
      await OpenWindow(url, lvid);
    }
  } else {
    await OpenWindow(url, lvid);
  }
}

async function putLiveinfo(request: BackgroundMessage): Promise<void> {
  const liveinfo = request.liveinfo;
  if (!liveinfo) return;
  const lvid = liveinfo.program.nicoliveProgramId;

  const liveProp = await getLivePropAll();
  liveProp['' + lvid] = liveinfo;
  await setLivePropAll(liveProp);
}

async function getLiveInfo(
  request: BackgroundMessage,
  sender: Runtime.MessageSender
): Promise<LiveProp | undefined> {
  console.log(sender);
  console.log(request);
  const lvid = request.request_id;
  const liveProp = await getLivePropAll();
  return liveProp['' + lvid];
}

function isAvailableInNewLive(
  request: BackgroundMessage,
  sender: Runtime.MessageSender
): Promise<unknown> {
  console.log(sender);
  console.log(request);
  const video_id = request.video_id;
  const url = `http://live2.nicovideo.jp/unama/api/v3/contents/${video_id}`;
  return (async () => {
    console.log('checking live available...');
    try {
      const res = await HttpFetch('GET', url);
      if (!res.ok) {
        return false;
      }
      const data = await res.json();
      return data.data;
    } catch (e) {
      console.log(e);
      return false;
    }
  })();
}

async function forwardMylistRequest(
  request: BackgroundMessage,
  cmd: 'add-deflist' | 'add-mylist'
): Promise<unknown> {
  const lvid = request.request_id;
  const videoId = request.video_id;
  if (!lvid || !videoId) {
    throw new Error(`${cmd} requires request_id and video_id`);
  }

  const tabs = await browser.tabs.query({
    url: [
      `*://live.nicovideo.jp/watch/${lvid}*`,
      `*://live2.nicovideo.jp/watch/${lvid}*`,
    ],
  });
  const targetTab = tabs.find((tab) => tab.id !== undefined);
  if (targetTab?.id === undefined) {
    throw new Error(`No content script found for ${lvid}`);
  }

  return browser.tabs.sendMessage(targetTab.id, {
    cmd,
    video_id: videoId,
    additional_msg: request.additional_msg,
    mylist_id: request.mylist_id,
  });
}

function handleMessage(
  rawRequest: unknown,
  sender: Runtime.MessageSender
): Promise<unknown> | void {
  const request = (rawRequest || {}) as BackgroundMessage;
  switch (request.cmd) {
    case 'put-liveinfo':
      return putLiveinfo(request);

    case 'get-liveinfo':
      return getLiveInfo(request, sender);

    case 'is-available-live':
      return isAvailableInNewLive(request, sender);

    case 'add-deflist':
    case 'add-mylist':
      return forwardMylistRequest(request, request.cmd);

    case 'open-nicolivehelper': {
      const lvid = request.request_id || '';
      void OpenNicoLiveHelperX2([lvid, lvid]);
      break;
    }

    default:
      console.log(request);
      console.log(sender);
      break;
  }
}

browser.runtime.onMessage.addListener(handleMessage);

browser.action.onClicked.addListener((tab) => {
  const request_id =
    tab && tab.url ? tab.url.match(/nicovideo.jp\/watch\/((lv|co|ch)\d+)/) : null;
  void OpenNicoLiveHelperX2(request_id);
});

async function CopyVideoId(tab?: Tabs.Tab): Promise<void> {
  if (!tab || tab.id === undefined) return;
  const result = await browser.tabs.sendMessage(tab.id, { cmd: 'get-video-id' });
  console.log(result);
}

browser.contextMenus.onClicked.addListener((info, tab) => {
  console.log('Item ' + info.menuItemId + ' clicked ' + 'in tab ' + tab?.id);
  const request_id =
    tab && tab.url ? tab.url.match(/nicovideo.jp\/watch\/((lv|co|ch)\d+)/) : null;

  switch (info.menuItemId) {
    case 'menu_open_nicolivehelper_x':
      void OpenNicoLiveHelperX2(request_id);
      break;

    case 'menu_copy_video_id':
      void CopyVideoId(tab);
      break;
  }
});
