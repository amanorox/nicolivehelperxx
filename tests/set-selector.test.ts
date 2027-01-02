import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const storageGetMock = vi.fn();
const storageSetMock = vi.fn();

vi.mock('webextension-polyfill', () => ({
  default: {
    storage: {
      local: {
        get: (...args: unknown[]) => storageGetMock(...args),
        set: (...args: unknown[]) => storageSetMock(...args),
      },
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

import { RequestTab } from '../main/components/RequestTab';
import {
  formatSetOptionLabel,
  formatSetTriggerTitle,
  SetSelector,
} from '../main/components/SetSelector';
import { StockTab } from '../main/components/StockTab';
import { NicoLiveRequest } from '../main/request';
import { NicoLiveStock } from '../main/stock';
import { VideoListHelper } from '../main/videolisthelper';

describe('SetSelector helpers', () => {
  it('formats option labels with number only or number + name', () => {
    expect(formatSetOptionLabel(0)).toBe('0');
    expect(formatSetOptionLabel(2, '   ')).toBe('2');
    expect(formatSetOptionLabel(3, 'ボカロ')).toBe('3: ボカロ');
    expect(formatSetOptionLabel(5, ' 作業用 ')).toBe('5: 作業用');
  });

  it('formats trigger tooltip title with optional name', () => {
    expect(formatSetTriggerTitle('リクエストセット', 0)).toBe('リクエストセット 0');
    expect(formatSetTriggerTitle('ストックセット', 4, '枠末用')).toBe('ストックセット 4: 枠末用');
  });
});

describe('Set name persistence', () => {
  beforeEach(() => {
    storageGetMock.mockReset().mockResolvedValue({});
    storageSetMock.mockReset().mockResolvedValue(undefined);
    NicoLiveRequest.setNo = 0;
    NicoLiveRequest.setNames = {};
    NicoLiveRequest.request = [];
    NicoLiveStock.setNo = 0;
    NicoLiveStock.setNames = {};
    NicoLiveStock.stock = [];
  });

  it('updates, trims, and clears set names via VideoListHelper.updateSetName', () => {
    const step1 = VideoListHelper.updateSetName({}, 1, '  ボカロ  ');
    expect(step1).toEqual({ 1: 'ボカロ' });

    const step2 = VideoListHelper.updateSetName(step1, 2, '作業用');
    expect(step2).toEqual({ 1: 'ボカロ', 2: '作業用' });

    const step3 = VideoListHelper.updateSetName(step2, 1, '   ');
    expect(step3).toEqual({ 2: '作業用' });
  });

  it('loads valid set names 0-9 from storage.local and ignores invalid entries', async () => {
    storageGetMock.mockResolvedValue({
      'stock-set-names': {
        '0': '定番',
        '3': '  ボカロ ',
        '4': '   ',
        '9': '予備',
        '10': '範囲外',
        foo: '不正キー',
      },
    });
    const loaded = await VideoListHelper.loadSetNames('stock-set-names');
    expect(loaded).toEqual({ 0: '定番', 3: 'ボカロ', 9: '予備' });
  });

  it('persists request and stock set names and notifies listeners', async () => {
    const reqListener = vi.fn();
    const stockListener = vi.fn();
    const unsubReq = NicoLiveRequest.subscribe(reqListener);
    const unsubStock = NicoLiveStock.subscribe(stockListener);

    await NicoLiveRequest.setSetName(2, '企画枠');
    expect(NicoLiveRequest.setNames).toEqual({ 2: '企画枠' });
    expect(reqListener).toHaveBeenCalledTimes(1);
    expect(storageSetMock).toHaveBeenCalledWith({ 'request-set-names': { 2: '企画枠' } });

    await NicoLiveStock.setSetName(7, 'BGM');
    expect(NicoLiveStock.setNames).toEqual({ 7: 'BGM' });
    expect(stockListener).toHaveBeenCalledTimes(1);
    expect(storageSetMock).toHaveBeenCalledWith({ 'stock-set-names': { 7: 'BGM' } });

    unsubReq();
    unsubStock();
  });
});

describe('SetSelector closed trigger rendering', () => {
  beforeEach(() => {
    NicoLiveRequest.setNo = 3;
    NicoLiveRequest.setNames = { 3: 'ボカロ枠' };
    NicoLiveRequest.request = [];
    NicoLiveStock.setNo = 5;
    NicoLiveStock.setNames = { 5: '作業用' };
    NicoLiveStock.stock = [];
  });

  it('renders only the set number inside the compact trigger button and puts name in title', () => {
    const html = renderToStaticMarkup(
      React.createElement(SetSelector, {
        id: 'sel-test',
        title: 'テストセット',
        setNo: 3,
        setNames: { 3: 'ボカロ枠' },
        onSelect: vi.fn(),
        onRename: vi.fn(),
      })
    );
    expect(html).toContain('id="sel-test"');
    expect(html).toContain('title="テストセット 3: ボカロ枠"');
    expect(html).toContain('>3</button>');
    expect(html).not.toContain('>3: ボカロ枠<');
  });

  it('renders SetSelector in RequestTab and StockTab with preserved IDs', () => {
    const reqHtml = renderToStaticMarkup(
      React.createElement(RequestTab, {
        active: true,
        onOpenContextMenu: vi.fn(),
        onShowThumbnail: vi.fn(),
        onHideThumbnail: vi.fn(),
      })
    );
    expect(reqHtml).toContain('id="sel-request-set"');
    expect(reqHtml).toContain('title="リクエストセット 3: ボカロ枠"');
    expect(reqHtml).toContain('>3</button>');

    const stockHtml = renderToStaticMarkup(
      React.createElement(StockTab, {
        active: true,
        onOpenContextMenu: vi.fn(),
        onShowThumbnail: vi.fn(),
        onHideThumbnail: vi.fn(),
      })
    );
    expect(stockHtml).toContain('id="sel-stock-set"');
    expect(stockHtml).toContain('title="ストックセット 5: 作業用"');
    expect(stockHtml).toContain('>5</button>');
  });
});
