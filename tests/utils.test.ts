import { describe, expect, it, vi } from 'vitest';

vi.mock('webextension-polyfill', () => ({
  default: {
    downloads: { download: vi.fn() },
    notifications: { create: vi.fn() },
    runtime: { getURL: (p: string) => p },
  },
}));

import {
  FormatCommas,
  GetParameterByName,
  GetRandomIntLCG,
  GetTimeString,
  HiraToKana,
  MergeSimpleObject,
  SwapArrayElements,
  ZenToHan,
  htmlspecialchars,
  restorehtmlspecialchars,
  srand,
} from '../libs/utils';

describe('libs/utils', () => {
  it('escapes and restores HTML special characters', () => {
    const raw = '<a href="test">A & B</a>';
    const escaped = htmlspecialchars(raw);
    expect(escaped).toBe('&lt;a href=&quot;test&quot;&gt;A &amp; B&lt;/a&gt;');
    expect(restorehtmlspecialchars(escaped)).toBe(raw);
    expect(restorehtmlspecialchars('&nbsp;&apos;')).toBe(" '");
  });

  it('merges simple objects recursively', () => {
    const target = { a: 1, nested: { x: 10, y: 20 } };
    MergeSimpleObject(target, { a: 2, nested: { y: 99 } });
    expect(target).toEqual({ a: 2, nested: { x: 10, y: 99 } });
  });

  it('formats seconds to H:MM:SS', () => {
    expect(GetTimeString(-1)).toBe('---');
    expect(GetTimeString(0)).toBe('0:00:00');
    expect(GetTimeString(65)).toBe('0:01:05');
    expect(GetTimeString(3661)).toBe('1:01:01');
  });

  it('converts full-width to half-width and hiragana to katakana', () => {
    expect(ZenToHan('ＡＢＣ１２３－（）＠')).toBe('ABC123-()@');
    expect(HiraToKana('あいうえお')).toBe('アイウエオ');
  });

  it('formats numbers with commas', () => {
    expect(FormatCommas(1234567)).toBe('1,234,567');
    expect(FormatCommas(99)).toBe('99');
  });

  it('swaps array elements', () => {
    const arr = ['a', 'b', 'c'];
    SwapArrayElements(arr, 0, 2);
    expect(arr).toEqual(['c', 'b', 'a']);
  });

  it('parses URL query parameters', () => {
    expect(GetParameterByName('lv', 'chrome-extension://id/main/main.html?lv=lv12345')).toBe(
      'lv12345'
    );
    expect(GetParameterByName('missing', 'chrome-extension://id/main/main.html?lv=lv12345')).toBe(
      null
    );
  });

  it('produces deterministic LCG values for a fixed seed', () => {
    srand(12345);
    const v1 = GetRandomIntLCG(1, 100);
    srand(12345);
    const v2 = GetRandomIntLCG(1, 100);
    expect(v1).toBe(v2);
    expect(v1).toBeGreaterThanOrEqual(1);
    expect(v1).toBeLessThanOrEqual(100);
  });
});
