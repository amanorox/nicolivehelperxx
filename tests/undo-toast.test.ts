import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
      sendMessage: vi.fn(),
    },
    management: { getSelf: vi.fn().mockResolvedValue({ version: '0.29.0' }) },
    downloads: { download: vi.fn() },
  },
}));

import { AlertBanner } from '../main/components/AlertBanner';
import { VideoInformation } from '../main/datastruct';
import { NicoLiveHelper } from '../main/nicolivehelper';
import { NicoLiveRequest } from '../main/request';
import { NicoLiveStock } from '../main/stock';

function makeVideo(id: string, overrides?: Partial<VideoInformation>): VideoInformation {
  const v = new VideoInformation();
  v.video_id = id;
  v.title = `Title ${id}`;
  v.length_ms = 120000;
  Object.assign(v, overrides);
  return v;
}

describe('Delete / Delete All Undo toast', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    NicoLiveHelper.dismissAlert();
    NicoLiveHelper.clearPinnedNext();
    NicoLiveRequest.setNo = 0;
    NicoLiveRequest.request = [makeVideo('sm1'), makeVideo('sm2'), makeVideo('sm3')];
    NicoLiveStock.setNo = 0;
    NicoLiveStock.stock = [
      makeVideo('sm10', { is_played: true }),
      makeVideo('sm20'),
      makeVideo('sm30', { is_played: true }),
    ];
  });

  afterEach(() => {
    NicoLiveHelper.dismissAlert();
    vi.useRealTimers();
  });

  it('restores a deleted request and its pinned state on undo', () => {
    NicoLiveHelper.togglePinnedNext('request', NicoLiveRequest.request[1]);
    expect(NicoLiveHelper.pinnedNext?.video.video_id).toBe('sm2');

    NicoLiveRequest.removeRequest(1);
    expect(NicoLiveRequest.request.map((v) => v.video_id)).toEqual(['sm1', 'sm3']);
    expect(NicoLiveHelper.pinnedNext).toBeNull();
    expect(NicoLiveHelper.alertVisible).toBe(true);
    expect(NicoLiveHelper.alertActionLabel).toBe('元に戻す');
    expect(NicoLiveHelper.alertMessage).toContain('sm2');

    NicoLiveHelper.runAlertAction();
    expect(NicoLiveRequest.request.map((v) => v.video_id)).toEqual(['sm1', 'sm2', 'sm3']);
    expect(NicoLiveHelper.pinnedNext?.video.video_id).toBe('sm2');
    expect(NicoLiveHelper.alertVisible).toBe(false);
  });

  it('restores all requests after removeAllRequests undo', () => {
    NicoLiveRequest.removeAllRequests();
    expect(NicoLiveRequest.request).toHaveLength(0);
    expect(NicoLiveHelper.alertVisible).toBe(true);
    expect(NicoLiveHelper.alertMessage).toContain('3件');

    NicoLiveHelper.runAlertAction();
    expect(NicoLiveRequest.request.map((v) => v.video_id)).toEqual(['sm1', 'sm2', 'sm3']);
  });

  it('restores single, all, and played stocks on undo', () => {
    NicoLiveStock.removeStock(1);
    expect(NicoLiveStock.stock.map((v) => v.video_id)).toEqual(['sm10', 'sm30']);
    NicoLiveHelper.runAlertAction();
    expect(NicoLiveStock.stock.map((v) => v.video_id)).toEqual(['sm10', 'sm20', 'sm30']);

    NicoLiveStock.removePlayedStock();
    expect(NicoLiveStock.stock.map((v) => v.video_id)).toEqual(['sm20']);
    expect(NicoLiveHelper.alertMessage).toContain('2件');
    NicoLiveHelper.runAlertAction();
    expect(NicoLiveStock.stock.map((v) => v.video_id)).toEqual(['sm10', 'sm20', 'sm30']);

    NicoLiveStock.removeAllStocks();
    expect(NicoLiveStock.stock).toHaveLength(0);
    expect(NicoLiveHelper.alertMessage).toContain('3件');
    NicoLiveHelper.runAlertAction();
    expect(NicoLiveStock.stock.map((v) => v.video_id)).toEqual(['sm10', 'sm20', 'sm30']);
  });

  it('does not show undo toast when removeAllStocks(false) is called internally', () => {
    NicoLiveStock.removeAllStocks(false);
    expect(NicoLiveStock.stock).toHaveLength(0);
    expect(NicoLiveHelper.alertVisible).toBe(false);
  });

  it('auto-hides undo toast and clears action after timeout', () => {
    NicoLiveRequest.removeRequest(0);
    expect(NicoLiveHelper.alertVisible).toBe(true);
    expect(NicoLiveHelper.alertAction).not.toBeNull();

    vi.advanceTimersByTime(6000);
    expect(NicoLiveHelper.alertVisible).toBe(false);
    expect(NicoLiveHelper.alertAction).toBeNull();
    expect(NicoLiveHelper.alertActionLabel).toBeNull();
  });

  it('renders AlertBanner with or without undo button', () => {
    const withAction = renderToStaticMarkup(
      React.createElement(AlertBanner, {
        visible: true,
        message: 'sm1 を削除しました',
        actionLabel: '元に戻す',
        onAction: vi.fn(),
        onClose: vi.fn(),
      })
    );
    expect(withAction).toContain('id="my-alert-action"');
    expect(withAction).toContain('元に戻す');
    expect(withAction).toContain('id="my-alert-close"');

    const plain = renderToStaticMarkup(
      React.createElement(AlertBanner, {
        visible: true,
        message: '通常の通知',
      })
    );
    expect(plain).toContain('通常の通知');
    expect(plain).not.toContain('id="my-alert-action"');
  });
});
