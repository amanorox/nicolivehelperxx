import { describe, expect, it, vi } from 'vitest';

vi.mock('webextension-polyfill', () => ({
  default: {
    storage: {
      local: { get: vi.fn().mockResolvedValue({}), set: vi.fn().mockResolvedValue(undefined) },
      onChanged: { addListener: vi.fn() },
    },
    runtime: {
      getURL: (p: string) => p,
      getManifest: () => ({ version: '0.28.1' }),
      onMessage: { addListener: vi.fn() },
    },
    management: { getSelf: vi.fn().mockResolvedValue({ version: '0.28.1' }) },
    downloads: { download: vi.fn() },
  },
}));

import { Config } from '../main/config';
import { VideoInformation } from '../main/datastruct';
import { buildSearchFilters } from '../main/db/initdb';
import { NicoLiveHelper } from '../main/nicolivehelper';
import { NicoLiveRequest } from '../main/request';
import { NicoLiveStock } from '../main/stock';
import { VideoListHelper } from '../main/videolisthelper';

function makeVideo(id: string, lengthMs = 120000, overrides?: Partial<VideoInformation>) {
  const v = new VideoInformation();
  v.video_id = id;
  v.title = `Title ${id}`;
  v.length_ms = lengthMs;
  Object.assign(v, overrides);
  return v;
}

describe('VideoListHelper', () => {
  it('counts playable items and total playable time', () => {
    const list = [
      makeVideo('sm1', 65000),
      makeVideo('sm2', 60000, { is_played: true }),
      makeVideo('sm3', 120000, { no_live_play: 1 }),
      makeVideo('sm4', 125000),
    ];
    expect(VideoListHelper.countPlayable(list)).toBe(2);
    expect(VideoListHelper.getPlayableTime(list)).toEqual({ min: 3, sec: 10 });
  });

  it('moves items up, down, top, bottom, and removes item', () => {
    const list = [makeVideo('sm1'), makeVideo('sm2'), makeVideo('sm3')];
    const noop = () => {};

    VideoListHelper.moveUp(list, 2, noop, noop);
    expect(list.map((v) => v.video_id)).toEqual(['sm1', 'sm3', 'sm2']);

    VideoListHelper.moveBottom(list, 0, noop, noop);
    expect(list.map((v) => v.video_id)).toEqual(['sm3', 'sm2', 'sm1']);

    VideoListHelper.moveTop(list, 2, noop, noop);
    expect(list.map((v) => v.video_id)).toEqual(['sm1', 'sm3', 'sm2']);

    VideoListHelper.moveDown(list, 0, noop, noop);
    expect(list.map((v) => v.video_id)).toEqual(['sm3', 'sm1', 'sm2']);

    const removed = VideoListHelper.removeItem(list, 1, noop, noop);
    expect(removed?.video_id).toBe('sm1');
    expect(list.map((v) => v.video_id)).toEqual(['sm3', 'sm2']);
  });

  it('detects no_live_play error payloads', () => {
    expect(
      VideoListHelper.isNoLivePlayError({ meta: { errorMessage: '引用再生できない動画です' } })
    ).toBe(true);
    expect(VideoListHelper.isNoLivePlayError({ meta: { errorMessage: 'その他エラー' } })).toBe(
      false
    );
  });
});

describe('NicoLiveRequest logic', () => {
  it('checks NG video, duplicate, max-request, and no_live_play', () => {
    Config['request-no-ngvideo'] = true;
    Config['ng-video-list'] = 'sm999';
    NicoLiveRequest.loadNGVideo();

    expect(NicoLiveRequest.checkRequest(makeVideo('sm999'))).toBe(4);

    Config['request-no-duplicated'] = true;
    NicoLiveRequest.request = [makeVideo('sm100')];
    expect(NicoLiveRequest.checkRequest(makeVideo('sm100'))).toBe(2);

    Config['max-request'] = 2;
    NicoLiveRequest.counter = { u1: 2 };
    expect(NicoLiveRequest.checkRequest(makeVideo('sm200', 1000, { request_user_id: 'u1' }))).toBe(
      5
    );

    Config['max-request'] = 0;
    expect(NicoLiveRequest.checkRequest(makeVideo('sm300', 1000, { no_live_play: 1 }))).toBe(1);
    expect(NicoLiveRequest.checkRequest(makeVideo('sm301'))).toBe(0);
  });

  it('compacts duplicate requests combining comment numbers', () => {
    NicoLiveRequest.request = [
      makeVideo('sm1', 1000, { comment_no: 10 }),
      makeVideo('sm2', 1000, { comment_no: 20 }),
      makeVideo('sm1', 1000, { comment_no: 30 }),
    ];
    NicoLiveRequest.compactRequest(0);
    expect(NicoLiveRequest.request.length).toBe(2);
    expect(NicoLiveRequest.request[0].video_id).toBe('sm1');
    expect(NicoLiveRequest.request[0].comment_no).toBe('10, 30');
  });

  it('sorts requests by comment number ascending', () => {
    NicoLiveRequest.request = [
      makeVideo('sm3', 1000, { comment_no: 50 }),
      makeVideo('sm1', 1000, { comment_no: '12, 30' }),
      makeVideo('sm2', 1000, { comment_no: 25 }),
    ];
    NicoLiveRequest.sortRequestByCommentNo();
    expect(NicoLiveRequest.request.map((v) => v.video_id)).toEqual(['sm1', 'sm2', 'sm3']);
  });
});

describe('NicoLiveStock playback', () => {
  it('marks a video as unavailable when playback fails', async () => {
    const video = makeVideo('sm400');
    const originalStock = [video];
    NicoLiveStock.stock = originalStock;
    const isConnected = vi.spyOn(NicoLiveHelper, 'isConnected').mockReturnValue(true);
    const playVideo = vi.spyOn(NicoLiveHelper, 'playVideo').mockRejectedValueOnce(null);
    const saveStocks = vi.spyOn(NicoLiveStock, 'saveStocks').mockResolvedValueOnce();
    const emit = vi.spyOn(NicoLiveStock, 'emit');

    await expect(NicoLiveStock.playVideo(0)).resolves.toBe(false);

    expect(video.no_live_play).toBe(1);
    expect(NicoLiveStock.stock).not.toBe(originalStock);
    expect(NicoLiveStock.stock[0]).toBe(video);
    expect(emit).toHaveBeenCalledOnce();
    expect(saveStocks).toHaveBeenCalledOnce();

    isConnected.mockRestore();
    playVideo.mockRestore();
    saveStocks.mockRestore();
    emit.mockRestore();
  });

  it('does nothing when offline', async () => {
    const reqVideo = makeVideo('sm401');
    const stockVideo = makeVideo('sm402');
    NicoLiveRequest.request = [reqVideo];
    NicoLiveStock.stock = [stockVideo];
    const isConnected = vi.spyOn(NicoLiveHelper, 'isConnected').mockReturnValue(false);
    const playVideo = vi.spyOn(NicoLiveHelper, 'playVideo');
    const playNextInternal = vi.spyOn(NicoLiveHelper, '_playNext');

    try {
      await expect(NicoLiveRequest.playVideo(0)).resolves.toBe(false);
      await expect(NicoLiveStock.playVideo(0)).resolves.toBe(false);
      await expect(NicoLiveHelper.playNext()).resolves.toBeUndefined();

      expect(reqVideo.no_live_play).toBe(0);
      expect(stockVideo.no_live_play).toBe(0);
      expect(playVideo).not.toHaveBeenCalled();
      expect(playNextInternal).not.toHaveBeenCalled();
    } finally {
      isConnected.mockRestore();
      playVideo.mockRestore();
      playNextInternal.mockRestore();
    }
  });
});

describe('NicoLiveHelper playback', () => {
  it('limits failed playNext attempts to five across requests and stock', async () => {
    vi.useFakeTimers();
    NicoLiveHelper.playStyle = 1;
    NicoLiveHelper.stockRandom = false;
    NicoLiveRequest.request = Array.from({ length: 3 }, (_, i) => makeVideo(`sm${i + 1}`));
    NicoLiveStock.stock = Array.from({ length: 4 }, (_, i) => makeVideo(`sm${i + 4}`));
    const requestPlay = vi.spyOn(NicoLiveRequest, 'playVideo').mockResolvedValue(false);
    const stockPlay = vi.spyOn(NicoLiveStock, 'playVideo').mockResolvedValue(false);
    const showAlert = vi.spyOn(NicoLiveHelper, 'showAlert').mockImplementation(() => {});
    const setAutoplayIndicator = vi
      .spyOn(NicoLiveHelper, 'setAutoplayIndicator')
      .mockImplementation(() => {});

    try {
      const playback = NicoLiveHelper._playNext();
      await vi.runAllTimersAsync();
      await playback;

      expect(requestPlay).toHaveBeenCalledTimes(3);
      expect(stockPlay).toHaveBeenCalledTimes(2);
      expect(showAlert).toHaveBeenCalledWith('再生できる動画がありませんでした');
      expect(setAutoplayIndicator).toHaveBeenCalledWith(false);
    } finally {
      requestPlay.mockRestore();
      stockPlay.mockRestore();
      showAlert.mockRestore();
      setAutoplayIndicator.mockRestore();
      vi.useRealTimers();
    }
  });
});

describe('VideoDB buildSearchFilters', () => {
  it('filters by title include, tag include, and view_counter greater_than', () => {
    const videos = [
      makeVideo('sm1', 180000, {
        title: '初音ミク オリジナル',
        tags_array: ['VOCALOID', '初音ミク'],
        view_counter: 5000,
      }),
      makeVideo('sm2', 180000, {
        title: '鏡音リン オリジナル',
        tags_array: ['VOCALOID', '鏡音リン'],
        view_counter: 1000,
      }),
    ];

    const filters = buildSearchFilters([
      { type: 'tags_array', cond: 'include', value: '初音ミク' },
      { type: 'view_counter', cond: 'greater_than', value: '3000' },
    ]);

    const matched = videos.filter((v) => filters.every((f) => f(v)));
    expect(matched.map((v) => v.video_id)).toEqual(['sm1']);
  });
});

describe('NicoLiveStock logic', () => {
  it('extracts sm, nm, ss, and 10-digit video IDs in addStocks', async () => {
    const spy = vi.spyOn(NicoLiveStock, 'addStock').mockImplementation(() => {});
    try {
      await NicoLiveStock.addStocks(
        'sm123 nm456 so789 ss999 https://www.nicovideo.jp/watch/ss12345 1234567890'
      );
      expect(spy.mock.calls.map((c) => c[0])).toEqual([
        'sm123',
        'nm456',
        'ss999',
        'ss12345',
        '1234567890',
      ]);
    } finally {
      spy.mockRestore();
    }
  });
});
