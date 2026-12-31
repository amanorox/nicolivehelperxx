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
      sendMessage: vi.fn(),
    },
    management: { getSelf: vi.fn().mockResolvedValue({ version: '0.28.1' }) },
    downloads: { download: vi.fn() },
    notifications: { create: vi.fn() },
  },
}));

import { ChunkedEntry, ChunkedMessage, ProtobufReader } from '../libs/protobuf-schema';
import { VideoInformation } from '../main/datastruct';
import {
  NicoLiveHelper,
  calcBackoffTime,
  extractVideoInfo,
  getPullNotificationText,
  getPName,
  isPName,
  pname_whitelist,
  sortVideoList,
} from '../main/nicolivehelper';

describe('protobuf schema bridge', () => {
  it('loads ChunkedMessage, ChunkedEntry, and ProtobufReader from schema.js', () => {
    expect(ChunkedMessage).toBeDefined();
    expect(typeof ChunkedMessage.decodeDelimited).toBe('function');
    expect(ChunkedEntry).toBeDefined();
    expect(typeof ChunkedEntry.decodeDelimited).toBe('function');
    expect(ProtobufReader).toBeDefined();
  });

  it('decodes delimited ChunkedEntry and ChunkedMessage via ProtobufReader', () => {
    const entryCodec = ChunkedEntry as unknown as {
      encodeDelimited(msg: Record<string, unknown>): { finish(): Uint8Array };
    };
    const encodedEntry = entryCodec
      .encodeDelimited({
        segment: { uri: 'https://mpn.live.nicovideo.jp/api/view/v4/test' },
      })
      .finish();
    const entryReader = new ProtobufReader(encodedEntry);
    const decodedEntry = ChunkedEntry.decodeDelimited(entryReader);
    expect(decodedEntry.segment?.uri).toBe('https://mpn.live.nicovideo.jp/api/view/v4/test');

    const msgCodec = ChunkedMessage as unknown as {
      encodeDelimited(msg: Record<string, unknown>): { finish(): Uint8Array };
    };
    const encodedMsg = msgCodec
      .encodeDelimited({
        meta: { id: 'msg-1', at: { seconds: 1798635471, nanos: 0 } },
        message: { chat: { content: 'テストコメント', name: 'tester', no: 42 } },
      })
      .finish();
    const msgReader = new ProtobufReader(encodedMsg);
    const decodedMsg = ChunkedMessage.decodeDelimited(msgReader);
    expect(decodedMsg.meta?.id).toBe('msg-1');
    expect(decodedMsg.message?.chat?.content).toBe('テストコメント');
    expect(decodedMsg.message?.chat?.no).toBe(42);
  });
});

describe('main/nicolivehelper core logic', () => {
  it('formats pull notification messages for chat display', () => {
    expect(
      getPullNotificationText({
        simpleNotification: { message: 'programExtended', programExtended: '延長されました' },
      })
    ).toBe('延長されました');
    expect(
      getPullNotificationText({
        simpleNotificationV2: { type: 6, message: '来場しました' },
      })
    ).toBe('来場しました');
    expect(
      getPullNotificationText({
        nicoad: {
          v1: { totalAdPoint: 100, message: '広告が入りました' },
        },
      })
    ).toBe('広告が入りました');
    expect(
      getPullNotificationText({
        nicoad: {
          v0: {
            latest: { advertiser: '広告主', point: 50, message: '応援します' },
          },
        },
      })
    ).toBe('提供：広告主さん「応援します」（50pt）');
  });

  it('extracts VideoInformation from getthumbinfo XML', () => {
    const xmlStr = `<?xml version="1.0" encoding="UTF-8"?>
      <nicovideo_thumb_response status="ok">
        <thumb>
          <video_id>sm9</video_id>
          <title>新・豪血寺一族 -煩悩解放 - レッツゴー！陰陽師 &amp; テスト</title>
          <description>テスト説明&lt;br&gt;詳細</description>
          <thumbnail_url>https://example.com/thumb.jpg</thumbnail_url>
          <first_retrieve>2007-03-06T00:33:00+09:00</first_retrieve>
          <length>5:20</length>
          <movie_type>mp4</movie_type>
          <size_high>16000000</size_high>
          <size_low>4000000</size_low>
          <view_counter>100000</view_counter>
          <comment_num>5000</comment_num>
          <mylist_counter>2500</mylist_counter>
          <user_id>12345</user_id>
          <user_nickname>テスト投稿者</user_nickname>
          <no_live_play>0</no_live_play>
          <tags domain="jp">
            <tag lock="1">音楽</tag>
            <tag>ラマーズＰ</tag>
          </tags>
        </thumb>
      </nicovideo_thumb_response>`;
    const doc = new DOMParser().parseFromString(xmlStr, 'text/xml');
    const info = extractVideoInfo(doc);

    expect(info.video_id).toBe('sm9');
    expect(info.title).toBe('新・豪血寺一族 -煩悩解放 - レッツゴー！陰陽師 & テスト');
    expect(info.length_ms).toBe((5 * 60 + 20) * 1000);
    expect(info.view_counter).toBe(100000);
    expect(info.comment_num).toBe(5000);
    expect(info.mylist_counter).toBe(2500);
    expect(info.tags['jp']).toEqual(['音楽', 'ラマーズP']);
    expect(info.tags_locked['jp']).toEqual([true, false]);
    expect(info.no_live_play).toBe(0);
  });

  it('detects P-names and respects whitelist', () => {
    expect(isPName('ラマーズP')).toBe(true);
    expect(isPName('PSP')).toBe(false);
    expect(isPName('MMD')).toBe(false);

    pname_whitelist['_特殊P名候補'] = true;
    expect(isPName('特殊P名候補')).toBe(true);
    delete pname_whitelist['_特殊P名候補'];

    const v = new VideoInformation();
    v.tags = { jp: ['初音ミク', 'ラマーズP', '曲名(ラマーズP)'] };
    expect(getPName(v)).toBe('ラマーズP');
  });

  it('expands video macros properly', () => {
    const v = new VideoInformation();
    v.video_id = 'sm12345';
    v.title = 'テスト曲';
    v.length = '3:45';
    v.view_counter = 2000;
    v.comment_num = 100;
    v.mylist_counter = 50;
    v.comment_no = 42;

    const expanded = NicoLiveHelper.replaceMacros(
      '>>{comment_no} ♪{id} {title} 時間:{length} 再生:{view} マイリス率:{mylistrate}',
      v
    );
    expect(expanded).toBe('>>42 ♪sm12345 テスト曲 時間:3:45 再生:2,000 マイリス率:2.5%');
  });

  it('sorts video list by view count and title', () => {
    const a = new VideoInformation();
    a.video_id = 'sm1';
    a.title = 'B';
    a.view_counter = 500;

    const b = new VideoInformation();
    b.video_id = 'sm2';
    b.title = 'A';
    b.view_counter = 1000;

    const list = [a, b];
    sortVideoList(list, 0, -1); // 再生数降順
    expect(list.map((v) => v.video_id)).toEqual(['sm2', 'sm1']);

    sortVideoList(list, 6, 1); // タイトル昇順
    expect(list.map((v) => v.video_id)).toEqual(['sm2', 'sm1']);
  });

  it('calculates backoff time within expected bounds', () => {
    const ms = calcBackoffTime(3);
    expect(ms).toBeGreaterThanOrEqual(500);
    expect(ms).toBeLessThanOrEqual(250 + 7 * 250);
  });
});
