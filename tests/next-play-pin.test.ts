import React from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock('webextension-polyfill', () => ({
  default: {
    storage: {
      local: { get: vi.fn().mockResolvedValue({}), set: vi.fn().mockResolvedValue(undefined) },
      onChanged: { addListener: vi.fn() },
    },
    runtime: {
      getURL: (p: string) => p,
      getManifest: () => ({ version: '0.29.0' }),
      onMessage: { addListener: vi.fn() },
      openOptionsPage: vi.fn(),
    },
    tabs: { create: vi.fn() },
    management: { getSelf: vi.fn().mockResolvedValue({ version: '0.29.0' }) },
    downloads: { download: vi.fn() },
  },
}));

import { Header } from '../main/components/Header';
import { Config } from '../main/config';
import { VideoInformation } from '../main/datastruct';
import { NicoLiveHelper } from '../main/nicolivehelper';
import { NicoLiveRequest } from '../main/request';
import { NicoLiveStock } from '../main/stock';

function makeVideo(id: string, lengthMs = 180000, overrides?: Partial<VideoInformation>) {
  const v = new VideoInformation();
  v.video_id = id;
  v.title = `Title ${id}`;
  v.length = '3:00';
  v.length_ms = lengthMs;
  Object.assign(v, overrides);
  return v;
}

describe('Next-play preview and single-video pin', () => {
  beforeEach(() => {
    NicoLiveHelper.pinnedNext = null;
    NicoLiveHelper.playStyle = 1;
    NicoLiveHelper.stockRandom = false;
    NicoLiveHelper.live_endtime = 0;
    Config['play-in-time'] = false;
    NicoLiveRequest.request = [];
    NicoLiveStock.stock = [];
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('selects next playable video following request -> stock order', () => {
    NicoLiveRequest.request = [
      makeVideo('sm1', 120000, { no_live_play: 1 }),
      makeVideo('sm2', 180000),
    ];
    NicoLiveStock.stock = [makeVideo('sm3', 180000)];

    expect(NicoLiveHelper.getNextPlayPreview()).toEqual({
      kind: 'video',
      source: 'request',
      video: NicoLiveRequest.request[1],
    });

    NicoLiveRequest.request = [];
    NicoLiveStock.stock = [
      makeVideo('sm3', 180000, { is_played: true }),
      makeVideo('sm4', 180000, { no_live_play: 1 }),
      makeVideo('sm5', 180000),
    ];

    expect(NicoLiveHelper.getNextPlayPreview()).toEqual({
      kind: 'video',
      source: 'stock',
      video: NicoLiveStock.stock[2],
    });

    NicoLiveStock.stock = [makeVideo('sm3', 180000, { is_played: true })];
    expect(NicoLiveHelper.getNextPlayPreview()).toEqual({ kind: 'none' });
  });

  it('returns random preview when random playback applies and no pin is set', () => {
    NicoLiveRequest.request = [makeVideo('sm1')];
    NicoLiveStock.stock = [makeVideo('sm2')];

    NicoLiveHelper.playStyle = 2;
    expect(NicoLiveHelper.getNextPlayPreview()).toEqual({
      kind: 'random',
      source: 'request',
    });

    NicoLiveHelper.playStyle = 1;
    NicoLiveHelper.stockRandom = true;
    NicoLiveRequest.request = [];
    expect(NicoLiveHelper.getNextPlayPreview()).toEqual({
      kind: 'random',
      source: 'stock',
    });

    // ピン留めがある場合はランダム中でもピン留め動画を表示する
    NicoLiveHelper.setPinnedNext('stock', NicoLiveStock.stock[0]);
    const preview = NicoLiveHelper.getNextPlayPreview();
    expect(preview.kind).toBe('pinned');
    if (preview.kind === 'pinned') {
      expect(preview.source).toBe('stock');
      expect(preview.video.video_id).toBe('sm2');
    }
  });

  it('respects play-in-time when live_endtime is set', () => {
    Config['play-in-time'] = true;
    NicoLiveHelper.live_endtime = Math.floor(Date.now() / 1000) + 150;
    NicoLiveRequest.request = [
      makeVideo('sm_long', 300000),
      makeVideo('sm_short', 100000),
    ];

    const preview = NicoLiveHelper.getNextPlayPreview();
    expect(preview.kind).toBe('video');
    if (preview.kind === 'video') {
      expect(preview.video.video_id).toBe('sm_short');
    }
  });

  it('plays pinned stock video before requests and clears the pin', async () => {
    NicoLiveRequest.request = [makeVideo('sm_req')];
    NicoLiveStock.stock = [makeVideo('sm_stk1'), makeVideo('sm_stk2')];
    NicoLiveHelper.setPinnedNext('stock', NicoLiveStock.stock[1]);

    const requestPlay = vi.spyOn(NicoLiveRequest, 'playVideo').mockResolvedValue(true);
    const stockPlay = vi.spyOn(NicoLiveStock, 'playVideo').mockResolvedValue(true);

    await NicoLiveHelper._playNext();

    expect(stockPlay).toHaveBeenCalledWith(1);
    expect(requestPlay).not.toHaveBeenCalled();
    expect(NicoLiveHelper.pinnedNext).toBeNull();
  });

  it('falls back to normal queue without retrying failed pinned video', async () => {
    vi.useFakeTimers();
    NicoLiveRequest.request = [makeVideo('sm_req1'), makeVideo('sm_req2')];
    NicoLiveHelper.setPinnedNext('request', NicoLiveRequest.request[0]);

    const requestPlay = vi
      .spyOn(NicoLiveRequest, 'playVideo')
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);

    const playback = NicoLiveHelper._playNext();
    await vi.runAllTimersAsync();
    await playback;

    expect(requestPlay).toHaveBeenCalledTimes(2);
    expect(requestPlay).toHaveBeenNthCalledWith(1, 0);
    expect(requestPlay).toHaveBeenNthCalledWith(2, 1);
    expect(NicoLiveHelper.pinnedNext).toBeNull();
  });

  it('toggles pin, ignores no_live_play, and clears pin on item removal', () => {
    const unavailable = makeVideo('sm_ng', 120000, { no_live_play: 1 });
    NicoLiveHelper.setPinnedNext('request', unavailable);
    expect(NicoLiveHelper.pinnedNext).toBeNull();

    const req = makeVideo('sm_req');
    NicoLiveRequest.request = [req];
    NicoLiveHelper.togglePinnedNext('request', req);
    expect(NicoLiveHelper.isPinnedNext('request', 'sm_req')).toBe(true);

    // 同じ動画でトグル解除
    NicoLiveHelper.togglePinnedNext('request', req);
    expect(NicoLiveHelper.pinnedNext).toBeNull();

    // 削除時に連動解除
    NicoLiveHelper.togglePinnedNext('request', req);
    vi.spyOn(NicoLiveRequest, 'saveRequests').mockResolvedValue();
    NicoLiveRequest.removeRequest(0);
    expect(NicoLiveHelper.pinnedNext).toBeNull();
  });

  it('renders single-line next-play preview and unpin button in Header', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    NicoLiveRequest.request = [makeVideo('sm10', 210000, { title: '次の曲', length: '3:30' })];
    NicoLiveStock.stock = [makeVideo('sm20', 240000, { title: '割り込み曲', length: '4:00' })];

    const renderHeader = async () => {
      await act(async () => {
        root.render(
          React.createElement(Header, {
            activeTab: '#tab-request',
            onSelectTab: () => {},
            requestCount: NicoLiveRequest.request.length,
            stockCount: NicoLiveStock.stock.length,
            onOpenContextMenu: () => {},
          })
        );
      });
    };

    try {
      await renderHeader();
      expect(container.querySelector('#next-play-title')?.textContent).toContain('sm10 次の曲');
      expect(container.querySelector('#btn-clear-pinned-next')).toBeNull();

      NicoLiveHelper.playStyle = 2;
      await renderHeader();
      expect(container.querySelector('#next-play-title')?.textContent).toBe('(ランダム選択)');

      NicoLiveHelper.setPinnedNext('stock', NicoLiveStock.stock[0]);
      await renderHeader();
      expect(container.querySelector('#next-play-title')?.textContent).toContain(
        'sm20 割り込み曲'
      );

      const clearBtn = container.querySelector('#btn-clear-pinned-next') as HTMLButtonElement | null;
      expect(clearBtn).not.toBeNull();
      await act(async () => {
        clearBtn?.click();
      });
      expect(NicoLiveHelper.pinnedNext).toBeNull();
    } finally {
      await act(async () => {
        root.unmount();
      });
      container.remove();
    }
  });
});
